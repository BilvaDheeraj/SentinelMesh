from __future__ import annotations

from app.agents.web_searcher import SearchResult, web_search

try:
    from crewai.tools import BaseTool as _CrewBaseTool
except ImportError:
    class _CrewBaseTool:  # type: ignore[no-redef]
        name: str = ""
        description: str = ""


class WebSearchTool(_CrewBaseTool):
    name: str = "web_search"
    description: str = (
        "Search the web using DuckDuckGo. "
        "Use this to find known bugs, CVEs, changelogs, and post-mortems "
        "related to a service or technology. "
        "Input: a search query string. Returns: titles and snippets."
    )

    def _run(self, query: str, max_results: int = 2) -> str:  # type: ignore[override]
        results: list[SearchResult] = web_search(query, max_results=max_results, timeout=2)
        if not results:
            return "No results found."
        return "\n".join(f"[{r.url}] {r.title}: {r.snippet}" for r in results)
