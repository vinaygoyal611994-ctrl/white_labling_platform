import os
import shutil
import uuid
from pathlib import Path
from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, BackgroundTasks
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models.document import Document, DocumentPage, DocumentElement, DocumentEdit
from app.schemas.document import DocumentOut, EditOperationCreate, EditOperationOut
from app.services.pdf_analyzer import PDFAnalyzer

router = APIRouter()


def _run_analysis(document_id: int, file_path: str, db_url: str):
    """Background task: analyze PDF and store elements."""
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from app.models.document import Document, DocumentPage, DocumentElement

    connect_args = {"check_same_thread": False} if "sqlite" in db_url else {}
    engine = create_engine(db_url, connect_args=connect_args)
    Session = sessionmaker(bind=engine)
    db = Session()

    try:
        doc = db.query(Document).filter(Document.id == document_id).first()
        if not doc:
            return
        doc.status = "analyzing"
        db.commit()

        analyzer = PDFAnalyzer(file_path)
        result = analyzer.analyze()

        doc.page_count = result["page_count"]
        doc.doc_metadata = result["metadata"]
        db.commit()

        # Clear existing pages/elements
        db.query(DocumentPage).filter(DocumentPage.document_id == document_id).delete()
        db.query(DocumentElement).filter(DocumentElement.document_id == document_id).delete()

        thumbnails_dir = settings.thumbnails_dir / str(document_id)
        thumbnails_dir.mkdir(parents=True, exist_ok=True)

        for page_data in result["pages"]:
            page_num = page_data["page_number"]

            # Save thumbnail
            thumb_filename = f"page_{page_num}.png"
            thumb_path = thumbnails_dir / thumb_filename
            analyzer.save_thumbnail(page_num - 1, str(thumb_path))

            db_page = DocumentPage(
                document_id=document_id,
                page_number=page_num,
                width=page_data["width"],
                height=page_data["height"],
                thumbnail_path=str(thumb_path),
                rotation=page_data.get("rotation", 0),
            )
            db.add(db_page)

            # Store text elements
            for elem in page_data["text_elements"]:
                db_elem = DocumentElement(
                    document_id=document_id,
                    page_number=page_num,
                    element_type="text",
                    bbox=elem["bbox"],
                    content=elem["text"],
                    properties={
                        "font": elem["font"],
                        "size": elem["size"],
                        "color": elem["color"],
                        "style": elem["style"],
                        "origin": elem["origin"],
                    },
                    is_editable=True,
                )
                db.add(db_elem)

            # Store image elements
            for elem in page_data["image_elements"]:
                db_elem = DocumentElement(
                    document_id=document_id,
                    page_number=page_num,
                    element_type="image",
                    bbox=elem["bbox"],
                    content=None,
                    properties={"width": elem["width"], "height": elem["height"]},
                    is_editable=True,
                )
                db.add(db_elem)

            # Store links
            for link in page_data["links"]:
                if link["uri"]:
                    db_elem = DocumentElement(
                        document_id=document_id,
                        page_number=page_num,
                        element_type="link",
                        bbox=link["bbox"],
                        content=link["uri"],
                        properties={"kind": link["kind"]},
                        is_editable=True,
                    )
                    db.add(db_elem)

        db.commit()
        analyzer.close()

        doc.status = "ready"
        db.commit()
    except Exception as e:
        if db.query(Document).filter(Document.id == document_id).first():
            doc = db.query(Document).filter(Document.id == document_id).first()
            doc.status = "error"
            doc.doc_metadata = {"error": str(e)}
            db.commit()
    finally:
        db.close()


@router.post("", response_model=DocumentOut)
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(400, "Only PDF files are accepted")

    settings.uploads_dir.mkdir(parents=True, exist_ok=True)

    unique_name = f"{uuid.uuid4().hex}_{file.filename}"
    file_path = settings.uploads_dir / unique_name

    contents = await file.read()
    if len(contents) > settings.max_upload_bytes:
        raise HTTPException(413, f"File too large. Max {settings.MAX_UPLOAD_SIZE_MB}MB")

    file_path.write_bytes(contents)

    db_doc = Document(
        filename=unique_name,
        original_filename=file.filename,
        file_path=str(file_path),
        file_size=len(contents),
        status="uploaded",
    )
    db.add(db_doc)
    db.commit()
    db.refresh(db_doc)

    # Analyze in background
    background_tasks.add_task(
        _run_analysis, db_doc.id, str(file_path), settings.DATABASE_URL
    )

    return db_doc


@router.get("", response_model=List[DocumentOut])
def list_documents(skip: int = 0, limit: int = 50, db: Session = Depends(get_db)):
    return db.query(Document).order_by(Document.created_at.desc()).offset(skip).limit(limit).all()


@router.get("/{document_id}", response_model=DocumentOut)
def get_document(document_id: int, db: Session = Depends(get_db)):
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(404, "Document not found")
    return doc


@router.delete("/{document_id}")
def delete_document(document_id: int, db: Session = Depends(get_db)):
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(404, "Document not found")

    # Remove files
    try:
        if doc.file_path and Path(doc.file_path).exists():
            Path(doc.file_path).unlink()
        thumb_dir = settings.thumbnails_dir / str(document_id)
        if thumb_dir.exists():
            shutil.rmtree(thumb_dir)
    except Exception:
        pass

    db.delete(doc)
    db.commit()
    return {"detail": "Deleted"}


@router.post("/{document_id}/edits", response_model=EditOperationOut)
def save_edit(document_id: int, edit: EditOperationCreate, db: Session = Depends(get_db)):
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(404, "Document not found")

    db_edit = DocumentEdit(
        document_id=document_id,
        operation=edit.operation,
        page_number=edit.page_number,
        element_id=edit.element_id,
        data=edit.data,
    )
    db.add(db_edit)
    db.commit()
    db.refresh(db_edit)
    return db_edit


@router.get("/{document_id}/edits", response_model=List[EditOperationOut])
def get_edits(document_id: int, db: Session = Depends(get_db)):
    return db.query(DocumentEdit).filter(DocumentEdit.document_id == document_id).all()


@router.delete("/{document_id}/edits/{edit_id}")
def delete_edit(document_id: int, edit_id: int, db: Session = Depends(get_db)):
    edit = db.query(DocumentEdit).filter(
        DocumentEdit.id == edit_id,
        DocumentEdit.document_id == document_id,
    ).first()
    if not edit:
        raise HTTPException(404, "Edit not found")
    db.delete(edit)
    db.commit()
    return {"detail": "Deleted"}


@router.delete("/{document_id}/edits")
def clear_edits(document_id: int, db: Session = Depends(get_db)):
    db.query(DocumentEdit).filter(DocumentEdit.document_id == document_id).delete()
    db.commit()
    return {"detail": "All edits cleared"}


@router.post("/{document_id}/upload-asset")
async def upload_asset(document_id: int, file: UploadFile = File(...)):
    """Upload an image asset (template, etc.) and return its stored filename."""
    assets_dir = settings.storage_path / "assets"
    assets_dir.mkdir(parents=True, exist_ok=True)
    ext = Path(file.filename or "image.png").suffix or ".png"
    asset_id = uuid.uuid4().hex
    filename = f"{asset_id}{ext}"
    dest = assets_dir / filename
    with open(dest, "wb") as f:
        content = await file.read()
        f.write(content)
    return {"asset_id": asset_id, "filename": filename}
