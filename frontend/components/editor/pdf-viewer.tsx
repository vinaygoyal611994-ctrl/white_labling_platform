"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { useEditorStore } from "@/store/editor-store";
import { api } from "@/services/api";
import type { DocumentElement } from "@/types/document";
import { Loader2 } from "lucide-react";

interface PdfViewerProps {
  documentId: number;
}

interface OverlayElement {
  element: DocumentElement;
  style: React.CSSProperties;
}

export function PdfViewer({ documentId }: PdfViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const {
    currentPage,
    zoom,
    activeTool,
    elements,
    selectedElement,
    selectElement,
    setElements,
    setPendingTextEdit,
    pages,
    branding,
    totalPages,
    locallyEditedIds,
    locallyDeletedIds,
    previewVersion,
    pendingDrawText,
    setPendingDrawText,
    placedTexts,
    setEditingPlacedText,
    addEditOperation,
    bumpPreview,
    pendingTemplate,
    updatePendingTemplateBbox,
  } = useEditorStore();

  const [loading, setLoading] = useState(true);
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [overlays, setOverlays] = useState<OverlayElement[]>([]);

  // Draw-text-box state (screen coords relative to img)
  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [drawRect, setDrawRect] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);

  // Paint-style erase stroke
  const BRUSH_RADIUS = 15;
  const [eraseStroke, setEraseStroke] = useState<{ x: number; y: number }[] | null>(null);

  // Template overlay drag/resize state (screen pixels)
  const [localTemplateBbox, setLocalTemplateBbox] = useState<[number, number, number, number] | null>(null);
  const [templateDrag, setTemplateDrag] = useState<{
    mode: "drag" | "resize";
    handle?: string;
    startMouseX: number;
    startMouseY: number;
    startBbox: [number, number, number, number];
  } | null>(null);

  const pageData = pages.find((p) => p.page_number === currentPage);

  // Always use preview URL — backend falls back to plain render when no edits exist.
  // This ensures DB-persisted edits (like replace_page_bg) always show after refresh.
  const imgSrc = api.pages.previewUrl(documentId, currentPage, 2.0, previewVersion);

  // Load elements for current page
  useEffect(() => {
    if (!documentId) return;
    api.elements
      .list(documentId, currentPage)
      .then(setElements)
      .catch(() => setElements([]));
  }, [documentId, currentPage, setElements]);

  // Compute overlay positions when image loads or zoom changes
  const computeOverlays = useCallback(() => {
    if (!imgRef.current || !pageData) return;
    const img = imgRef.current;
    const displayW = img.clientWidth;
    const displayH = img.clientHeight;
    const pdfW = pageData.width;
    const pdfH = pageData.height;

    if (!pdfW || !pdfH) return;

    const scaleX = displayW / pdfW;
    const scaleY = displayH / pdfH;

    const computed: OverlayElement[] = elements
      .filter((el) => el.element_type === "text" || el.element_type === "image")
      .map((el) => {
        const [x0, y0, x1, y1] = el.bbox;
        // PyMuPDF uses top-left origin (Y increases downward) — no flip needed
        const left = x0 * scaleX;
        const top = y0 * scaleY;
        const width = (x1 - x0) * scaleX;
        const height = (y1 - y0) * scaleY;

        return {
          element: el,
          style: {
            position: "absolute" as const,
            left: `${left}px`,
            top: `${top}px`,
            width: `${Math.max(width, 20)}px`,
            height: `${Math.max(height, 16)}px`,
          },
        };
      });
    setOverlays(computed);
  }, [elements, pageData]);

  const handleImageLoad = () => {
    setLoading(false);
    if (imgRef.current) {
      setNaturalSize({
        width: imgRef.current.naturalWidth,
        height: imgRef.current.naturalHeight,
      });
      setImageSize({
        width: imgRef.current.clientWidth,
        height: imgRef.current.clientHeight,
      });
    }
    computeOverlays();
  };

  useEffect(() => {
    setLoading(true);
  }, [currentPage, documentId]);

  useEffect(() => {
    computeOverlays();
  }, [computeOverlays, zoom]);

  // ResizeObserver to recompute overlays on container resize
  useEffect(() => {
    if (!imgRef.current) return;
    const ro = new ResizeObserver(() => computeOverlays());
    ro.observe(imgRef.current);
    return () => ro.disconnect();
  }, [computeOverlays]);

  // Sync local template bbox (screen px) from store (PDF pts) when template changes or image resizes
  useEffect(() => {
    if (templateDrag) return; // don't interrupt active drag
    if (!pendingTemplate || pendingTemplate.pageNum !== currentPage || !pageData || !imgRef.current) {
      setLocalTemplateBbox(null);
      return;
    }
    const { clientWidth: w, clientHeight: h } = imgRef.current;
    if (!w || !h) return;
    const sx = w / pageData.width;
    const sy = h / pageData.height;
    const [x0, y0, x1, y1] = pendingTemplate.bbox;
    setLocalTemplateBbox([x0 * sx, y0 * sy, x1 * sx, y1 * sy]);
  }, [pendingTemplate, currentPage, pageData, imageSize, templateDrag]);

  const getHandleStyle = (handle: string): React.CSSProperties => {
    const size = 10;
    const off = -5;
    const mid = "calc(50% - 5px)";
    const styles: Record<string, React.CSSProperties> = {
      nw: { left: off, top: off, cursor: "nw-resize" },
      n:  { left: mid, top: off, cursor: "n-resize" },
      ne: { right: off, top: off, cursor: "ne-resize" },
      e:  { right: off, top: mid, cursor: "e-resize" },
      se: { right: off, bottom: off, cursor: "se-resize" },
      s:  { left: mid, bottom: off, cursor: "s-resize" },
      sw: { left: off, bottom: off, cursor: "sw-resize" },
      w:  { left: off, top: mid, cursor: "w-resize" },
    };
    return { position: "absolute", width: size, height: size, ...styles[handle] };
  };

  const handleElementClick = (el: DocumentElement, e: React.MouseEvent) => {
    e.stopPropagation();
    if (activeTool === "select" || activeTool === "text") {
      selectElement(el);
      // Always open edit dialog for text elements on click
      if (el.element_type === "text") {
        setPendingTextEdit({
          element: el,
          newText: el.content || "",
          fontSize: el.properties.size || 12,
          color: el.properties.color || "#000000",
          bold: el.properties.bold || false,
          italic: el.properties.italic || false,
          align: "left",
        });
      }
    }
  };

  const handleCanvasClick = () => {
    if (activeTool === "select") selectElement(null);
  };

  // ── Draw-text-box handlers (text tool on empty canvas) ──
  const getImgRelativeCoords = (e: React.MouseEvent) => {
    if (!imgRef.current) return { x: 0, y: 0 };
    const r = imgRef.current.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(e.clientX - r.left, r.width)),
      y: Math.max(0, Math.min(e.clientY - r.top, r.height)),
    };
  };

  const handleDrawMouseDown = (e: React.MouseEvent) => {
    if ((activeTool !== "text" && activeTool !== "erase") || !imgRef.current) return;
    if ((e.target as HTMLElement) !== imgRef.current) return;
    const { x, y } = getImgRelativeCoords(e);
    if (activeTool === "erase") {
      setEraseStroke([{ x, y }]);
    } else {
      setDrawStart({ x, y });
      setDrawRect({ x0: x, y0: y, x1: x, y1: y });
    }
    e.preventDefault();
  };

  const handleDrawMouseMove = (e: React.MouseEvent) => {
    // Template drag/resize takes priority
    if (templateDrag && localTemplateBbox) {
      const dx = e.clientX - templateDrag.startMouseX;
      const dy = e.clientY - templateDrag.startMouseY;
      const [sx0, sy0, sx1, sy1] = templateDrag.startBbox;
      const imgW = imgRef.current?.clientWidth || 595;
      const imgH = imgRef.current?.clientHeight || 842;
      if (templateDrag.mode === "drag") {
        const w = sx1 - sx0;
        const h = sy1 - sy0;
        const nx0 = Math.max(0, Math.min(imgW - w, sx0 + dx));
        const ny0 = Math.max(0, Math.min(imgH - h, sy0 + dy));
        setLocalTemplateBbox([nx0, ny0, nx0 + w, ny0 + h]);
      } else {
        let [nx0, ny0, nx1, ny1] = [sx0, sy0, sx1, sy1];
        const hd = templateDrag.handle || "";
        if (hd.includes("w")) nx0 = Math.min(sx1 - 20, sx0 + dx);
        if (hd.includes("e")) nx1 = Math.max(sx0 + 20, sx1 + dx);
        if (hd.includes("n")) ny0 = Math.min(sy1 - 20, sy0 + dy);
        if (hd.includes("s")) ny1 = Math.max(sy0 + 20, sy1 + dy);
        setLocalTemplateBbox([
          Math.max(0, nx0), Math.max(0, ny0),
          Math.min(imgW, nx1), Math.min(imgH, ny1),
        ]);
      }
      return;
    }
    // Paint erase stroke
    if (activeTool === "erase" && eraseStroke) {
      const { x, y } = getImgRelativeCoords(e);
      setEraseStroke((prev) => (prev ? [...prev, { x, y }] : [{ x, y }]));
      return;
    }
    if (!drawStart) return;
    const { x, y } = getImgRelativeCoords(e);
    setDrawRect({
      x0: Math.min(drawStart.x, x),
      y0: Math.min(drawStart.y, y),
      x1: Math.max(drawStart.x, x),
      y1: Math.max(drawStart.y, y),
    });
  };

  const finalizeTemplateDrag = () => {
    if (localTemplateBbox && pageData && imgRef.current) {
      const { clientWidth: w, clientHeight: h } = imgRef.current;
      const sx = pageData.width / w;
      const sy = pageData.height / h;
      const [lx0, ly0, lx1, ly1] = localTemplateBbox;
      updatePendingTemplateBbox([lx0 * sx, ly0 * sy, lx1 * sx, ly1 * sy]);
    }
    setTemplateDrag(null);
  };

  const handleDrawMouseUp = async () => {
    if (templateDrag) { finalizeTemplateDrag(); return; }

    // Handle paint erase stroke
    if (activeTool === "erase" && eraseStroke && eraseStroke.length > 0 && imgRef.current && pageData) {
      const img = imgRef.current;
      const scaleX = pageData.width / img.clientWidth;
      const scaleY = pageData.height / img.clientHeight;
      const xs = eraseStroke.map((p) => p.x);
      const ys = eraseStroke.map((p) => p.y);
      const sx0 = Math.max(0, Math.min(...xs) - BRUSH_RADIUS);
      const sy0 = Math.max(0, Math.min(...ys) - BRUSH_RADIUS);
      const sx1 = Math.min(img.clientWidth, Math.max(...xs) + BRUSH_RADIUS);
      const sy1 = Math.min(img.clientHeight, Math.max(...ys) + BRUSH_RADIUS);
      if (sx1 - sx0 > 2 && sy1 - sy0 > 2) {
        const pdfBbox: [number, number, number, number] = [
          sx0 * scaleX, sy0 * scaleY, sx1 * scaleX, sy1 * scaleY,
        ];
        try {
          const op = await api.edits.save(documentId, "delete_element", { bbox: pdfBbox }, currentPage);
          addEditOperation(op);
          bumpPreview();
        } catch { /* silent */ }
      }
      setEraseStroke(null);
      return;
    }

    if (!drawStart || !drawRect || !imgRef.current || !pageData) {
      setDrawStart(null);
      setDrawRect(null);
      return;
    }
    const img = imgRef.current;
    const scaleX = pageData.width / img.clientWidth;
    const scaleY = pageData.height / img.clientHeight;
    const minPx = 15;

    if (drawRect.x1 - drawRect.x0 > minPx && drawRect.y1 - drawRect.y0 > minPx) {
      const pdfBbox: [number, number, number, number] = [
        drawRect.x0 * scaleX,
        drawRect.y0 * scaleY,
        drawRect.x1 * scaleX,
        drawRect.y1 * scaleY,
      ];

      if (activeTool === "text") {
        setPendingDrawText({ bbox: pdfBbox, pageNum: currentPage });
      } else if (activeTool === "erase") {
        try {
          const op = await api.edits.save(documentId, "delete_element", { bbox: pdfBbox }, currentPage);
          addEditOperation(op);
          bumpPreview();
        } catch {
          // silent fail — preview will show unchanged
        }
      }
    }
    setDrawStart(null);
    setDrawRect(null);
  };

  const pdfWidth = pageData ? pageData.width : 595;
  const displayWidth = Math.round(pdfWidth * zoom);

  // Compute placed-text overlay positions for current page
  const pageW = pageData?.width || 595;
  const pageH = pageData?.height || 842;
  const displayH = imgRef.current?.clientHeight || pageH;

  return (
    <div className="flex justify-center items-start py-6">
      <div
        className="relative shadow-2xl"
        style={{ width: displayWidth, cursor: (activeTool === "text" || activeTool === "erase") ? "crosshair" : "default" }}
        onMouseDown={handleDrawMouseDown}
        onMouseMove={handleDrawMouseMove}
        onMouseUp={handleDrawMouseUp}
        onMouseLeave={() => {
          if (templateDrag) { finalizeTemplateDrag(); return; }
          if (eraseStroke) { handleDrawMouseUp(); return; }
          handleDrawMouseUp();
        }}
      >
        {loading && (
          <div
            className="absolute inset-0 flex items-center justify-center bg-white z-10"
            style={{ minHeight: 400 }}
          >
            <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
          </div>
        )}
        {/* PDF page rendered as image — no key so browser keeps old image visible while new URL loads */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={`pg${currentPage}`}
          ref={imgRef}
          src={imgSrc}
          alt={`Page ${currentPage}`}
          className="block w-full transition-opacity duration-200"
          style={{ maxWidth: "100%", cursor: "default" }}
          onLoad={handleImageLoad}
          draggable={false}
          onClick={handleCanvasClick}
        />

        {/* Element overlays – click any text/image to edit */}
        {!loading && overlays.map(({ element, style }) => {
          const isSelected = selectedElement?.id === element.id;
          const isText = element.element_type === "text";
          const isDeleted = locallyDeletedIds.includes(element.id);
          const isEdited = locallyEditedIds.includes(element.id);

          // Deleted elements: invisible overlay so they remain un-clickable
          if (isDeleted) {
            return <div key={element.id} style={{ ...style, zIndex: 20 }} className="absolute" />;
          }

          return (
            <div
              key={element.id}
              style={{ ...style, zIndex: 20, overflow: "hidden" }}
              onClick={(e) => handleElementClick(element, e)}
              className={[
                "group absolute transition-all cursor-pointer",
                isSelected
                  ? "outline outline-2 outline-blue-500 bg-blue-500/10"
                  : isEdited
                  ? "hover:outline hover:outline-2 hover:outline-green-500"
                  : isText
                  ? "hover:outline hover:outline-2 hover:outline-blue-400 hover:bg-blue-400/10"
                  : "hover:outline hover:outline-2 hover:outline-orange-400 hover:bg-orange-400/10",
              ].join(" ")}
              title={
                isEdited
                  ? `Edited · click to change: "${(element.content || "").substring(0, 40)}"`
                  : isText
                  ? `Click to edit: "${(element.content || "").substring(0, 40)}"`
                  : "Click to edit image"
              }
            >
              {/* Hover tooltip */}
              {isText && (
                <div className={[
                  "absolute -top-6 left-0 text-white text-[10px] px-1.5 py-0.5 rounded whitespace-nowrap z-30 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none",
                  isEdited ? "bg-green-600" : "bg-gray-900",
                ].join(" ")}>
                  {isEdited ? "✓ Edited" : `✏️ ${element.properties.font} · ${element.properties.size}pt`}
                </div>
              )}
              {isSelected && (
                <div className="absolute -top-6 left-0 bg-blue-600 text-white text-[10px] px-1.5 py-0.5 rounded whitespace-nowrap z-30">
                  Editing…
                </div>
              )}
            </div>
          );
        })}

        {/* ── LIVE HEADER PREVIEW OVERLAY ── */}
        {!loading && branding.header.enabled && (
          <div
            className="absolute left-0 right-0 top-0 z-30 flex items-center px-3 overflow-hidden"
            style={{
              height: `${(branding.header.height / (pageData?.height || 842)) * 100}%`,
              backgroundColor: branding.header.bg_image_base64
                ? "transparent"
                : branding.header.bg_color,
              borderBottom: `1px solid ${branding.header.border_color}`,
            }}
          >
            {/* Background image layer */}
            {branding.header.bg_image_base64 && (
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage: `url(${branding.header.bg_image_base64})`,
                  backgroundSize:
                    branding.header.bg_image_size === "stretch"
                      ? "100% 100%"
                      : branding.header.bg_image_size,
                  backgroundPosition: branding.header.bg_image_position,
                  backgroundRepeat: "no-repeat",
                  opacity: branding.header.bg_image_opacity ?? 1,
                  backgroundColor: branding.header.bg_color,
                }}
              />
            )}
            {/* Solid bg fallback when no image */}
            {!branding.header.bg_image_base64 && (
              <div className="absolute inset-0" style={{ backgroundColor: branding.header.bg_color }} />
            )}
            {/* Logo preview — above bg image */}
            {branding.header.logo_base64 && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={branding.header.logo_base64}
                alt="Logo"
                className="relative z-10 h-full object-contain py-1 mr-2 flex-shrink-0"
                style={{ maxHeight: 40 }}
              />
            )}
            {/* Text area — above bg image */}
            <div
              className={`relative z-10 flex flex-col flex-1 ${
                branding.header.align === "center"
                  ? "items-center"
                  : branding.header.align === "right"
                  ? "items-end"
                  : "items-start"
              }`}
            >
              {branding.header.company_name && (
                <span
                  className="leading-tight"
                  style={{
                    color: branding.header.text_color,
                    fontSize: `${branding.header.font_size * 0.9}px`,
                    fontWeight: branding.header.font_bold ? "bold" : "600",
                    fontStyle: branding.header.font_italic ? "italic" : "normal",
                  }}
                >
                  {branding.header.company_name}
                </span>
              )}
              {branding.header.tagline && (
                <span
                  className="leading-tight opacity-80"
                  style={{
                    color: branding.header.text_color,
                    fontSize: `${Math.max(branding.header.font_size * 0.65, 8)}px`,
                    fontWeight: branding.header.font_bold ? "bold" : "normal",
                    fontStyle: branding.header.font_italic ? "italic" : "normal",
                  }}
                >
                  {branding.header.tagline}
                </span>
              )}
            </div>
            {branding.header.website && (
              <span
                className="relative z-10 ml-2 flex-shrink-0 opacity-80"
                style={{
                  color: branding.header.text_color,
                  fontSize: `${Math.max(branding.header.font_size * 0.7, 8)}px`,
                }}
              >
                {branding.header.website}
              </span>
            )}
            {/* Preview badge */}
            <span className="absolute top-1 right-1 z-20 bg-black/30 text-white text-[8px] px-1.5 py-0.5 rounded">
              PREVIEW
            </span>
          </div>
        )}

        {/* ── LIVE FOOTER PREVIEW OVERLAY ── */}
        {!loading && branding.footer.enabled && (
          <div
            className="absolute left-0 right-0 bottom-0 z-30 flex items-center px-3 overflow-hidden"
            style={{
              height: `${(branding.footer.height / (pageData?.height || 842)) * 100}%`,
              backgroundColor: branding.footer.bg_image_base64 ? "transparent" : branding.footer.bg_color,
              borderTop: `1px solid ${branding.footer.border_color}`,
            }}
          >
            {/* Background image layer */}
            {branding.footer.bg_image_base64 && (
              <div
                className="absolute inset-0"
                style={{
                  backgroundImage: `url(${branding.footer.bg_image_base64})`,
                  backgroundSize: branding.footer.bg_image_size === "stretch" ? "100% 100%" : branding.footer.bg_image_size,
                  backgroundPosition: branding.footer.bg_image_position,
                  backgroundRepeat: "no-repeat",
                  opacity: branding.footer.bg_image_opacity ?? 1,
                  backgroundColor: branding.footer.bg_color,
                }}
              />
            )}
            {!branding.footer.bg_image_base64 && (
              <div className="absolute inset-0" style={{ backgroundColor: branding.footer.bg_color }} />
            )}
            {/* Footer logo */}
            {branding.footer.logo_base64 && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={branding.footer.logo_base64}
                alt="Footer Logo"
                className="relative z-10 h-full object-contain py-1 mr-2 flex-shrink-0"
                style={{ maxHeight: 32 }}
              />
            )}
            {/* Text sections */}
            <span
              className="relative z-10 flex-1 truncate"
              style={{
                color: branding.footer.text_color,
                fontSize: `${branding.footer.font_size * 1.1}px`,
                fontWeight: branding.footer.font_bold ? "bold" : "normal",
                fontStyle: branding.footer.font_italic ? "italic" : "normal",
              }}
            >
              {branding.footer.left_text}
            </span>
            <span
              className="relative z-10 flex-1 text-center truncate"
              style={{
                color: branding.footer.text_color,
                fontSize: `${branding.footer.font_size * 1.1}px`,
                fontWeight: branding.footer.font_bold ? "bold" : "normal",
                fontStyle: branding.footer.font_italic ? "italic" : "normal",
              }}
            >
              {branding.footer.center_text}
            </span>
            <span
              className="relative z-10 flex-1 text-right truncate"
              style={{
                color: branding.footer.text_color,
                fontSize: `${branding.footer.font_size * 1.1}px`,
                fontWeight: branding.footer.font_bold ? "bold" : "normal",
                fontStyle: branding.footer.font_italic ? "italic" : "normal",
              }}
            >
              {branding.footer.show_page_numbers
                ? `Page ${currentPage} of ${totalPages}`
                : branding.footer.right_text}
            </span>
            {/* Preview badge */}
            <span className="absolute bottom-1 right-1 z-20 bg-black/20 text-white text-[8px] px-1 rounded">
              PREVIEW
            </span>
          </div>
        )}

        {/* ── DRAW RECT (text tool box) ── */}
        {drawRect && activeTool === "text" && (
          <div
            className="absolute pointer-events-none z-40 border-2 border-dashed border-orange-500 bg-orange-500/10"
            style={{
              left: drawRect.x0,
              top: drawRect.y0,
              width: drawRect.x1 - drawRect.x0,
              height: drawRect.y1 - drawRect.y0,
            }}
          />
        )}

        {/* ── PAINT ERASE STROKE ── */}
        {eraseStroke && eraseStroke.length > 0 && (
          <svg
            className="absolute inset-0 pointer-events-none z-40"
            style={{ width: "100%", height: "100%", overflow: "visible" }}
          >
            {eraseStroke.length === 1 ? (
              <circle
                cx={eraseStroke[0].x} cy={eraseStroke[0].y} r={BRUSH_RADIUS}
                fill="rgba(239,68,68,0.35)" stroke="rgba(239,68,68,0.7)" strokeWidth={1.5}
              />
            ) : (
              <polyline
                points={eraseStroke.map((p) => `${p.x},${p.y}`).join(" ")}
                stroke="rgba(239,68,68,0.45)"
                strokeWidth={BRUSH_RADIUS * 2}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            )}
          </svg>
        )}

        {/* ── TEMPLATE POSITIONING OVERLAY ── */}
        {!loading && pendingTemplate && pendingTemplate.pageNum === currentPage && localTemplateBbox && (
          <div
            className="absolute z-50 select-none"
            style={{
              left: localTemplateBbox[0],
              top: localTemplateBbox[1],
              width: localTemplateBbox[2] - localTemplateBbox[0],
              height: localTemplateBbox[3] - localTemplateBbox[1],
              border: "2px solid #8b5cf6",
              cursor: templateDrag?.mode === "drag" ? "grabbing" : "grab",
              boxSizing: "border-box",
            }}
            onMouseDown={(e) => {
              e.stopPropagation();
              setTemplateDrag({ mode: "drag", startMouseX: e.clientX, startMouseY: e.clientY, startBbox: localTemplateBbox! });
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={pendingTemplate.dataUrl}
              alt="Template preview"
              draggable={false}
              style={{ width: "100%", height: "100%", objectFit: "fill", pointerEvents: "none", opacity: 0.75, display: "block" }}
            />
            {/* Resize handles */}
            {(["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const).map((handle) => (
              <div
                key={handle}
                style={{
                  ...getHandleStyle(handle),
                  background: "#8b5cf6",
                  border: "1.5px solid white",
                  borderRadius: 2,
                  zIndex: 51,
                }}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  setTemplateDrag({ mode: "resize", handle, startMouseX: e.clientX, startMouseY: e.clientY, startBbox: localTemplateBbox! });
                }}
              />
            ))}
            <div className="absolute -top-6 left-0 bg-purple-600 text-white text-[10px] px-2 py-0.5 rounded-t whitespace-nowrap pointer-events-none select-none">
              Drag to move · corners to resize
            </div>
          </div>
        )}

        {/* ── PLACED TEXT OVERLAYS (instant preview before backend re-render) ── */}
        {!loading && placedTexts
          .filter((t) => t.pageNum === currentPage)
          .map((t) => {
            const scaleX = displayWidth / pageW;
            const scaleY = (imgRef.current?.clientHeight || pageH) / pageH;
            const left = t.bbox[0] * scaleX;
            const top = t.bbox[1] * scaleY;
            const width = (t.bbox[2] - t.bbox[0]) * scaleX;
            const height = (t.bbox[3] - t.bbox[1]) * scaleY;
            const fontPx = t.fontSize * scaleY;
            return (
              <div
                key={t.id}
                className="absolute z-35 group cursor-pointer"
                style={{ left, top, width, height, backgroundColor: t.bgColor || "transparent", overflow: "hidden",
                  outline: "1.5px dashed rgba(59,130,246,0.5)" }}
                title="Click to edit this placed text"
                onClick={() => setEditingPlacedText(t)}
              >
                <span
                  style={{
                    fontSize: fontPx,
                    color: t.color,
                    display: "block",
                    textAlign: t.align,
                    lineHeight: 1.2,
                    padding: "1px",
                  }}
                >
                  {t.text}
                </span>
                <div className="absolute top-0 right-0 bg-blue-500 text-white text-[8px] px-1 opacity-0 group-hover:opacity-100 transition-opacity rounded-bl">
                  ✎ edit
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
}
