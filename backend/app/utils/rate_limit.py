import time
from collections import defaultdict, deque
from typing import Dict

from fastapi import HTTPException, status

from app.core.config import get_settings

settings = get_settings()


class RateLimiter:
    """Sliding-window rate limiter with optional Redis backend and in-memory fallback."""

    def __init__(self, max_requests_per_minute: int = 60):
        self.max_requests = max_requests_per_minute
        self._memory_buckets: Dict[str, deque] = defaultdict(deque)
        self._redis = None
        if settings.REDIS_URL:
            try:
                import redis

                self._redis = redis.Redis.from_url(settings.REDIS_URL, decode_responses=True)
                self._redis.ping()
            except Exception:
                self._redis = None

    def check(self, key: str) -> None:
        now = time.time()
        window_start = now - 60.0

        if self._redis is not None:
            try:
                redis_key = f"aether:rl:{key}"
                pipe = self._redis.pipeline()
                pipe.zremrangebyscore(redis_key, 0, window_start)
                pipe.zcard(redis_key)
                pipe.zadd(redis_key, {str(now): now})
                pipe.expire(redis_key, 65)
                _, current_count, _, _ = pipe.execute()
                if current_count >= self.max_requests:
                    raise HTTPException(
                        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                        detail="Rate limit exceeded. Please wait a moment before sending another request.",
                    )
                return
            except HTTPException:
                raise
            except Exception:
                # Fall back to in-memory if Redis has a transient error
                pass

        bucket = self._memory_buckets[key]
        while bucket and bucket[0] < window_start:
            bucket.popleft()
        if len(bucket) >= self.max_requests:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded. Please wait a moment before sending another request.",
            )
        bucket.append(now)


rate_limiter = RateLimiter(max_requests_per_minute=settings.RATE_LIMIT_PER_MINUTE)
