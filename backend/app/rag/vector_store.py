import json
from pathlib import Path
from typing import Any, Dict, List, Optional

import faiss
import numpy as np

from app.core.config import get_settings
from app.rag.embeddings import generate_embeddings

settings = get_settings()


class UserVectorStore:
    """User-isolated FAISS vector store persisted on disk."""

    def __init__(self, user_id: str):
        self.user_id = user_id
        self.base_dir = Path(settings.VECTOR_STORE_DIR) / user_id
        self.base_dir.mkdir(parents=True, exist_ok=True)
        self.index_path = self.base_dir / "index.faiss"
        self.meta_path = self.base_dir / "metadata.json"

    def _load(self) -> tuple[Optional[faiss.IndexFlatIP], List[Dict[str, Any]]]:
        if not self.index_path.exists() or not self.meta_path.exists():
            return None, []
        try:
            index = faiss.read_index(str(self.index_path))
            metadata = json.loads(self.meta_path.read_text(encoding="utf-8"))
            return index, metadata
        except Exception:
            return None, []

    def _save(self, index: Optional[faiss.IndexFlatIP], metadata: List[Dict[str, Any]]) -> None:
        if index is None or len(metadata) == 0:
            if self.index_path.exists():
                self.index_path.unlink()
            self.meta_path.write_text("[]", encoding="utf-8")
            return
        faiss.write_index(index, str(self.index_path))
        self.meta_path.write_text(json.dumps(metadata, ensure_ascii=False), encoding="utf-8")

    def add_chunks(self, chunks: List[Dict[str, Any]]) -> None:
        if not chunks:
            return
        texts = [c["content"] for c in chunks]
        vectors, _ = generate_embeddings(texts)
        arr = np.array(vectors, dtype=np.float32)
        faiss.normalize_L2(arr)

        index, metadata = self._load()
        if index is None or index.d != arr.shape[1]:
            # If dimension changed (e.g. switched between local and OpenAI), rebuild cleanly
            index = faiss.IndexFlatIP(arr.shape[1])
            metadata = []

        index.add(arr)
        metadata.extend(chunks)
        self._save(index, metadata)

    def search(
        self,
        query: str,
        top_k: int = 5,
        document_ids: Optional[List[str]] = None,
    ) -> List[Dict[str, Any]]:
        index, metadata = self._load()
        if index is None or not metadata:
            return []

        q_vecs, _ = generate_embeddings([query])
        q_arr = np.array(q_vecs, dtype=np.float32)
        if q_arr.shape[1] != index.d:
            return []
        faiss.normalize_L2(q_arr)

        search_k = min(len(metadata), max(top_k * 4, 20))
        scores, indices = index.search(q_arr, search_k)

        allowed_ids = set(document_ids) if document_ids else None
        results: List[Dict[str, Any]] = []
        for score, idx in zip(scores[0], indices[0]):
            if idx < 0 or idx >= len(metadata):
                continue
            item = dict(metadata[idx])
            if allowed_ids is not None and item.get("document_id") not in allowed_ids:
                continue
            item["score"] = round(float(score), 4)
            results.append(item)
            if len(results) >= top_k:
                break
        return results

    def delete_document(self, document_id: str) -> None:
        index, metadata = self._load()
        if not metadata:
            return
        remaining = [m for m in metadata if m.get("document_id") != document_id]
        if len(remaining) == len(metadata):
            return
        if not remaining:
            self._save(None, [])
            return

        vectors, _ = generate_embeddings([m["content"] for m in remaining])
        arr = np.array(vectors, dtype=np.float32)
        faiss.normalize_L2(arr)
        new_index = faiss.IndexFlatIP(arr.shape[1])
        new_index.add(arr)
        self._save(new_index, remaining)
