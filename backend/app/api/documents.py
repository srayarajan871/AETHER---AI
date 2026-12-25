import uuid
from pathlib import Path
from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import get_current_user
from app.database.session import get_db
from app.models.analytics import UsageEvent
from app.models.document import Document, DocumentChunk
from app.models.user import User
from app.rag.ingestion import ALLOWED_EXTENSIONS, chunk_pages, extract_pages
from app.rag.vector_store import UserVectorStore
from app.schemas.document import DocumentChunkMatch, DocumentResponse, DocumentSearchRequest

router = APIRouter(prefix="/api/documents", tags=["Documents (RAG)"])
settings = get_settings()


@router.get("", response_model=List[DocumentResponse])
def list_documents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    docs = (
        db.query(Document)
        .filter(Document.user_id == current_user.id)
        .order_by(Document.created_at.desc())
        .all()
    )
    return [DocumentResponse.model_validate(d) for d in docs]


@router.post("/upload", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not file.filename:
        raise HTTPException(status_code=400, detail="Missing filename.")

    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type '{ext}'. Allowed: PDF, DOCX, TXT.",
        )

    content_bytes = await file.read()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(content_bytes) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )
    if len(content_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    user_upload_dir = Path(settings.UPLOAD_DIR) / current_user.id
    user_upload_dir.mkdir(parents=True, exist_ok=True)
    safe_name = f"{uuid.uuid4().hex}{ext}"
    dest_path = user_upload_dir / safe_name
    dest_path.write_bytes(content_bytes)

    file_type = ext.lstrip(".")
    doc = Document(
        user_id=current_user.id,
        filename=safe_name,
        original_filename=Path(file.filename).name,
        file_type=file_type,
        file_size_bytes=len(content_bytes),
        status="processing",
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    try:
        pages = extract_pages(dest_path, file_type)
        chunks = chunk_pages(pages, document_id=doc.id, document_name=doc.original_filename)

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

        vs = UserVectorStore(current_user.id)
        vs.add_chunks(chunks)

        doc.page_count = max(1, len(pages))
        doc.chunk_count = len(chunks)
        doc.status = "ready"
        db.add(
            UsageEvent(
                user_id=current_user.id,
                event_type="rag",
                feature_name="document_upload",
                success=True,
            )
        )
        db.commit()
        db.refresh(doc)
    except Exception as exc:
        doc.status = "error"
        doc.error_message = str(exc)
        db.commit()
        db.refresh(doc)
        raise HTTPException(status_code=500, detail=f"Failed to process document: {exc}")

    return DocumentResponse.model_validate(doc)


@router.post("/search", response_model=List[DocumentChunkMatch])
def search_documents(
    payload: DocumentSearchRequest,
    current_user: User = Depends(get_current_user),
):
    vs = UserVectorStore(current_user.id)
    matches = vs.search(
        query=payload.query,
        top_k=payload.top_k,
        document_ids=payload.document_ids if payload.document_ids else None,
    )
    return [
        DocumentChunkMatch(
            document_id=m["document_id"],
            document_name=m["document_name"],
            page_number=m["page_number"],
            chunk_index=m["chunk_index"],
            excerpt=m["content"],
            score=m["score"],
        )
        for m in matches
    ]


@router.delete("/{document_id}")
def delete_document(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = (
        db.query(Document)
        .filter(Document.id == document_id, Document.user_id == current_user.id)
        .first()
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    file_path = Path(settings.UPLOAD_DIR) / current_user.id / doc.filename
    if file_path.exists():
        file_path.unlink()

    vs = UserVectorStore(current_user.id)
    vs.delete_document(doc.id)

    db.delete(doc)
    db.commit()
    return {"message": "Document deleted."}
