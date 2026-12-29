import time
from collections import defaultdict, deque
from uuid import UUID

from app.core.errors import ApiError


class RateLimiter:
    def __init__(self, limit: int, window_seconds: int, code: str) -> None:
        self._limit = limit
        self._window = window_seconds
        self._code = code
        self._hits: dict[UUID, deque[float]] = defaultdict(deque)

    def check(self, user_id: UUID) -> None:
        now = time.monotonic()
        hits = self._hits[user_id]
        while hits and now - hits[0] > self._window:
            hits.popleft()
        if len(hits) >= self._limit:
            raise ApiError(429, self._code, "Too many requests. Please try again later")
        hits.append(now)

    def reset(self) -> None:
        self._hits.clear()


upload_limiter = RateLimiter(limit=20, window_seconds=3600, code="upload_rate_limited")
alert_report_limiter = RateLimiter(limit=10, window_seconds=3600, code="alert_report_rate_limited")
blood_request_limiter = RateLimiter(
    limit=10, window_seconds=3600, code="blood_request_rate_limited"
)

sensitive_limiter = RateLimiter(limit=30, window_seconds=3600, code="rate_limited")
search_limiter = RateLimiter(limit=120, window_seconds=3600, code="rate_limited")
export_limiter = RateLimiter(limit=5, window_seconds=3600, code="rate_limited")
