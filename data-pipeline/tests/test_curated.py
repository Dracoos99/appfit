"""Tests for the hand-maintained CSV files in curated/ (docs/02-datos-alimentos.md §10)."""

from pathlib import Path

import pytest

from pipeline.curated import Alias, Serving, load_aliases, load_servings

KNOWN = {"A1", "C70", "SS155"}


def write(tmp_path: Path, name: str, text: str) -> Path:
    path = tmp_path / name
    path.write_text(text, encoding="utf-8")
    return path


def test_loads_aliases(tmp_path):
    path = write(tmp_path, "aliases.csv", "source_id,alias,source\nC70,Banano de isla,doc §9\n")

    assert load_aliases(path, KNOWN) == [Alias("C70", "Banano de isla", "doc §9")]


def test_a_template_with_only_the_header_is_empty(tmp_path):
    path = write(tmp_path, "servings.csv", "source_id,label,grams,is_default,source\n")

    assert load_servings(path, KNOWN) == []


def test_every_row_needs_a_source(tmp_path):
    path = write(tmp_path, "aliases.csv", "source_id,alias,source\nA1,Amaranto,\n")

    with pytest.raises(ValueError, match="line 2.*source"):
        load_aliases(path, KNOWN)


def test_rejects_a_missing_column(tmp_path):
    path = write(tmp_path, "aliases.csv", "source_id,alias\nA1,Amaranto\n")

    with pytest.raises(ValueError, match="source"):
        load_aliases(path, KNOWN)


def test_rejects_an_unknown_tpca_code(tmp_path):
    path = write(tmp_path, "aliases.csv", "source_id,alias,source\nZ9,Algo,doc\n")

    with pytest.raises(ValueError, match="Z9"):
        load_aliases(path, KNOWN)


def test_rejects_a_curated_id_without_prefix(tmp_path):
    path = write(tmp_path, "aliases.csv", "source_id,alias,source\nlomo-saltado,Lomo,doc\n")

    with pytest.raises(ValueError, match="prefix"):
        load_aliases(path, KNOWN)


def test_accepts_a_known_curated_id_with_prefix(tmp_path):
    path = write(tmp_path, "aliases.csv", "source_id,alias,source\ndish-lomo-saltado,Lomito,doc\n")

    assert load_aliases(path, KNOWN | {"dish-lomo-saltado"})[0].source_id == "dish-lomo-saltado"


def test_loads_servings(tmp_path):
    path = write(
        tmp_path,
        "servings.csv",
        "source_id,label,grams,is_default,source\nC70,1 unidad,120,1,balanza propia\n",
    )

    assert load_servings(path, KNOWN) == [Serving("C70", "1 unidad", 120.0, True, "balanza propia")]


@pytest.mark.parametrize("grams", ["0", "-5", "abc"])
def test_serving_grams_must_be_positive(tmp_path, grams):
    path = write(
        tmp_path, "servings.csv", f"source_id,label,grams,is_default,source\nC70,1 u,{grams},0,x\n"
    )

    with pytest.raises(ValueError):
        load_servings(path, KNOWN)
