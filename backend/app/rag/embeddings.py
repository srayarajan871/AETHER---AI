import hashlib
import math
import re
from typing import List

import numpy as np

from app.core.config import get_settings

settings = get_settings()

LOCAL_EMBED_DIM = 384


def _local_hash_embedding(text: str, dim: int = LOCAL_EMBED_DIM) -> List[float]:
    """
    Deterministic local embedding fallback using hashed word + character n-grams.
    Used only when OPENAI_API_KEY is not configured so local RAG tests and
    offline development remain functional.
    """
    vec = np.zeros(dim, dtype=np.float32)
    normalized = re.sub(r"\s+", " ", text.lower()).strip()
    if not normalized:
        return vec.tolist()

    tokens = re.findall(r"[a-z0-9\u0900-\u097F\u0B80-\u0BFF]+", normalized)
    features = list(tokens)
    for i in range(len(tokens) - 1):
        features.append(f"{tokens[i]}_{tokens[i + 1]}")
    for tok in tokens:
        if len(tok) >= 4:
            for j in range(len(tok) - 2):
                features.append(tok[j : j + 3])

    for feat in features:
        digest = hashlib.blake2b(feat.encode("utf-8"), digest_size=8).digest()
        idx = int.from_bytes(digest[:4], "little") % dim
        sign = 1.0 if (digest[4] & 1) == 0 else -1.0
        vec[idx] += sign

    norm = float(np.linalg.norm(vec))
    if norm > 0 and not math.isnan(norm):
        vec /= norm
    return vec.tolist()


def generate_embeddings(texts: List[str]) -> tuple[List[List[float]], str]:
    """
    Generate embeddings using OpenAI API when configured, or local hash fallback.
    Returns (vectors, provider_used).
    """
    if not texts:
        return [], "none"

    if settings.openai_configured:
        try:
            from openai import OpenAI

            client_kwargs = {"api_key": settings.OPENAI_API_KEY}
            if settings.OPENAI_BASE_URL.strip():
                client_kwargs["base_url"] = settings.OPENAI_BASE_URL.strip()
            client = OpenAI(**client_kwargs)
            response = client.embeddings.create(
                model=settings.OPENAI_EMBEDDING_MODEL,
                input=texts,
            )
            vectors = [item.embedding for item in response.data]
            return vectors, "openai"
        except Exception:
            # Fall back to local embeddings if API call fails transiently
            pass

    return [_local_hash_embedding(t) for t in texts], "local_fallback"
