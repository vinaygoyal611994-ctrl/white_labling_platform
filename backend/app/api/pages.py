import fitz
import io
from pathlib import Path
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response, StreamingResponse
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models.document import Document, DocumentPage, DocumentEdit
from app.schemas.document import DocumentPageOut
from app.services.pdf_analyzer import PDFAnalyzer
from app.services.export_engine import ExportEngine

router = APIRouter()


@router.get("/{document_id}/pages", response_model=List[DocumentPageOut])
def get_pages(document_id: int, db: Session = Depends(get_db)):
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(404, "Document not found")
    pages = (
        db.query(DocumentPage)
        .filter(DocumentPage.document_id == document_id)
        .order_by(DocumentPage.page_number)
        .all()
    )
    return pages


@router.get("/{document_id}/pages/{page_num}/render")
def render_page(
    document_id: int,
    page_num: int,
    scale: float = 1.5,
    db: Session = Depends(get_db),
):
    """Render a specific PDF page as PNG image."""
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(404, "Document not found")
    if not doc.file_path or not Path(doc.file_path).exists():
        raise HTTPException(404, "PDF file not found")

    # Clamp scale
    scale = max(0.5, min(scale, 4.0))

    try:
        analyzer = PDFAnalyzer(doc.file_path)
        if page_num < 1 or page_num > len(analyzer.doc):
            analyzer.close()
            raise HTTPException(400, f"Page {page_num} out of range")
        img_bytes = analyzer.render_page_as_png(page_num - 1, scale=scale)
        analyzer.close()
        return Response(content=img_bytes, media_type="image/png")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, f"Render error: {e}")


@router.get("/{document_id}/pages/{page_num}/preview")
def preview_page(
    document_id: int,
    page_num: int,
    scale: float = 2.0,
    _v: int = 0,          # cache-buster, ignored server-side
    db: Session = Depends(get_db),
):
    """Render a page with all saved edits applied (live preview)."""
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc or not doc.file_path or not Path(doc.file_path).exists():
        raise HTTPException(404, "Document not found")

    scale = max(0.5, min(scale, 4.0))

    edits = (
        db.query(DocumentEdit)
        .filter(
            DocumentEdit.document_id == document_id,
            DocumentEdit.page_number == page_num,
        )
        .order_by(DocumentEdit.id)
        .all()
    )

    if not edits:
        # No edits for this page — normal render
        try:
            analyzer = PDFAnalyzer(doc.file_path)
            img = analyzer.render_page_as_png(page_num - 1, scale=scale)
            analyzer.close()
            return Response(content=img, media_type="image/png")
        except Exception as e:
            raise HTTPException(500, str(e))

    # Apply edits in-memory and render
    try:
        engine = ExportEngine(doc.file_path)
        for edit in edits:
            try:
                op = edit.operation
                data = edit.data or {}
                if op == "text_edit":
                    engine.apply_text_edit(
                        page_num=page_num,
                        bbox=data.get("bbox", [0, 0, 100, 20]),
                        new_text=data.get("new_text", ""),
                        font_size=data.get("font_size", 12),
                        color=data.get("color", "#000000"),
                        bold=bool(data.get("bold", False)),
                        italic=bool(data.get("italic", False)),
                        align=data.get("align", "left"),
                    )
                elif op == "delete_element":
                    engine.delete_element(
                        page_num=page_num,
                        bbox=data.get("bbox", [0, 0, 1, 1]),
                    )
                elif op == "add_text":
                    engine.add_text(
                        page_num=page_num,
                        bbox=data.get("bbox", [50, 50, 300, 80]),
                        text=data.get("text", ""),
                        font_size=data.get("font_size", 12),
                        color=data.get("color", "#000000"),
                        bg_color=data.get("bg_color"),
                        align=data.get("align", "left"),
                        clear_original=data.get("clear_original", False),
                    )
                elif op == "replace_page_bg":
                    asset_file = data.get("image_file")
                    asset_path = str(settings.storage_path / "assets" / asset_file) if asset_file else None
                    engine.replace_page_bg(
                        page_num,
                        image_base64=data.get("image_base64"),
                        image_path=asset_path,
                        bbox=data.get("bbox"),
                    )
            except Exception:
                pass  # skip broken edit, continue rendering rest
        page = engine.doc[page_num - 1]
        mat = fitz.Matrix(scale, scale)
        pix = page.get_pixmap(matrix=mat, alpha=False)
        png_bytes = pix.tobytes("png")
        engine.close()
        return Response(content=png_bytes, media_type="image/png")
    except Exception as e:
        raise HTTPException(500, f"Preview render error: {e}")


@router.get("/{document_id}/pages/{page_num}/thumbnail")
def get_thumbnail(document_id: int, page_num: int, db: Session = Depends(get_db)):
    """Return cached thumbnail or generate on-the-fly."""
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(404, "Document not found")

    # Check cache
    page = (
        db.query(DocumentPage)
        .filter(DocumentPage.document_id == document_id, DocumentPage.page_number == page_num)
        .first()
    )
    if page and page.thumbnail_path and Path(page.thumbnail_path).exists():
        img_bytes = Path(page.thumbnail_path).read_bytes()
        return Response(content=img_bytes, media_type="image/png")

    # Generate on-the-fly
    if not doc.file_path or not Path(doc.file_path).exists():
        raise HTTPException(404, "PDF file not found")
    try:
        analyzer = PDFAnalyzer(doc.file_path)
        img_bytes = analyzer.render_page_thumbnail(page_num - 1)
        analyzer.close()
        return Response(content=img_bytes, media_type="image/png")
    except Exception as e:
        raise HTTPException(500, f"Thumbnail error: {e}")
