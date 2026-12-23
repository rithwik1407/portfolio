"""Answers that outlive the connection that asked for them.

A phone drops its connection when the visitor switches app or page. The work continues here, and the client asks
again with the same request id to replay everything from the start. Held in memory: one process only.
"""

import asyncio
import logging
import time
from collections.abc import AsyncIterator

log = logging.getLogger("bitfolio.jobs")
KEEP_SECONDS = 600
MAX_JOBS = 500
Event = tuple[str, dict]
FAILED = "The assistant is unavailable right now. The project pages have the same information."


class Job:
    def __init__(self) -> None:
        self.events: list[Event] = []
        self.finished_at: float | None = None
        self.task: asyncio.Task | None = None
        self._changed = asyncio.Condition()

    async def run(self, source: AsyncIterator[Event]) -> None:
        try:
            async for event in source:
                await self._add(event)
        except Exception:
            log.exception("answer failed")
            await self._add(("error", {"message": FAILED}))
        finally:
            self.finished_at = time.monotonic()
            async with self._changed:
                self._changed.notify_all()

    async def _add(self, event: Event) -> None:
        async with self._changed:
            self.events.append(event)
            self._changed.notify_all()

    async def follow(self) -> AsyncIterator[Event]:
        position = 0
        while True:
            async with self._changed:
                while len(self.events) == position and self.finished_at is None:
                    await self._changed.wait()
            while position < len(self.events):
                yield self.events[position]
                position += 1
            if self.finished_at is not None and position == len(self.events):
                return


class Jobs:
    def __init__(self) -> None:
        self._jobs: dict[str, Job] = {}

    def attach(self, request_id: str, start) -> Job:
        """Returns the running or recent job with this id, or starts one from `start()`."""
        self._forget_old()
        if job := self._jobs.get(request_id):
            return job
        job = self._jobs[request_id] = Job()
        job.task = asyncio.create_task(job.run(start()))
        return job

    def _forget_old(self) -> None:
        now = time.monotonic()
        done = [(j.finished_at, i) for i, j in self._jobs.items() if j.finished_at is not None]
        excess = len(self._jobs) - MAX_JOBS
        for n, (at, request_id) in enumerate(sorted(done)):
            if now - at > KEEP_SECONDS or n < excess:
                del self._jobs[request_id]

    async def close(self) -> None:
        for job in self._jobs.values():
            if job.task:
                job.task.cancel()
