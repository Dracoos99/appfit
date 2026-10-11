"""Polite downloads with an on-disk cache in data-pipeline/raw/.

Every request identifies the project with a contact address and waits between
requests. A cached file is never downloaded again unless refresh is set.
"""

import time
import urllib.request
from collections.abc import Callable
from pathlib import Path

USER_AGENT = "AppFit-pipeline/0.1 (jose.montoya.delpozo@gmail.com)"


class CachedFetcher:
    def __init__(
        self,
        cache_dir: Path,
        *,
        pause_s: float = 3.0,
        refresh: bool = False,
        opener: Callable = urllib.request.urlopen,
        sleep: Callable[[float], None] = time.sleep,
    ):
        self.cache_dir = cache_dir
        self.pause_s = pause_s
        self.refresh = refresh
        self._open = opener
        self._sleep = sleep
        self._requested = False
        # With refresh, each file is downloaded once per run, then read from the cache.
        self._refreshed: set[str] = set()

    def fetch(self, url: str, cache_name: str) -> bytes:
        path = self.cache_dir / cache_name
        if path.exists() and (not self.refresh or cache_name in self._refreshed):
            return path.read_bytes()

        if self._requested:
            self._sleep(self.pause_s)
        self._requested = True

        request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
        with self._open(request, timeout=60) as response:
            body = response.read()

        path.parent.mkdir(parents=True, exist_ok=True)
        partial = path.with_name(path.name + ".part")
        partial.write_bytes(body)
        partial.replace(path)
        self._refreshed.add(cache_name)
        return body
