from __future__ import annotations

import os
import tempfile
from pathlib import Path

from fastapi import APIRouter, File, HTTPException, UploadFile, status

from app.api.uris import DocumentURIs
from app.schemas.documents import ConvertedDocument, DocumentConversionResponse
from logger import logger

router = APIRouter()

_ALLOWED_EXTENSIONS = {
    ".pdf",
    ".doc",
    ".docx",
    ".ppt",
    ".pptx",
    ".xls",
    ".xlsx",
    ".html",
    ".htm",
    ".md",
    ".markdown",
    ".csv",
    ".txt",
    ".log",
    ".json",
    ".yaml",
    ".yml",
}
_MAX_FILE_BYTES = 20 * 1024 * 1024  # 20 MB per file


@router.post(
    DocumentURIs.CONVERT,
    response_model=DocumentConversionResponse,
    summary="Convert uploaded incident evidence files to Markdown",
)
async def convert_documents(
    files: list[UploadFile] = File(...),
) -> DocumentConversionResponse:
    if not files:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one file must be uploaded.",
        )

    from app.agents.document_processor import DocumentProcessorAgent, DocumentProcessorInput

    processor = DocumentProcessorAgent()
    converted: list[ConvertedDocument] = []

    for upload in files:
        filename = Path(upload.filename or "document.txt").name
        ext = Path(filename).suffix.lower()
        if ext and ext not in _ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail=f"Unsupported file extension '{ext}' for {filename}.",
            )

        raw_bytes = await upload.read()
        if len(raw_bytes) > _MAX_FILE_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File '{filename}' exceeds the 20 MB limit.",
            )

        tmp_path: str | None = None
        try:
            with tempfile.NamedTemporaryFile(delete=False, suffix=ext or ".txt") as tmp:
                tmp.write(raw_bytes)
                tmp_path = tmp.name

            out = await processor.run(
                DocumentProcessorInput(
                    file_path=tmp_path,
                    filename=filename,
                    mime_type=upload.content_type,
                )
            )
            converted.append(
                ConvertedDocument(
                    filename=out.filename,
                    markdown=out.markdown,
                    chunks=out.chunks,
                    characters=out.characters,
                    mime_type=out.mime_type,
                )
            )
        except HTTPException:
            raise
        except Exception as exc:
            logger.error(f"[Documents] Failed to convert {filename}: {exc}")
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Failed to parse '{filename}': {exc}",
            ) from exc
        finally:
            if tmp_path and os.path.exists(tmp_path):
                os.unlink(tmp_path)

    combined = "\n\n---\n\n".join(
        f"## File: {doc.filename}\n\n{doc.markdown}" for doc in converted if doc.markdown
    )
    return DocumentConversionResponse(documents=converted, combined_markdown=combined)
