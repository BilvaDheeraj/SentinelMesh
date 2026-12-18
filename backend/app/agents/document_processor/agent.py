from __future__ import annotations

from pathlib import Path

from app.core import BaseAgent
from logger import logger

from .models import DocumentProcessorInput, DocumentProcessorOutput

_PLAIN_TEXT_EXTS = {".txt", ".md", ".markdown", ".csv", ".log", ".json", ".yaml", ".yml"}


class DocumentProcessorAgent(BaseAgent):
    """
    Converts uploaded incident evidence into markdown using MarkItDown,
    with safe plain-text fallback for lightweight text/log/CSV files.
    Supports PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, HTML, Markdown, CSV, TXT.
    """

    def __init__(self, **kwargs) -> None:
        super().__init__("document_processor", **kwargs)
        self._converter = None

    def _get_converter(self):
        if self._converter is None:
            from markitdown import MarkItDown

            self._converter = MarkItDown()
        return self._converter

    async def run(self, inp: DocumentProcessorInput) -> DocumentProcessorOutput:
        self._log(f"Processing document filename={inp.filename}")

        if inp.inline_content is not None:
            markdown = inp.inline_content.strip()
            self._log(f"Inline passthrough mode: {len(markdown)} chars for {inp.filename}")
            if not markdown:
                logger.warning(f"[document_processor] Inline content empty for {inp.filename}")
            return DocumentProcessorOutput(
                filename=inp.filename,
                markdown=markdown,
                chunks=max(1, len(markdown) // 2000),
                characters=len(markdown),
                mime_type=inp.mime_type or "text/markdown",
            )

        self._log(f"Converting document: {inp.file_path}")
        ext = Path(inp.filename).suffix.lower()
        markdown = ""

        try:
            converter = self._get_converter()
            result = converter.convert(inp.file_path)
            markdown = (result.text_content or "").strip()
        except Exception as exc:
            if ext in _PLAIN_TEXT_EXTS:
                logger.warning(
                    f"[document_processor] MarkItDown fallback for {inp.filename}: {exc}"
                )
                markdown = Path(inp.file_path).read_text(encoding="utf-8", errors="replace").strip()
            else:
                raise

        if not markdown and ext in _PLAIN_TEXT_EXTS:
            markdown = Path(inp.file_path).read_text(encoding="utf-8", errors="replace").strip()

        if not markdown:
            logger.warning(
                f"[document_processor] Empty markdown extracted for {inp.filename}"
            )

        return DocumentProcessorOutput(
            filename=inp.filename,
            markdown=markdown,
            chunks=max(1, (len(markdown) + 1999) // 2000) if markdown else 0,
            characters=len(markdown),
            mime_type=inp.mime_type,
        )
