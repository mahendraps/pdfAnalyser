from pydantic import BaseModel
from typing import Optional

class PDFRequest(BaseModel):
    name: str
    selected: bool
    file: str


class PDFUpdateRequest(BaseModel):
    name: Optional[str] = None
    selected: Optional[bool] = None
    file: Optional[str] = None

class PDFResponse(BaseModel):
    id: int
    name: str
    selected: bool
    file: str

    class Config:
        from_attributes = True


class QuestionRequest(BaseModel):
    question: str


class BucketFileResponse(BaseModel):
    id: Optional[int] = None
    name: str
    selected: bool = False
    file: str
    is_pdf: bool
    readonly: bool
