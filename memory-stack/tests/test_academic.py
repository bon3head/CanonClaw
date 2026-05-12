"""TDD tests for AcademicSearch.

All HTTP calls are mocked with respx so tests run fully offline.
"""
from __future__ import annotations

import pytest
import respx
import httpx


# ── helpers / fixtures ───────────────────────────────────────────────────────

ARXIV_ATOM = """\
<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <entry>
    <id>http://arxiv.org/abs/2501.00001v1</id>
    <title>Deep Learning for Fun</title>
    <summary>An abstract about deep learning.</summary>
    <author><name>Alice Smith</name></author>
    <published>2025-01-01T00:00:00Z</published>
    <link href="http://arxiv.org/abs/2501.00001v1" rel="alternate" type="text/html"/>
  </entry>
</feed>
"""

SEMANTIC_SCHOLAR_RESP = {
    "data": [
        {
            "paperId": "abc123",
            "title": "Transformer Improvements",
            "abstract": "We improve transformers.",
            "authors": [{"name": "Bob Jones"}],
            "year": 2024,
            "externalIds": {"DOI": "10.1/foo"},
            "url": "https://semanticscholar.org/paper/abc123",
        }
    ]
}

PUBMED_ESEARCH_RESP = {"esearchresult": {"idlist": ["38000001"]}}
PUBMED_EFETCH_RESP = """\
<?xml version="1.0"?>
<PubmedArticleSet>
<PubmedArticle>
  <MedlineCitation>
    <PMID>38000001</PMID>
    <Article>
      <ArticleTitle>Neural Networks in Medicine</ArticleTitle>
      <Abstract><AbstractText>Medical deep learning.</AbstractText></Abstract>
      <AuthorList>
        <Author><LastName>Chen</LastName><ForeName>Li</ForeName></Author>
      </AuthorList>
      <Journal>
        <JournalIssue><PubDate><Year>2024</Year></PubDate></JournalIssue>
      </Journal>
    </Article>
  </MedlineCitation>
</PubmedArticle>
</PubmedArticleSet>
"""

CORE_RESP = {
    "results": [
        {
            "id": "core:999",
            "title": "Open Access AI",
            "abstract": "OA abstract.",
            "authors": [{"name": "Diana Wu"}],
            "yearPublished": 2023,
            "doi": None,
            "downloadUrl": "https://core.ac.uk/download/999",
        }
    ]
}


@pytest.fixture
def searcher():
    from src.retrieval.academic import AcademicSearch
    return AcademicSearch()


# ── 1. Paper dataclass ───────────────────────────────────────────────────────

def test_paper_has_required_fields():
    from src.retrieval.academic import Paper
    p = Paper(
        title="Test",
        abstract="Abs",
        authors=["A"],
        year=2025,
        source="arxiv",
        url="http://example.com",
    )
    assert p.title == "Test"
    assert p.source == "arxiv"


# ── 2. per-source parsers ────────────────────────────────────────────────────

@respx.mock
def test_arxiv_returns_papers(searcher):
    respx.get(url__regex=r"export\.arxiv\.org").mock(
        return_value=httpx.Response(200, text=ARXIV_ATOM)
    )
    import asyncio
    results = asyncio.run(searcher._fetch_arxiv("deep learning"))
    assert len(results) == 1
    assert results[0].title == "Deep Learning for Fun"
    assert results[0].source == "arxiv"


@respx.mock
def test_semantic_scholar_returns_papers(searcher):
    respx.get(url__regex=r"api\.semanticscholar\.org").mock(
        return_value=httpx.Response(200, json=SEMANTIC_SCHOLAR_RESP)
    )
    import asyncio
    results = asyncio.run(searcher._fetch_semantic_scholar("transformer"))
    assert len(results) == 1
    assert results[0].title == "Transformer Improvements"
    assert results[0].source == "semanticscholar"


@respx.mock
def test_pubmed_returns_papers(searcher):
    respx.get(url__regex=r"eutils\.ncbi\.nlm\.nih\.gov/entrez/eutils/esearch").mock(
        return_value=httpx.Response(200, json=PUBMED_ESEARCH_RESP)
    )
    respx.get(url__regex=r"eutils\.ncbi\.nlm\.nih\.gov/entrez/eutils/efetch").mock(
        return_value=httpx.Response(200, text=PUBMED_EFETCH_RESP)
    )
    import asyncio
    results = asyncio.run(searcher._fetch_pubmed("medicine"))
    assert len(results) == 1
    assert "Neural Networks" in results[0].title
    assert results[0].source == "pubmed"


@respx.mock
def test_core_returns_papers(searcher):
    respx.get(url__regex=r"api\.core\.ac\.uk").mock(
        return_value=httpx.Response(200, json=CORE_RESP)
    )
    import asyncio
    results = asyncio.run(searcher._fetch_core("open access"))
    assert len(results) == 1
    assert results[0].source == "core"


# ── 3. parallel search + dedup ───────────────────────────────────────────────

@respx.mock
def test_search_deduplicates_by_title(searcher):
    """Two sources returning same title → only one paper returned."""
    duplicate_atom = ARXIV_ATOM  # "Deep Learning for Fun"
    duplicate_ss = {
        "data": [
            {
                "paperId": "dup",
                "title": "Deep Learning for Fun",
                "abstract": "Dup",
                "authors": [],
                "year": 2025,
                "externalIds": {},
                "url": "https://x.com",
            }
        ]
    }

    respx.get(url__regex=r"export\.arxiv\.org").mock(
        return_value=httpx.Response(200, text=duplicate_atom)
    )
    respx.get(url__regex=r"api\.semanticscholar\.org").mock(
        return_value=httpx.Response(200, json=duplicate_ss)
    )
    respx.get(url__regex=r"eutils\.ncbi").mock(
        return_value=httpx.Response(200, json={"esearchresult": {"idlist": []}})
    )
    respx.get(url__regex=r"api\.core\.ac\.uk").mock(
        return_value=httpx.Response(200, json={"results": []})
    )

    import asyncio
    results = asyncio.run(searcher.search("deep learning"))
    titles = [p.title for p in results]
    assert titles.count("Deep Learning for Fun") == 1


@respx.mock
def test_search_returns_papers_from_multiple_sources(searcher):
    respx.get(url__regex=r"export\.arxiv\.org").mock(
        return_value=httpx.Response(200, text=ARXIV_ATOM)
    )
    respx.get(url__regex=r"api\.semanticscholar\.org").mock(
        return_value=httpx.Response(200, json=SEMANTIC_SCHOLAR_RESP)
    )
    respx.get(url__regex=r"eutils\.ncbi").mock(
        return_value=httpx.Response(200, json={"esearchresult": {"idlist": []}})
    )
    respx.get(url__regex=r"api\.core\.ac\.uk").mock(
        return_value=httpx.Response(200, json={"results": []})
    )

    import asyncio
    results = asyncio.run(searcher.search("neural networks"))
    sources = {p.source for p in results}
    assert "arxiv" in sources
    assert "semanticscholar" in sources


# ── 4. source errors are swallowed ───────────────────────────────────────────

@respx.mock
def test_pubmed_collective_name_author(searcher):
    """<CollectiveName> (consortium) must appear in the authors list."""
    collective_efetch = """\
<?xml version="1.0"?>
<PubmedArticleSet>
<PubmedArticle>
  <MedlineCitation>
    <PMID>12345678</PMID>
    <Article>
      <ArticleTitle>Consortium Study</ArticleTitle>
      <Abstract><AbstractText>Background abstract.</AbstractText></Abstract>
      <AuthorList>
        <Author><CollectiveName>The MEGA Consortium</CollectiveName></Author>
      </AuthorList>
      <Journal>
        <JournalIssue><PubDate><Year>2024</Year></PubDate></JournalIssue>
      </Journal>
    </Article>
  </MedlineCitation>
</PubmedArticle>
</PubmedArticleSet>
"""
    respx.get(url__regex=r"eutils\.ncbi\.nlm\.nih\.gov/entrez/eutils/esearch").mock(
        return_value=httpx.Response(200, json={"esearchresult": {"idlist": ["12345678"]}})
    )
    respx.get(url__regex=r"eutils\.ncbi\.nlm\.nih\.gov/entrez/eutils/efetch").mock(
        return_value=httpx.Response(200, text=collective_efetch)
    )
    import asyncio
    results = asyncio.run(searcher._fetch_pubmed("consortium"))
    assert results[0].authors == ["The MEGA Consortium"]


@respx.mock
def test_pubmed_structured_abstract_concatenated(searcher):
    """Structured abstracts split across multiple <AbstractText> are joined."""
    structured_efetch = """\
<?xml version="1.0"?>
<PubmedArticleSet>
<PubmedArticle>
  <MedlineCitation>
    <PMID>99999999</PMID>
    <Article>
      <ArticleTitle>Structured Abstract Study</ArticleTitle>
      <Abstract>
        <AbstractText Label="BACKGROUND">Background section.</AbstractText>
        <AbstractText Label="METHODS">Methods section.</AbstractText>
        <AbstractText Label="RESULTS">Results section.</AbstractText>
      </Abstract>
      <AuthorList>
        <Author><LastName>Smith</LastName><ForeName>Jane</ForeName></Author>
      </AuthorList>
      <Journal>
        <JournalIssue><PubDate><Year>2025</Year></PubDate></JournalIssue>
      </Journal>
    </Article>
  </MedlineCitation>
</PubmedArticle>
</PubmedArticleSet>
"""
    respx.get(url__regex=r"eutils\.ncbi\.nlm\.nih\.gov/entrez/eutils/esearch").mock(
        return_value=httpx.Response(200, json={"esearchresult": {"idlist": ["99999999"]}})
    )
    respx.get(url__regex=r"eutils\.ncbi\.nlm\.nih\.gov/entrez/eutils/efetch").mock(
        return_value=httpx.Response(200, text=structured_efetch)
    )
    import asyncio
    results = asyncio.run(searcher._fetch_pubmed("structured"))
    abstract = results[0].abstract
    assert "Background section." in abstract
    assert "Methods section." in abstract
    assert "Results section." in abstract


@respx.mock
def test_failed_source_does_not_crash_search(searcher):
    """One source 500 → others still return results."""
    respx.get(url__regex=r"export\.arxiv\.org").mock(
        return_value=httpx.Response(500)
    )
    respx.get(url__regex=r"api\.semanticscholar\.org").mock(
        return_value=httpx.Response(200, json=SEMANTIC_SCHOLAR_RESP)
    )
    respx.get(url__regex=r"eutils\.ncbi").mock(
        return_value=httpx.Response(200, json={"esearchresult": {"idlist": []}})
    )
    respx.get(url__regex=r"api\.core\.ac\.uk").mock(
        return_value=httpx.Response(200, json={"results": []})
    )

    import asyncio
    results = asyncio.run(searcher.search("transformers"))
    assert any(p.source == "semanticscholar" for p in results)


@respx.mock
def test_all_sources_fail_raises_academic_api_error(searcher):
    """All sources 500 → AcademicAPIError raised, not silent empty list."""
    from src.retrieval.academic import AcademicAPIError
    respx.get(url__regex=r"export\.arxiv\.org").mock(return_value=httpx.Response(500))
    respx.get(url__regex=r"api\.semanticscholar\.org").mock(return_value=httpx.Response(500))
    respx.get(url__regex=r"eutils\.ncbi").mock(return_value=httpx.Response(500))
    respx.get(url__regex=r"api\.core\.ac\.uk").mock(return_value=httpx.Response(500))

    import asyncio
    with pytest.raises(AcademicAPIError):
        asyncio.run(searcher.search("transformers"))
