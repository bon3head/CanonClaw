"""File chunker for the ingestion pipeline."""
from dataclasses import dataclass
from pathlib import Path
from typing import Iterator

INCLUDE_SUFFIXES = {".ts", ".tsx", ".vue", ".js", ".mjs", ".md", ".sql", ".css", ".py"}
EXCLUDE_DIRS = {"node_modules", ".nuxt", ".git", ".output", "dist", "__pycache__", ".venv",
                ".obsidian", "cache", "sessions", "history", "telemetry", "backups",
                "shell-snapshots", "paste-cache", "chrome", "debug", "ide",
                # claude plugin infrastructure — keep skills/ but skip downloaded plugin JS
                "firecrawl", "nuxt-skills", "obsidian-skills", "openai-codex",
                "claude-plugins-official", "data"}
EXCLUDE_SUFFIXES = {".lock", ".zip", ".png", ".jpg", ".jpeg", ".gif", ".svg", ".woff",
                    ".woff2", ".ttf", ".eot", ".ico", ".map", ".d.ts.map"}
EXCLUDE_NAMES = {"bun.lock", "package-lock.json", "yarn.lock"}

LANG_MAP = {
    ".ts": "typescript", ".tsx": "typescript",
    ".vue": "vue",
    ".js": "javascript", ".mjs": "javascript",
    ".md": "markdown",
    ".sql": "sql",
    ".css": "css",
    ".py": "python",
}


def should_ingest(path: Path) -> bool:
    parts = path.parts
    if any(d in parts for d in EXCLUDE_DIRS):
        return False
    if path.name in EXCLUDE_NAMES:
        return False
    if path.suffix in EXCLUDE_SUFFIXES:
        return False
    return path.suffix in INCLUDE_SUFFIXES


@dataclass
class Chunk:
    text: str
    path: str        # relative to repo root
    start_line: int  # 1-indexed
    end_line: int
    language: str


class Chunker:
    def __init__(self, chunk_lines: int = 60, overlap_lines: int = 10):
        self.chunk_lines = chunk_lines
        self.overlap_lines = overlap_lines

    def chunk_file(self, path: Path, repo_root: Path) -> list[Chunk]:
        try:
            text = path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            return []

        lines = text.splitlines(keepends=True)
        if not lines:
            return []

        rel = path.relative_to(repo_root).as_posix()
        lang = LANG_MAP.get(path.suffix, "text")
        chunks: list[Chunk] = []
        step = max(1, self.chunk_lines - self.overlap_lines)
        i = 0

        while i < len(lines):
            end = min(i + self.chunk_lines, len(lines))
            chunk_text = "".join(lines[i:end])
            if chunk_text.strip():
                chunks.append(Chunk(
                    text=chunk_text,
                    path=rel,
                    start_line=i + 1,
                    end_line=end,
                    language=lang,
                ))
            if end == len(lines):
                break
            i += step

        return chunks

    def walk_repo(self, root: Path) -> Iterator[Chunk]:
        for path in sorted(root.rglob("*")):
            if not path.is_file():
                continue
            if not should_ingest(path.relative_to(root)):
                continue
            yield from self.chunk_file(path, repo_root=root)
