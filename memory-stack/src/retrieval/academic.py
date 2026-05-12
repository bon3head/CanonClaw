"""AcademicSearch — parallel arXiv / PubMed / CORE / SemanticScholar fetcher.

Each source runs concurrently via asyncio.gather.  Per-source failures are
swallowed (logged as warnings) so one broken endpoint never kills the search.
Results are normalized to Paper and deduplicated by lowercased title.
"""
from __future__ import annotations

import asyncio
import logging
from dataclasses import dataclass, field
from typing import Any

try:
    import defusedxml.ElementTree as ET
except ImportError:  # pragma: no cover — defusedxml must be in requirements
    import xml.etree.ElementTree as ET  # type: ignore[no-redef]

import httpx

logger = logging.getLogger(__name__)


class AcademicAPIError(Exception):
    """Raised when every source failed and zero papers were returned.

    Distinguishes a genuine "no results" (empty list returned) from a
    connectivity failure — callers must not silently treat this as "no papers".
    """
    def __init__(self, failures: list[Exception]) -> None:
        super().__init__(f"All {len(failures)} academic source(s) failed")
        self.failures = failures


# XML namespaces
_ATOM_NS = "http://www.w3.org/2005/Atom"

_ARXIV_URL = "https://export.arxiv.org/api/query"
_SS_URL = "https://api.semanticscholar.org/graph/v1/paper/search"
_PUBMED_ESEARCH = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi"
_PUBMED_EFETCH = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi"
_CORE_URL = "https://api.core.ac.uk/v3/search/works"


@dataclass
class Paper:
    title: str
    abstract: str
    authors: list[str]
    year: int | None
    source: str
    url: str
    doi: str | None = None
    extra: dict[str, Any] = field(default_factory=dict)


class AcademicSearch:
    def __init__(self, timeout: float = 10.0, max_results: int = 10) -> None:
        self.timeout = timeout
        self.max_results = max_results

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    async def search(self, query: str) -> list[Paper]:
        """Fetch from all four sources in parallel; deduplicate by title."""
        tasks = [
            self._fetch_arxiv(query),
            self._fetch_semantic_scholar(query),
            self._fetch_pubmed(query),
            self._fetch_core(query),
        ]
        results = await asyncio.gather(*tasks, return_exceptions=True)

        failures: list[Exception] = []
        papers: list[Paper] = []
        for r in results:
            if isinstance(r, Exception):
                logger.warning("academic fetch failed: %s", r)
                failures.append(r)
            else:
                papers.extend(r)

        # All sources failed and returned nothing — raise so callers know the
        # difference between "topic has no papers" and "network is down".
        if not papers and failures:
            raise AcademicAPIError(failures)

        return self._dedup(papers)

    # ------------------------------------------------------------------
    # Per-source fetchers
    # ------------------------------------------------------------------

    async def _fetch_arxiv(self, query: str) -> list[Paper]:
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            resp = await client.get(
                _ARXIV_URL,
                params={"search_query": f"all:{query}", "max_results": self.max_results},
            )
            resp.raise_for_status()

        root = ET.fromstring(resp.text)
        papers = []
        for entry in root.findall(f"{{{_ATOM_NS}}}entry"):
            title = _text(entry, f"{{{_ATOM_NS}}}title")
            abstract = _text(entry, f"{{{_ATOM_NS}}}summary")
            authors = [
                _text(a, f"{{{_ATOM_NS}}}name")
                for a in entry.findall(f"{{{_ATOM_NS}}}author")
            ]
            published = _text(entry, f"{{{_ATOM_NS}}}published") or ""
            year = int(published[:4]) if len(published) >= 4 else None
            link_el = entry.find(f"{{{_ATOM_NS}}}link[@rel='alternate']")
            url = link_el.attrib.get("href", "") if link_el is not None else ""
            papers.append(Paper(title=title, abstract=abstract, authors=authors,
                                year=year, source="arxiv", url=url))
        return papers

    async def _fetch_semantic_scholar(self, query: str) -> list[Paper]:
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            resp = await client.get(
                _SS_URL,
                params={
                    "query": query,
                    "limit": self.max_results,
                    "fields": "title,abstract,authors,year,externalIds,url",
                },
            )
            resp.raise_for_status()

        data = resp.json().get("data", [])
        papers = []
        for item in data:
            papers.append(Paper(
                title=item.get("title") or "",
                abstract=item.get("abstract") or "",
                authors=[a["name"] for a in item.get("authors", [])],
                year=item.get("year"),
                source="semanticscholar",
                url=item.get("url") or "",
                doi=item.get("externalIds", {}).get("DOI"),
            ))
        return papers

    async def _fetch_pubmed(self, query: str) -> list[Paper]:
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            esearch = await client.get(
                _PUBMED_ESEARCH,
                params={"db": "pubmed", "term": query,
                        "retmax": self.max_results, "retmode": "json"},
            )
            esearch.raise_for_status()
            id_list: list[str] = esearch.json().get("esearchresult", {}).get("idlist", [])

            if not id_list:
                return []

            efetch = await client.get(
                _PUBMED_EFETCH,
                params={"db": "pubmed", "id": ",".join(id_list),
                        "retmode": "xml", "rettype": "abstract"},
            )
            efetch.raise_for_status()

        root = ET.fromstring(efetch.text)
        papers = []
        for article in root.findall(".//PubmedArticle"):
            title = article.findtext(".//ArticleTitle") or ""
            # Join all <AbstractText> segments (structured abstracts have multiple)
            abstract = " ".join(
                t.text for t in article.findall(".//AbstractText") if t.text
            )
            # Authors: prefer ForeName+LastName; fall back to CollectiveName
            authors = []
            for a in article.findall(".//Author"):
                collective = a.findtext("CollectiveName")
                if collective:
                    authors.append(collective.strip())
                else:
                    name = f"{a.findtext('ForeName', '')} {a.findtext('LastName', '')}".strip()
                    if name:
                        authors.append(name)
            year_text = article.findtext(".//PubDate/Year")
            year = int(year_text) if year_text else None
            pmid = article.findtext(".//PMID") or ""
            url = f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/" if pmid else ""
            papers.append(Paper(title=title, abstract=abstract, authors=authors,
                                year=year, source="pubmed", url=url))
        return papers

    async def _fetch_core(self, query: str) -> list[Paper]:
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            resp = await client.get(
                _CORE_URL,
                params={"q": query, "limit": self.max_results},
            )
            resp.raise_for_status()

        items = resp.json().get("results", [])
        papers = []
        for item in items:
            papers.append(Paper(
                title=item.get("title") or "",
                abstract=item.get("abstract") or "",
                authors=[a.get("name", "") for a in item.get("authors", [])],
                year=item.get("yearPublished"),
                source="core",
                url=item.get("downloadUrl") or "",
                doi=item.get("doi"),
            ))
        return papers

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _dedup(papers: list[Paper]) -> list[Paper]:
        seen: set[str] = set()
        unique: list[Paper] = []
        for p in papers:
            key = p.title.strip().lower()
            if key not in seen:
                seen.add(key)
                unique.append(p)
        return unique


def _text(el: ET.Element, tag: str) -> str:
    child = el.find(tag)
    return (child.text or "").strip() if child is not None else ""
