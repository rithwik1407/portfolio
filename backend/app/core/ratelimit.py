"""Sliding-window rate limits held in memory. One process only; use Redis if you scale out."""

import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request

MAX_TRACKED_KEYS = 20_000


class RateLimiter:
    def __init__(self, clock=time.monotonic) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._clock = clock

    def check(self, key: str, limit: int, window: float) -> float | None:
        """Record a hit. Returns None when allowed, otherwise the seconds to wait."""
        now = self._clock()
        hits = self._hits[key]
        while hits and hits[0] <= now - window:
            hits.popleft()
        if len(hits) >= limit:
            return max(1.0, hits[0] + window - now)
        hits.append(now)
        if len(self._hits) > MAX_TRACKED_KEYS:
            for stale in [k for k, h in self._hits.items() if not h or h[-1] <= now - 86_400]:
                del self._hits[stale]
        return None


def client_ip(request: Request) -> str:
    """The address added by the outermost trusted proxy. Values a client can forge are ignored."""
    settings = request.app.state.settings
    if settings.client_ip_header and (address := request.headers.get(settings.client_ip_header, "").strip()):
        return address
    hops = settings.trusted_proxy_count
    if hops > 0:
        chain = [p.strip() for p in request.headers.get("x-forwarded-for", "").split(",") if p.strip()]
        if chain:
            return chain[-min(hops, len(chain))]
    return request.client.host if request.client else "unknown"


def _enforce(request: Request, bucket: str, rules: list[tuple[int, float]]) -> None:
    limiter: RateLimiter = request.app.state.limiter
    ip = client_ip(request)
    for limit, window in rules:
        wait = limiter.check(f"{bucket}:{window}:{ip}", limit, window)
        if wait:
            raise HTTPException(429, "Too many requests. Try again later.", {"Retry-After": str(int(wait) + 1)})


def limit_reads(request: Request) -> None:
    _enforce(request, "read", [(request.app.state.settings.read_rate_limit_per_minute, 60)])


def limit_ai(request: Request) -> None:
    s = request.app.state.settings
    _enforce(request, "ai", [(s.chat_rate_limit_per_minute, 60), (s.chat_rate_limit_per_day, 86_400)])
