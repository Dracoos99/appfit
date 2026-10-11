import pytest

from pipeline.fetch_tpca import fetch_list, page_url, read_total


def test_page_url_uses_zero_based_page_parameter():
    assert page_url("alimentos", 0) == "https://tablasperuanas.ins.gob.pe/lista-alimentos?page=0"
    assert (
        page_url("preparados", 11)
        == "https://tablasperuanas.ins.gob.pe/lista-alimentos-preparados?page=11"
    )


def test_read_total_from_the_results_header():
    html = "<div class='view-header'>Mostrando 1 - 100 de 1125</div>"
    assert read_total(html) == 1125


def test_read_total_fails_without_header():
    with pytest.raises(ValueError):
        read_total("<html></html>")


class FakeFetcher:
    def __init__(self, total: int):
        self.total = total
        self.calls = []

    def fetch(self, url, cache_name):
        self.calls.append((url, cache_name))
        return f"<p>Mostrando 1 - 100 de {self.total}</p>".encode()


def test_fetch_list_downloads_every_page_reported_by_the_header():
    fetcher = FakeFetcher(total=1103)

    pages = fetch_list(fetcher, "preparados")

    assert len(pages) == 12
    assert fetcher.calls[0][1] == "tpca/preparados-p00.html"
    assert fetcher.calls[-1] == (page_url("preparados", 11), "tpca/preparados-p11.html")
