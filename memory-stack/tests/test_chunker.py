"""Tests for the file chunker used by the ingestion pipeline."""
import pytest
from pathlib import Path

from src.ingest.chunker import Chunker, Chunk, should_ingest

# ── should_ingest filter ─────────────────────────────────────────────────────

def test_ts_file_is_ingested():
    assert should_ingest(Path("server/api/runs/index.get.ts")) is True

def test_vue_file_is_ingested():
    assert should_ingest(Path("app/components/BaseCard.vue")) is True

def test_md_file_is_ingested():
    assert should_ingest(Path("docs/DESIGN.md")) is True

def test_sql_file_is_ingested():
    assert should_ingest(Path("server/db/migrations/0000_init.sql")) is True

def test_node_modules_excluded():
    assert should_ingest(Path("node_modules/lodash/index.js")) is False

def test_nuxt_cache_excluded():
    assert should_ingest(Path(".nuxt/components.d.ts")) is False

def test_lock_file_excluded():
    assert should_ingest(Path("bun.lock")) is False

def test_zip_excluded():
    assert should_ingest(Path("archive.zip")) is False

def test_png_excluded():
    assert should_ingest(Path("assets/logo.png")) is False

def test_git_excluded():
    assert should_ingest(Path(".git/config")) is False


# ── Chunker ──────────────────────────────────────────────────────────────────

@pytest.fixture()
def chunker():
    return Chunker(chunk_lines=10, overlap_lines=2)


def test_small_file_is_single_chunk(chunker, tmp_path):
    """Files shorter than chunk_lines produce exactly one chunk."""
    f = tmp_path / "small.ts"
    f.write_text("const x = 1;\n" * 5)
    chunks = chunker.chunk_file(f, repo_root=tmp_path)
    assert len(chunks) == 1


def test_large_file_splits_into_multiple_chunks(chunker, tmp_path):
    """Files longer than chunk_lines produce multiple chunks."""
    f = tmp_path / "big.ts"
    f.write_text("const x = 1;\n" * 25)
    chunks = chunker.chunk_file(f, repo_root=tmp_path)
    assert len(chunks) > 1


def test_chunk_has_required_fields(chunker, tmp_path):
    """Each Chunk has text, path, start_line, end_line, language."""
    f = tmp_path / "server" / "api.ts"
    f.parent.mkdir(parents=True)
    f.write_text("export function hello() {}\n" * 3)
    chunks = chunker.chunk_file(f, repo_root=tmp_path)
    c = chunks[0]
    assert isinstance(c, Chunk)
    assert c.text.strip()
    assert c.path == "server/api.ts"
    assert c.start_line >= 1
    assert c.end_line >= c.start_line
    assert c.language == "typescript"


def test_vue_language_detection(chunker, tmp_path):
    f = tmp_path / "Card.vue"
    f.write_text("<template><div/></template>\n")
    chunks = chunker.chunk_file(f, repo_root=tmp_path)
    assert chunks[0].language == "vue"


def test_overlap_between_chunks(chunker, tmp_path):
    """Consecutive chunks share overlap_lines lines of content."""
    lines = [f"line {i}\n" for i in range(20)]
    f = tmp_path / "overlap.ts"
    f.write_text("".join(lines))
    chunks = chunker.chunk_file(f, repo_root=tmp_path)
    assert len(chunks) >= 2
    # Last lines of chunk 0 should appear at start of chunk 1
    end_of_first = chunks[0].text.splitlines()[-2:]
    start_of_second = chunks[1].text.splitlines()[:2]
    assert end_of_first == start_of_second


def test_chunk_text_is_a_string(chunker, tmp_path):
    f = tmp_path / "a.sql"
    f.write_text("SELECT * FROM users;\n")
    chunks = chunker.chunk_file(f, repo_root=tmp_path)
    assert all(isinstance(c.text, str) for c in chunks)


def test_repo_walk_returns_chunks_for_multiple_files(chunker, tmp_path):
    """walk_repo yields chunks from all eligible files."""
    (tmp_path / "a.ts").write_text("const a = 1;\n" * 3)
    (tmp_path / "b.vue").write_text("<template/>\n" * 3)
    (tmp_path / "skip.png").write_bytes(b"\x89PNG")
    all_chunks = list(chunker.walk_repo(tmp_path))
    paths = {c.path for c in all_chunks}
    assert "a.ts" in paths
    assert "b.vue" in paths
    assert not any("png" in p for p in paths)
