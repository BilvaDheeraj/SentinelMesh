from pydantic import BaseModel


class ConvertedDocument(BaseModel):
    filename: str
    markdown: str
    chunks: int = 0
    characters: int = 0
    mime_type: str | None = None


class DocumentConversionResponse(BaseModel):
    documents: list[ConvertedDocument]
    combined_markdown: str
