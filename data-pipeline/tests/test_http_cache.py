from pathlib import Path

from pipeline.http_cache import USER_AGENT, CachedFetcher


class FakeResponse:
    def __init__(self, body: bytes):
        self._body = body

    def read(self) -> bytes:
        return self._body

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


class FakeNetwork:
    def __init__(self):
        self.requests = []
        self.sleeps = []

    def open(self, request, timeout):
        self.requests.append(request)
        return FakeResponse(f"body of {request.full_url}".encode())

    def sleep(self, seconds):
        self.sleeps.append(seconds)


def make_fetcher(tmp_path: Path, net: FakeNetwork, refresh: bool = False) -> CachedFetcher:
    return CachedFetcher(
        tmp_path / "cache", pause_s=3.0, refresh=refresh, opener=net.open, sleep=net.sleep
    )


def test_user_agent_identifies_the_app_with_a_contact():
    assert USER_AGENT.startswith("AppFit-pipeline/")
    assert "@" in USER_AGENT


def test_downloads_once_and_then_reads_from_the_cache(tmp_path):
    net = FakeNetwork()
    fetcher = make_fetcher(tmp_path, net)

    first = fetcher.fetch("https://example.org/a", "a.html")
    second = fetcher.fetch("https://example.org/a", "a.html")

    assert first == second == b"body of https://example.org/a"
    assert len(net.requests) == 1
    assert (tmp_path / "cache" / "a.html").read_bytes() == first


def test_sends_the_user_agent(tmp_path):
    net = FakeNetwork()
    make_fetcher(tmp_path, net).fetch("https://example.org/a", "a.html")

    assert net.requests[0].get_header("User-agent") == USER_AGENT


def test_pauses_between_network_requests_but_not_before_the_first(tmp_path):
    net = FakeNetwork()
    fetcher = make_fetcher(tmp_path, net)

    fetcher.fetch("https://example.org/a", "a.html")
    fetcher.fetch("https://example.org/b", "b.html")
    fetcher.fetch("https://example.org/b", "b.html")  # cached: no request, no pause

    assert len(net.requests) == 2
    assert net.sleeps == [3.0]


def test_refresh_downloads_again_once_per_run(tmp_path):
    net = FakeNetwork()
    make_fetcher(tmp_path, net).fetch("https://example.org/a", "a.html")

    refreshing = make_fetcher(tmp_path, net, refresh=True)
    refreshing.fetch("https://example.org/a", "a.html")
    refreshing.fetch("https://example.org/a", "a.html")

    assert len(net.requests) == 2
