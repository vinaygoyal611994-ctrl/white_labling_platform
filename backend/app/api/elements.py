from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.document import Document, DocumentElement
from app.schemas.document import DocumentElementOut, ElementUpdateRequest

router = APIRouter()


@router.get("/{document_id}/elements", response_model=List[DocumentElementOut])
def get_elements(
    document_id: int,
    page_number: Optional[int] = Query(None),
    element_type: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(404, "Document not found")

    q = db.query(DocumentElement).filter(DocumentElement.document_id == document_id)
    if page_number is not None:
        q = q.filter(DocumentElement.page_number == page_number)
    if element_type:
        q = q.filter(DocumentElement.element_type == element_type)
    return q.all()


@router.patch("/{document_id}/elements/{element_id}", response_model=DocumentElementOut)
def update_element(
    document_id: int,
    element_id: int,
    update: ElementUpdateRequest,
    db: Session = Depends(get_db),
):
    elem = db.query(DocumentElement).filter(
        DocumentElement.id == element_id,
        DocumentElement.document_id == document_id,
    ).first()
    if not elem:
        raise HTTPException(404, "Element not found")

    if update.content is not None:
        elem.content = update.content
    if update.properties is not None:
        elem.properties = {**elem.properties, **update.properties}

    db.commit()
    db.refresh(elem)
    return elem


@router.get("/{document_id}/links", response_model=List[DocumentElementOut])
def get_links(document_id: int, db: Session = Depends(get_db)):
    return (
        db.query(DocumentElement)
        .filter(
            DocumentElement.document_id == document_id,
            DocumentElement.element_type == "link",
        )
        .all()
    )
