import fitz  # PyMuPDF
import base64
from pathlib import Path
from typing import Any
import hashlib


def _color_int_to_hex(color_int: int) -> str:
    """Convert PyMuPDF integer color to hex string."""
    r = (color_int >> 16) & 0xFF
    g = (color_int >> 8) & 0xFF
    b = color_int & 0xFF
    return f"#{r:02x}{g:02x}{b:02x}"


def _flags_to_style(flags: int) -> dict:
    return {
        "bold": bool(flags & 2**4),
        "italic": bool(flags & 2**1),
        "superscript": bool(flags & 2**0),
    }


class PDFAnalyzer:
    def __init__(self, file_path: str):
        self.file_path = str(file_path)
        self.doc = fitz.open(self.file_path)

    def analyze(self) -> dict[str, Any]:
        """Full analysis returning page count, metadata, and per-page data."""
        pages = []
        for page_num in range(len(self.doc)):
            pages.append(self._analyze_page(page_num))

        return {
            "page_count": len(self.doc),
            "metadata": dict(self.doc.metadata),
            "pages": pages,
        }

    def _analyze_page(self, page_num: int) -> dict:
        page = self.doc[page_num]
        rect = page.rect

        text_elements = []
        image_elements = []

        blocks = page.get_text("dict", flags=fitz.TEXT_PRESERVE_WHITESPACE)["blocks"]
        for block in blocks:
            if block["type"] == 0:  # text
                for line in block.get("lines", []):
                    for span in line.get("spans", []):
                        text = span.get("text", "").strip()
                        if not text:
                            continue
                        color_val = span.get("color", 0)
                        # color may be int or tuple
                        if isinstance(color_val, int):
                            hex_color = _color_int_to_hex(color_val)
                        else:
                            hex_color = "#000000"

                        text_elements.append({
                            "bbox": list(span["bbox"]),
                            "text": span["text"],
                            "font": span.get("font", "Helvetica"),
                            "size": round(span.get("size", 12), 2),
                            "color": hex_color,
                            "flags": span.get("flags", 0),
                            "style": _flags_to_style(span.get("flags", 0)),
                            "origin": list(span.get("origin", [span["bbox"][0], span["bbox"][3]])),
                        })
            elif block["type"] == 1:  # image
                img_bbox = block.get("bbox", [0, 0, 0, 0])
                image_elements.append({
                    "bbox": list(img_bbox),
                    "width": img_bbox[2] - img_bbox[0],
                    "height": img_bbox[3] - img_bbox[1],
                    "xref": block.get("image", {}).get("xref") if isinstance(block.get("image"), dict) else None,
                })

        # Extract links
        links = []
        for link in page.get_links():
            uri = link.get("uri", "")
            kind = link.get("kind", 0)
            links.append({
                "bbox": list(link.get("from", fitz.Rect())),
                "uri": uri,
                "kind": kind,  # 0=none, 1=internal, 2=external, 3=launch, 4=action
            })

        return {
            "page_number": page_num + 1,
            "width": rect.width,
            "height": rect.height,
            "rotation": page.rotation,
            "text_elements": text_elements,
            "image_elements": image_elements,
            "links": links,
        }

    def render_page_as_png(self, page_num: int, scale: float = 2.0) -> bytes:
        """Render a page to PNG bytes at given scale."""
        page = self.doc[page_num]
        mat = fitz.Matrix(scale, scale)
        pix = page.get_pixmap(matrix=mat, alpha=False)
        return pix.tobytes("png")

    def render_page_thumbnail(self, page_num: int, max_width: int = 200) -> bytes:
        """Render a small thumbnail for a page."""
        page = self.doc[page_num]
        rect = page.rect
        scale = max_width / rect.width if rect.width > 0 else 0.3
        mat = fitz.Matrix(scale, scale)
        pix = page.get_pixmap(matrix=mat, alpha=False)
        return pix.tobytes("png")

    def save_thumbnail(self, page_num: int, output_path: str, max_width: int = 200):
        """Save a thumbnail to disk."""
        thumb_bytes = self.render_page_thumbnail(page_num, max_width)
        Path(output_path).write_bytes(thumb_bytes)

    def close(self):
        if self.doc:
            self.doc.close()

    def __enter__(self):
        return self

    def __exit__(self, *args):
        self.close()


def detect_if_scanned(file_path: str) -> bool:
    """Heuristic: if most pages have no selectable text, likely scanned."""
    doc = fitz.open(file_path)
    text_pages = 0
    for page in doc:
        text = page.get_text().strip()
        if len(text) > 50:
            text_pages += 1
    doc.close()
    return text_pages < (len(doc) * 0.3)
