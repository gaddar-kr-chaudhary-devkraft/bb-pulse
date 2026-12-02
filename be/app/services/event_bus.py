"""In-process pub/sub so SSE clients receive trace events live."""
from __future__ import annotations

import asyncio
from collections import defaultdict
from typing import Optional

from app.models.schemas import Event


class EventBus:
    def __init__(self) -> None:
        self._subs: dict[str, set[asyncio.Queue]] = defaultdict(set)

    def subscribe(self, run_id: str) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue(maxsize=5000)
        self._subs[run_id].add(q)
        return q

    def unsubscribe(self, run_id: str, q: asyncio.Queue) -> None:
        self._subs[run_id].discard(q)
        if not self._subs[run_id]:
            self._subs.pop(run_id, None)

    def publish(self, run_id: str, event: Optional[Event]) -> None:
        for q in list(self._subs.get(run_id, ())):
            try:
                q.put_nowait(event)
            except asyncio.QueueFull:
                pass

    def close(self, run_id: str) -> None:
        """Signal end-of-stream (None sentinel) to all subscribers."""
        self.publish(run_id, None)


event_bus = EventBus()
