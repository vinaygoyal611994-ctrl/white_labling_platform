from pydantic import BaseModel
from typing import Any, Optional
from datetime import datetime


class DocumentOut(BaseModel):
    id: int
    filename: str
    original_filename: str
    file_size: int
    page_count: int
    status: str
    doc_metadata: dict
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class DocumentPageOut(BaseModel):
    id: int
    document_id: int
    page_number: int
    width: float
    height: float
    thumbnail_path: Optional[str]
    rotation: int

    class Config:
        from_attributes = True


class DocumentElementOut(BaseModel):
    id: int
    document_id: int
    page_number: int
    element_type: str
    bbox: list
    content: Optional[str]
    properties: dict
    is_editable: bool

    class Config:
        from_attributes = True


class ElementUpdateRequest(BaseModel):
    content: Optional[str] = None
    properties: Optional[dict] = None


class EditOperationCreate(BaseModel):
    operation: str
    page_number: Optional[int] = None
    element_id: Optional[int] = None
    data: dict


class EditOperationOut(BaseModel):
    id: int
    document_id: int
    operation: str
    page_number: Optional[int]
    element_id: Optional[int]
    data: dict
    created_at: datetime

    class Config:
        from_attributes = True


class BrandingProfileCreate(BaseModel):
    name: str
    company_name: Optional[str] = None
    website: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    primary_color: str = "#1a1a2e"
    secondary_color: str = "#16213e"
    header_config: dict = {}
    footer_config: dict = {}


class BrandingProfileOut(BrandingProfileCreate):
    id: int
    logo_path: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True


class ExportRequest(BaseModel):
    apply_branding: bool = True
    branding_config: Optional[dict] = None
    apply_to_all_pages: bool = True
    page_range: Optional[list[int]] = None
