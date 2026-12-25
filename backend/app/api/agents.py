import time
import uuid
from pathlib import Path
from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.agents.tools import OPENAI_TOOL_DEFINITIONS, execute_tool
from app.core.config import get_settings
from app.core.security import get_current_user
from app.database.session import get_db
from app.models.analytics import UsageEvent
from app.models.document import Document, DocumentChunk
from app.models.user import User
from app.rag.ingestion import chunk_pages
from app.rag.vector_store import UserVectorStore

router = APIRouter(prefix="/api/agents", tags=["AI Agent & Tools"])
settings = get_settings()


class ToolExecuteRequest(BaseModel):
    tool_name: str
    arguments: Dict[str, Any] = {}
    confirm_action: bool = False


@router.get("/tools")
def list_tools(current_user: User = Depends(get_current_user)):
    tools = [
        {
            "name": t["function"]["name"],
            "description": t["function"]["description"],
            "parameters": t["function"]["parameters"],
        }
        for t in OPENAI_TOOL_DEFINITIONS
    ]
    return {"tools": tools}


@router.post("/execute")
def run_agent_tool(
    payload: ToolExecuteRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    start = time.perf_counter()
    try:
        result = execute_tool(
            payload.tool_name,
            payload.arguments,
            confirm_action=payload.confirm_action,
        )

        # If user confirmed saving a generated report to their Document Library
        if (
            payload.tool_name == "generate_report"
            and result.get("save_to_documents")
            and payload.confirm_action
            and result.get("report_markdown")
        ):
            user_dir = Path(settings.UPLOAD_DIR) / current_user.id
            user_dir.mkdir(parents=True, exist_ok=True)
            safe_name = f"{uuid.uuid4().hex}.txt"
            (user_dir / safe_name).write_text(result["report_markdown"], encoding="utf-8")

            doc = Document(
                user_id=current_user.id,
                filename=safe_name,
                original_filename=f"{result['title'][:60].strip() or 'Agent Report'}.txt",
                file_type="txt",
                file_size_bytes=len(result["report_markdown"].encode("utf-8")),
                page_count=1,
                status="ready",
            )
            db.add(doc)
            db.commit()
            db.refresh(doc)

            chunks = chunk_pages([(1, result["report_markdown"])], doc.id, doc.original_filename)
            for c in chunks:
                db.add(
                    DocumentChunk(
                        document_id=doc.id,
                        user_id=current_user.id,
                        chunk_index=c["chunk_index"],
                        page_number=c["page_number"],
                        content=c["content"],
                        token_count=c["token_count"],
                    )
                )
            doc.chunk_count = len(chunks)
            UserVectorStore(current_user.id).add_chunks(chunks)
            result["saved_document_id"] = doc.id

        latency_ms = int((time.perf_counter() - start) * 1000)
        db.add(
            UsageEvent(
                user_id=current_user.id,
                event_type="agent",
                feature_name=f"tool:{payload.tool_name}",
                latency_ms=latency_ms,
                success=True,
            )
        )
        db.commit()
        return {"status": result.get("status", "completed"), "tool": payload.tool_name, "result": result}

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        latency_ms = int((time.perf_counter() - start) * 1000)
        db.add(
            UsageEvent(
                user_id=current_user.id,
                event_type="agent",
                feature_name=f"tool:{payload.tool_name}",
                latency_ms=latency_ms,
                success=False,
                error_message=str(exc),
            )
        )
        db.commit()
        raise HTTPException(status_code=500, detail=f"Tool execution failed: {exc}")
