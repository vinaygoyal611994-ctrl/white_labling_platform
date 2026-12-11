import fitz  # PyMuPDF
import base64
import io
from pathlib import Path
from typing import Any
from PIL import Image


def _hex_to_rgb_float(hex_color: str) -> tuple[float, float, float]:
    hex_color = hex_color.lstrip("#")
    if len(hex_color) == 3:
        hex_color = "".join(c * 2 for c in hex_color)
    r = int(hex_color[0:2], 16) / 255.0
    g = int(hex_color[2:4], 16) / 255.0
    b = int(hex_color[4:6], 16) / 255.0
    return (r, g, b)


def _pick_font(bold: bool, italic: bool) -> str:
    if bold and italic:
        return "hebi"   # Helvetica Bold Oblique
    if bold:
        return "hebo"   # Helvetica Bold
    if italic:
        return "heit"   # Helvetica Oblique
    return "helv"       # Helvetica


def _insert_bg_image(page, rect, b64: str, size: str, opacity: float, width: int, height: int):
    """Decode and insert a background image into rect with given fit mode and opacity."""
    img_bytes = base64.b64decode(b64.split(",")[-1])
    img = Image.open(io.BytesIO(img_bytes)).convert("RGBA")
    if opacity < 1.0:
        r, g, b, a = img.split()
        a = a.point(lambda x: int(x * opacity))
        img = Image.merge("RGBA", (r, g, b, a))
    if size == "stretch":
        img = img.resize((width, height), Image.LANCZOS)
    elif size == "contain":
        img.thumbnail((width, height), Image.LANCZOS)
    else:  # cover
        ratio = max(width / img.width, height / img.height)
        nw, nh = int(img.width * ratio), int(img.height * ratio)
        img = img.resize((nw, nh), Image.LANCZOS)
        left = (nw - width) // 2
        top = (nh - height) // 2
        img = img.crop((left, top, left + width, top + height))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    page.insert_image(rect, stream=buf.read())


class ExportEngine:
    def __init__(self, original_path: str):
        self.original_path = original_path
        self.doc = fitz.open(original_path)

    def apply_text_edit(self, page_num: int, bbox: list, new_text: str,
                         font_size: float = 12, color: str = "#000000",
                         bold: bool = False, italic: bool = False,
                         align: str = "left"):
        """Replace text: redact without fill (preserves background), then reinsert."""
        page = self.doc[page_num - 1]
        rect = fitz.Rect(bbox)
        rgb = _hex_to_rgb_float(color)
        font_name = _pick_font(bold, italic)
        align_int = {"left": 0, "center": 1, "right": 2}.get(align, 0)

        # Extend rect to right edge of page so any orphaned chars from the
        # same text run (e.g. "ort" from "Report") are also cleared.
        full_line_rect = fitz.Rect(rect.x0, rect.y0 - 1, page.rect.width, rect.y1 + 1)

        # fill=None  → no white/colored fill; background graphics are preserved
        # graphics=0 → PDF_REDACT_LINE_ART_NONE; don't remove vector drawings
        page.add_redact_annot(full_line_rect, fill=None)
        page.apply_redactions(images=fitz.PDF_REDACT_IMAGE_NONE, graphics=0)

        # Use insert_textbox to support alignment; fallback to insert_text if box is too small
        rc = page.insert_textbox(
            rect,
            new_text + "\n",
            fontsize=font_size,
            fontname=font_name,
            color=rgb,
            align=align_int,
        )
        if rc < 0:
            # Text didn't fit in box — use simple insert at baseline
            page.insert_text(
                (rect.x0, rect.y1 - 2),
                new_text,
                fontsize=font_size,
                fontname=font_name,
                color=rgb,
            )

    def apply_header(self, header_config: dict, pages: list[int] | None = None):
        """Add a custom header to specified pages (all if None)."""
        total_pages = len(self.doc)
        target_pages = pages if pages else list(range(1, total_pages + 1))

        height = header_config.get("height", 60)
        bg_color = _hex_to_rgb_float(header_config.get("bg_color", "#ffffff"))
        text_color = _hex_to_rgb_float(header_config.get("text_color", "#000000"))
        company_name = header_config.get("company_name", "")
        tagline = header_config.get("tagline", "")
        website = header_config.get("website", "")
        logo_path = header_config.get("logo_path", "")
        logo_base64 = header_config.get("logo_base64", "")
        font_size = header_config.get("font_size", 14)
        font_bold = bool(header_config.get("font_bold", False))
        font_italic = bool(header_config.get("font_italic", False))
        font_name = _pick_font(font_bold, font_italic)
        align = header_config.get("align", "left")
        bg_image_base64 = header_config.get("bg_image_base64", "")
        bg_image_size = header_config.get("bg_image_size", "cover")
        bg_image_opacity = float(header_config.get("bg_image_opacity", 1.0))

        for page_num in target_pages:
            if page_num < 1 or page_num > total_pages:
                continue
            page = self.doc[page_num - 1]
            rect = page.rect
            header_rect = fitz.Rect(0, 0, rect.width, height)

            # Draw solid background
            page.draw_rect(header_rect, color=bg_color, fill=bg_color)

            # Insert background image if provided
            if bg_image_base64:
                try:
                    _insert_bg_image(page, header_rect, bg_image_base64, bg_image_size,
                                     bg_image_opacity, int(rect.width), int(height))
                except Exception:
                    pass

            # Draw bottom border line
            border_color = _hex_to_rgb_float(header_config.get("border_color", "#e5e7eb"))
            page.draw_line(
                (0, height), (rect.width, height),
                color=border_color, width=1
            )

            x_offset = 10
            y_text = height / 2 + font_size / 2 - 4

            # Insert logo image if provided
            logo_width = 0
            if logo_base64:
                try:
                    logo_bytes = base64.b64decode(logo_base64.split(",")[-1])
                    img = Image.open(io.BytesIO(logo_bytes))
                    logo_h = height - 16
                    logo_w = int(img.width * logo_h / img.height)
                    img = img.resize((logo_w, int(logo_h)), Image.LANCZOS)
                    buf = io.BytesIO()
                    img.save(buf, format="PNG")
                    buf.seek(0)
                    logo_rect = fitz.Rect(x_offset, 8, x_offset + logo_w, 8 + logo_h)
                    page.insert_image(logo_rect, stream=buf.read())
                    logo_width = logo_w + 8
                except Exception:
                    pass
            elif logo_path and Path(logo_path).exists():
                try:
                    img = Image.open(logo_path)
                    logo_h = height - 16
                    logo_w = int(img.width * logo_h / img.height)
                    logo_rect = fitz.Rect(x_offset, 8, x_offset + logo_w, 8 + logo_h)
                    page.insert_image(logo_rect, filename=logo_path)
                    logo_width = logo_w + 8
                except Exception:
                    pass

            text_x = x_offset + logo_width

            if align == "center":
                text_x = rect.width / 2
            elif align == "right":
                text_x = rect.width - 10

            if company_name:
                page.insert_text(
                    (text_x, y_text),
                    company_name,
                    fontsize=font_size,
                    fontname=font_name,
                    color=text_color,
                )

            if tagline:
                page.insert_text(
                    (text_x, y_text + font_size + 2),
                    tagline,
                    fontsize=max(font_size - 3, 8),
                    fontname=font_name,
                    color=_hex_to_rgb_float("#6b7280"),
                )

            if website:
                web_x = rect.width - len(website) * (font_size * 0.55) - 10
                page.insert_text(
                    (web_x, y_text),
                    website,
                    fontsize=max(font_size - 2, 9),
                    fontname=font_name,
                    color=_hex_to_rgb_float("#2563eb"),
                )

    def apply_footer(self, footer_config: dict, pages: list[int] | None = None):
        """Add a custom footer to specified pages."""
        total_pages = len(self.doc)
        target_pages = pages if pages else list(range(1, total_pages + 1))

        height = footer_config.get("height", 40)
        bg_color = _hex_to_rgb_float(footer_config.get("bg_color", "#f9fafb"))
        text_color = _hex_to_rgb_float(footer_config.get("text_color", "#6b7280"))
        left_text = footer_config.get("left_text", "")
        center_text = footer_config.get("center_text", "")
        right_text = footer_config.get("right_text", "")
        show_page_numbers = footer_config.get("show_page_numbers", True)
        font_size = footer_config.get("font_size", 9)
        font_bold = bool(footer_config.get("font_bold", False))
        font_italic = bool(footer_config.get("font_italic", False))
        font_name = _pick_font(font_bold, font_italic)
        logo_base64 = footer_config.get("logo_base64", "")
        bg_image_base64 = footer_config.get("bg_image_base64", "")
        bg_image_size = footer_config.get("bg_image_size", "cover")
        bg_image_opacity = float(footer_config.get("bg_image_opacity", 1.0))

        for page_num in target_pages:
            if page_num < 1 or page_num > total_pages:
                continue
            page = self.doc[page_num - 1]
            rect = page.rect
            footer_rect = fitz.Rect(0, rect.height - height, rect.width, rect.height)

            page.draw_rect(footer_rect, color=bg_color, fill=bg_color)

            # Background image
            if bg_image_base64:
                try:
                    _insert_bg_image(page, footer_rect, bg_image_base64, bg_image_size,
                                     bg_image_opacity, int(rect.width), int(height))
                except Exception:
                    pass

            # Top border line
            border_color = _hex_to_rgb_float(footer_config.get("border_color", "#e5e7eb"))
            page.draw_line(
                (0, rect.height - height),
                (rect.width, rect.height - height),
                color=border_color,
                width=1,
            )

            y_text = rect.height - height / 2 + font_size / 2 - 2

            # Logo
            x_offset = 10
            logo_width = 0
            if logo_base64:
                try:
                    logo_bytes = base64.b64decode(logo_base64.split(",")[-1])
                    img = Image.open(io.BytesIO(logo_bytes))
                    logo_h = height - 10
                    logo_w = int(img.width * logo_h / img.height)
                    img = img.resize((logo_w, int(logo_h)), Image.LANCZOS)
                    buf = io.BytesIO()
                    img.save(buf, format="PNG")
                    buf.seek(0)
                    logo_top = rect.height - height + 5
                    logo_rect = fitz.Rect(x_offset, logo_top, x_offset + logo_w, logo_top + logo_h)
                    page.insert_image(logo_rect, stream=buf.read())
                    logo_width = logo_w + 8
                except Exception:
                    pass

            if left_text:
                page.insert_text((x_offset + logo_width, y_text), left_text,
                                 fontsize=font_size, fontname=font_name, color=text_color)

            if center_text:
                cx = rect.width / 2 - len(center_text) * (font_size * 0.3)
                page.insert_text((cx, y_text), center_text,
                                 fontsize=font_size, fontname=font_name, color=text_color)

            if show_page_numbers:
                page_text = f"Page {page_num} of {total_pages}"
                px = rect.width - len(page_text) * (font_size * 0.55) - 10
                page.insert_text((px, y_text), page_text,
                                 fontsize=font_size, fontname=font_name, color=text_color)
            elif right_text:
                rx = rect.width - len(right_text) * (font_size * 0.55) - 10
                page.insert_text((rx, y_text), right_text,
                                 fontsize=font_size, fontname=font_name, color=text_color)

    def replace_image(self, page_num: int, bbox: list, image_base64: str):
        """Replace an image region with a new image."""
        page = self.doc[page_num - 1]
        rect = fitz.Rect(bbox)
        try:
            img_data = base64.b64decode(image_base64.split(",")[-1])
            img = Image.open(io.BytesIO(img_data))
            buf = io.BytesIO()
            img.save(buf, format="PNG")
            buf.seek(0)
            page.draw_rect(rect, color=(1, 1, 1), fill=(1, 1, 1))
            page.insert_image(rect, stream=buf.read())
        except Exception as e:
            raise ValueError(f"Failed to replace image: {e}")

    def replace_page_bg(self, page_num: int, image_base64: str = None, image_path: str = None, bbox: list = None):
        """Replace page background or place image at specific bbox."""
        page = self.doc[page_num - 1]
        page_rect = page.rect
        target_rect = fitz.Rect(bbox[0], bbox[1], bbox[2], bbox[3]) if bbox and len(bbox) == 4 else page_rect
        # Clear the target area before inserting (redact removes text, images, graphics)
        page.add_redact_annot(target_rect, fill=(1, 1, 1))
        page.apply_redactions(images=fitz.PDF_REDACT_IMAGE_REMOVE, graphics=fitz.PDF_REDACT_LINE_ART_NONE)
        # Load image from file path (preferred) or base64
        if image_path and Path(image_path).exists():
            img = Image.open(image_path).convert("RGB")
        elif image_base64:
            img_data = base64.b64decode(image_base64.split(",")[-1])
            img = Image.open(io.BytesIO(img_data)).convert("RGB")
        else:
            return
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        buf.seek(0)
        page.insert_image(target_rect, stream=buf.read())

    def add_image(self, page_num: int, bbox: list, image_base64: str):
        """Add a new image to a page at given bbox."""
        page = self.doc[page_num - 1]
        rect = fitz.Rect(bbox)
        img_data = base64.b64decode(image_base64.split(",")[-1])
        img = Image.open(io.BytesIO(img_data))
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        buf.seek(0)
        page.insert_image(rect, stream=buf.read())

    def delete_element(self, page_num: int, bbox: list):
        """Cleanly redact an element region."""
        page = self.doc[page_num - 1]
        rect = fitz.Rect(bbox)
        page.add_redact_annot(rect, fill=(1, 1, 1))
        page.apply_redactions(images=fitz.PDF_REDACT_IMAGE_NONE)

    def add_text(self, page_num: int, bbox: list, text: str,
                 font_size: float = 12, color: str = "#000000",
                 bg_color: str | None = None,
                 align: str = "left",
                 clear_original: bool = False):
        """Add new text to a page at a given position with optional background cover."""
        page = self.doc[page_num - 1]
        rect = fitz.Rect(bbox)
        rgb = _hex_to_rgb_float(color)
        align_map = {"left": 0, "center": 1, "right": 2}
        align_val = align_map.get(align, 0)
        if clear_original:
            # Remove existing PDF text/vector content in the area; preserves raster images behind
            page.add_redact_annot(rect, fill=None)
            page.apply_redactions(images=fitz.PDF_REDACT_IMAGE_NONE, graphics=0)
        if bg_color:
            bg_rgb = _hex_to_rgb_float(bg_color)
            page.draw_rect(rect, color=bg_rgb, fill=bg_rgb)
        page.insert_textbox(rect, text, fontsize=font_size, color=rgb, align=align_val)

    def update_link(self, page_num: int, link_index: int, new_uri: str):
        """Update a hyperlink URI on a page."""
        page = self.doc[page_num - 1]
        links = page.get_links()
        if link_index < len(links):
            link = links[link_index]
            link["uri"] = new_uri
            page.update_link(link)

    def delete_page(self, page_num: int):
        """Delete a page (1-indexed)."""
        self.doc.delete_page(page_num - 1)

    def rotate_page(self, page_num: int, angle: int):
        """Rotate a page by angle degrees."""
        page = self.doc[page_num - 1]
        page.set_rotation((page.rotation + angle) % 360)

    def reorder_pages(self, new_order: list[int]):
        """Reorder pages. new_order is a list of 1-indexed page numbers in desired order."""
        zero_indexed = [p - 1 for p in new_order]
        self.doc.select(zero_indexed)

    def export(self, output_path: str):
        """Save the modified document."""
        self.doc.save(str(output_path), garbage=4, deflate=True, clean=True)

    def close(self):
        if self.doc:
            self.doc.close()

    def __enter__(self):
        return self

    def __exit__(self, *args):
        self.close()
