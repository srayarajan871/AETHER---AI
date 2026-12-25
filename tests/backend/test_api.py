import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Point backend to an isolated test database and storage directory before importing app
ROOT_DIR = Path(__file__).resolve().parents[2]
BACKEND_DIR = ROOT_DIR / "backend"
sys.path.insert(0, str(BACKEND_DIR))

TEST_STORAGE = ROOT_DIR / "tests" / ".tmp_test_storage"
TEST_STORAGE.mkdir(parents=True, exist_ok=True)
os.environ["DATABASE_URL"] = f"sqlite:///{(TEST_STORAGE / 'test_aether.db').as_posix()}"
os.environ["UPLOAD_DIR"] = str(TEST_STORAGE / "uploads")
os.environ["VECTOR_STORE_DIR"] = str(TEST_STORAGE / "vectors")
os.environ["OPENAI_API_KEY"] = ""

from app.core.config import get_settings  # noqa: E402

get_settings.cache_clear()

from app.database.session import Base, engine, init_db  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="module", autouse=True)
def setup_test_db():
    Base.metadata.drop_all(bind=engine)
    init_db()
    yield
    Base.metadata.drop_all(bind=engine)


client = TestClient(app)


def register_and_login(email: str, name: str, password: str = "StrongPass123!") -> str:
    res = client.post(
        "/api/auth/register",
        json={"email": email, "full_name": name, "password": password},
    )
    assert res.status_code == 201, res.text
    return res.json()["access_token"]


def test_health_endpoint():
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["app"] == "AETHER AI"


def test_auth_and_user_isolation():
    token_a = register_and_login("alice@example.com", "Alice")
    token_b = register_and_login("bob@example.com", "Bob")

    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # Duplicate email fails
    dup = client.post(
        "/api/auth/register",
        json={"email": "alice@example.com", "full_name": "Alice2", "password": "StrongPass123!"},
    )
    assert dup.status_code == 409

    # Alice creates a conversation
    conv_res = client.post("/api/conversations", json={"title": "Alice Secret Chat"}, headers=headers_a)
    assert conv_res.status_code == 201
    conv_id = conv_res.json()["id"]

    # Bob cannot access Alice's conversation
    bob_get = client.get(f"/api/conversations/{conv_id}", headers=headers_b)
    assert bob_get.status_code == 404

    # Alice can stream a message
    stream_res = client.post(
        f"/api/conversations/{conv_id}/messages",
        json={"message": "My name is Alice and I prefer concise Python code.", "use_agent": True},
        headers=headers_a,
    )
    assert stream_res.status_code == 200
    assert "event: done" in stream_res.text

    # Memory should have been extracted for Alice, not Bob
    mem_a = client.get("/api/memories", headers=headers_a).json()
    mem_b = client.get("/api/memories", headers=headers_b).json()
    assert len(mem_a) >= 1
    assert len(mem_b) == 0


def test_rag_document_upload_search_and_delete():
    token = register_and_login("raguser@example.com", "Rag User")
    headers = {"Authorization": f"Bearer {token}"}

    # Reject unsupported file extension
    bad_upload = client.post(
        "/api/documents/upload",
        files={"file": ("malware.exe", b"binary", "application/octet-stream")},
        headers=headers,
    )
    assert bad_upload.status_code == 400

    # Upload valid TXT document
    doc_text = (
        b"AETHER AI Architecture Specification.\n"
        b"The vector database uses FAISS with cosine similarity on normalized embeddings.\n"
        b"Maximum upload size is 20 MB per file."
    )
    up_res = client.post(
        "/api/documents/upload",
        files={"file": ("architecture.txt", doc_text, "text/plain")},
        headers=headers,
    )
    assert up_res.status_code == 201, up_res.text
    doc_id = up_res.json()["id"]
    assert up_res.json()["chunk_count"] >= 1

    # Search document
    search_res = client.post(
        "/api/documents/search",
        json={"query": "FAISS cosine similarity", "document_ids": [doc_id], "top_k": 3},
        headers=headers,
    )
    assert search_res.status_code == 200
    matches = search_res.json()
    assert len(matches) >= 1
    assert matches[0]["document_name"] == "architecture.txt"

    # Delete document
    del_res = client.delete(f"/api/documents/{doc_id}", headers=headers)
    assert del_res.status_code == 200


def test_agent_tools_and_confirmation_gate():
    token = register_and_login("agentuser@example.com", "Agent User")
    headers = {"Authorization": f"Bearer {token}"}

    # Calculator tool
    calc = client.post(
        "/api/agents/execute",
        json={"tool_name": "calculator", "arguments": {"expression": "(25 * 4) + sqrt(144)"}},
        headers=headers,
    )
    assert calc.status_code == 200
    assert calc.json()["result"]["result"] == "112"

    # Reject arbitrary code injection in calculator
    bad_calc = client.post(
        "/api/agents/execute",
        json={"tool_name": "calculator", "arguments": {"expression": "__import__('os').system('ls')"}},
        headers=headers,
    )
    assert bad_calc.status_code == 400

    # Confirmation gate for saving report to documents
    unconfirmed = client.post(
        "/api/agents/execute",
        json={
            "tool_name": "generate_report",
            "arguments": {"title": "Audit", "findings": "All checks passed", "save_to_documents": True},
            "confirm_action": False,
        },
        headers=headers,
    )
    assert unconfirmed.status_code == 200
    assert unconfirmed.json()["status"] == "confirmation_required"

    confirmed = client.post(
        "/api/agents/execute",
        json={
            "tool_name": "generate_report",
            "arguments": {"title": "Audit", "findings": "All checks passed", "save_to_documents": True},
            "confirm_action": True,
        },
        headers=headers,
    )
    assert confirmed.status_code == 200
    assert "saved_document_id" in confirmed.json()["result"]


def test_analytics_reflects_real_recorded_usage():
    token = register_and_login("analytics@example.com", "Analytics User")
    headers = {"Authorization": f"Bearer {token}"}

    initial = client.get("/api/analytics/summary", headers=headers).json()
    assert initial["total_conversations"] == 0
    assert initial["total_messages"] == 0

    conv = client.post("/api/conversations", json={"title": "Test Analytics"}, headers=headers).json()
    client.post(
        f"/api/conversations/{conv['id']}/messages",
        json={"message": "Hello AETHER", "use_agent": False},
        headers=headers,
    )

    updated = client.get("/api/analytics/summary", headers=headers).json()
    assert updated["total_conversations"] == 1
    assert updated["total_messages"] == 2
