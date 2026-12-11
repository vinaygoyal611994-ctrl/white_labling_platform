import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models.document import Document, DocumentEdit
from app.schemas.document import ExportRequest
from app.services.export_engine import ExportEngine

router = APIRouter()


@router.post("/{document_id}/export")
def export_document(
    document_id: int,
    request: ExportRequest,
    db: Session = Depends(get_db),
):
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(404, "Document not found")
    if not doc.file_path or not Path(doc.file_path).exists():
        raise HTTPException(404, "Original PDF not found")

    # Collect all saved edit operations in insertion order
    edits = db.query(DocumentEdit).filter(DocumentEdit.document_id == document_id).order_by(DocumentEdit.id).all()

    settings.exports_dir.mkdir(parents=True, exist_ok=True)
    output_filename = f"export_{document_id}_{uuid.uuid4().hex[:8]}.pdf"
    output_path = settings.exports_dir / output_filename

    engine = ExportEngine(doc.file_path)
    try:
        # Apply saved edits in order
        for edit in edits:
            op = edit.operation
            data = edit.data or {}
            page_num = edit.page_number

            if op == "text_edit" and page_num:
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
            elif op == "delete_element" and page_num:
                engine.delete_element(page_num=page_num, bbox=data.get("bbox", [0, 0, 1, 1]))
            elif op == "image_replace" and page_num:
                if data.get("image_base64"):
                    engine.replace_image(page_num, data["bbox"], data["image_base64"])
            elif op == "add_image" and page_num:
                if data.get("image_base64"):
                    engine.add_image(page_num, data["bbox"], data["image_base64"])
            elif op == "replace_page_bg" and page_num:
                asset_file = data.get("image_file")
                asset_path = str(settings.storage_path / "assets" / asset_file) if asset_file else None
                engine.replace_page_bg(
                    page_num,
                    image_base64=data.get("image_base64"),
                    image_path=asset_path,
                    bbox=data.get("bbox"),
                )
            elif op == "add_text" and page_num:
                engine.add_text(
                    page_num=page_num,
                    bbox=data.get("bbox", [50, 50, 300, 70]),
                    text=data.get("text", ""),
                    font_size=data.get("font_size", 12),
                    color=data.get("color", "#000000"),
                    bg_color=data.get("bg_color"),
                    align=data.get("align", "left"),
                    clear_original=data.get("clear_original", False),
                )

        # Apply branding (header/footer)
        if request.apply_branding and request.branding_config:
            bc = request.branding_config
            page_range = None if request.apply_to_all_pages else request.page_range

            if bc.get("header") and bc["header"].get("enabled"):
                engine.apply_header(bc["header"], pages=page_range)
            if bc.get("footer") and bc["footer"].get("enabled"):
                engine.apply_footer(bc["footer"], pages=page_range)

        engine.export(str(output_path))
    finally:
        engine.close()

    return {
        "export_id": output_filename,
        "download_url": f"/api/documents/{document_id}/download/{output_filename}",
        "filename": output_filename,
    }


@router.get("/{document_id}/download/{export_filename}")
def download_export(document_id: int, export_filename: str, db: Session = Depends(get_db)):
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(404, "Document not found")

    # Security: strip path traversal
    safe_name = Path(export_filename).name
    file_path = settings.exports_dir / safe_name
    if not file_path.exists():
        raise HTTPException(404, "Export file not found")

    return FileResponse(
        path=str(file_path),
        media_type="application/pdf",
        filename=f"edited_{doc.original_filename}",
    )
