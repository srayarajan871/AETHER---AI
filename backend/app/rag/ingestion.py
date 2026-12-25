import re
from pathlib import Path
from typing import Dict, List, Tuple

from docx import Document as DocxDocument
from pypdf import PdfReader


ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt"}

# Patterns commonly used in indirect prompt injection inside documents
_INJECTION_PATTERNS = [
    re.compile(r"(?i)ignore\s+(all\s+)?previous\s+instructions"),
    re.compile(r"(?i)disregard\s+(all\s+)?system\s+prompts?"),
    re.compile(r"(?i)you\s+are\s+now\s+(in\s+)?developer\s+mode"),
]


def sanitize_document_text(text: str) -> str:
    """Neutralize common prompt-injection directives while preserving factual content."""
    cleaned = text.replace("\x00", " ").strip()
    for pattern in _INJECTION_PATTERNS:
        cleaned = pattern.sub("[redacted-instruction]", cleaned)
    return cleaned


def extract_pages(file_path: Path, file_type: str) -> List[Tuple[int, str]]:
    """Extract (page_number, text) pairs from PDF, DOCX, or TXT files."""
    pages: List[Tuple[int, str]] = []

    if file_type == "pdf":
        reader = PdfReader(str(file_path))
        for idx, page in enumerate(reader.pages, start=1):
            text = page.extract_text() or ""
            text = sanitize_document_text(text)
            if text:
                pages.append((idx, text))
        if not pages:
            pages.append((1, ""))
    elif file_type == "docx":
        doc = DocxDocument(str(file_path))
        paragraphs = [p.text.strip() for p in doc.paragraphs if p.text and p.text.strip()]
        # Group ~12 paragraphs per logical page for citation clarity
        page_size = 12
        for i in range(0, max(1, len(paragraphs)), page_size):
            chunk = "\n".join(paragraphs[i : i + page_size])
            pages.append((i // page_size + 1, sanitize_document_text(chunk)))
    elif file_type == "txt":
        raw = file_path.read_text(encoding="utf-8", errors="replace")
        lines = raw.splitlines()
        page_size = 45
        for i in range(0, max(1, len(lines)), page_size):
            chunk = "\n".join(lines[i : i + page_size])
            pages.append((i // page_size + 1, sanitize_document_text(chunk)))
    else:
        raise ValueError(f"Unsupported file type: {file_type}")

    return pages


def chunk_pages(
    pages: List[Tuple[int, str]],
    document_id: str,
    document_name: str,
    chunk_size: int = 750,
    overlap: int = 120,
) -> List[Dict]:
    """Split extracted pages into overlapping semantic chunks with page metadata."""
    chunks: List[Dict] = []
    chunk_idx = 0

    for page_num, text in pages:
        if not text.strip():
            continue
        start = 0
        length = len(text)
        while start < length:
            end = min(length, start + chunk_size)
            # Prefer breaking on sentence or whitespace boundary
            if end < length:
                boundary = max(text.rfind(". ", start, end), text.rfind("\n", start, end))
                if boundary > start + chunk_size // 2:
                    end = boundary + 1

            piece = text[start:end].strip()
            if piece:
                chunks.append(
                    {
                        "document_id": document_id,
                        "document_name": document_name,
                        "page_number": page_num,
                        "chunk_index": chunk_idx,
                        "content": piece,
                        "token_count": max(1, len(piece.split())),
                    }
                )
                chunk_idx += 1

            if end >= length:
                break
            start = max(start + 1, end - overlap)

    return chunks
