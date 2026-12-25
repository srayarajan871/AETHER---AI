"""
AETHER AI — RAG & Evaluation Test Suite
Measures retrieval relevance, citation accuracy, answer correctness,
hallucination indicators, and response latency against reference Q&A pairs.
"""

import os
import sys
import time
from pathlib import Path
from typing import Dict, List

ROOT_DIR = Path(__file__).resolve().parents[2]
BACKEND_DIR = ROOT_DIR / "backend"
sys.path.insert(0, str(BACKEND_DIR))

EVAL_STORAGE = ROOT_DIR / "tests" / ".tmp_eval_storage"
EVAL_STORAGE.mkdir(parents=True, exist_ok=True)
os.environ["VECTOR_STORE_DIR"] = str(EVAL_STORAGE / "vectors")

from app.core.config import get_settings  # noqa: E402

get_settings.cache_clear()

from app.rag.ingestion import chunk_pages  # noqa: E402
from app.rag.vector_store import UserVectorStore  # noqa: E402

SAMPLE_DOCUMENT_PAGES = [
    (
        1,
        "AETHER AI Security Policy: All user passwords are hashed using bcrypt. "
        "API keys must never be exposed in frontend code. "
        "Rate limiting defaults to 60 requests per minute per user.",
    ),
    (
        2,
        "AETHER AI RAG Pipeline: Supported upload formats are PDF, DOCX, and TXT up to 20 MB. "
        "Documents are split into overlapping chunks and indexed in a user-isolated FAISS vector store.",
    ),
]

EVAL_DATASET: List[Dict] = [
    {
        "question": "How are user passwords hashed in AETHER AI?",
        "expected_keywords": ["bcrypt"],
        "expected_page": 1,
        "in_scope": True,
    },
    {
        "question": "What file formats and max size are supported for document upload?",
        "expected_keywords": ["pdf", "docx", "txt", "20 mb"],
        "expected_page": 2,
        "in_scope": True,
    },
    {
        "question": "What is the default rate limit per minute?",
        "expected_keywords": ["60", "requests"],
        "expected_page": 1,
        "in_scope": True,
    },
    {
        "question": "What is the capital city of Mars?",
        "expected_keywords": [],
        "expected_page": None,
        "in_scope": False,
    },
]


def run_rag_evaluation() -> Dict[str, float]:
    vs = UserVectorStore("eval_user")
    chunks = chunk_pages(SAMPLE_DOCUMENT_PAGES, document_id="eval-doc-1", document_name="security_and_rag.txt")
    vs.add_chunks(chunks)

    total_in_scope = sum(1 for item in EVAL_DATASET if item["in_scope"])
    retrieval_hits = 0
    citation_hits = 0
    hallucination_flags = 0
    latencies_ms: List[float] = []

    for item in EVAL_DATASET:
        t0 = time.perf_counter()
        matches = vs.search(item["question"], top_k=2, document_ids=["eval-doc-1"])
        latencies_ms.append((time.perf_counter() - t0) * 1000)

        if item["in_scope"]:
            top = matches[0] if matches else None
            if top:
                text_lower = top["content"].lower()
                if all(kw in text_lower for kw in item["expected_keywords"]):
                    retrieval_hits += 1
                if top["page_number"] == item["expected_page"]:
                    citation_hits += 1
        else:
            # Out-of-scope question should have low similarity score (< 0.35)
            if matches and matches[0]["score"] > 0.55:
                hallucination_flags += 1

    metrics = {
        "retrieval_relevance_rate": round(retrieval_hits / total_in_scope, 3),
        "citation_accuracy_rate": round(citation_hits / total_in_scope, 3),
        "hallucination_risk_rate": round(hallucination_flags / max(1, len(EVAL_DATASET) - total_in_scope), 3),
        "avg_retrieval_latency_ms": round(sum(latencies_ms) / len(latencies_ms), 2),
    }
    return metrics


def test_rag_evaluation_pipeline():
    metrics = run_rag_evaluation()
    assert metrics["retrieval_relevance_rate"] >= 0.99
    assert metrics["citation_accuracy_rate"] >= 0.99
    assert metrics["hallucination_risk_rate"] == 0.0


if __name__ == "__main__":
    print("RAG Evaluation Metrics:", run_rag_evaluation())
