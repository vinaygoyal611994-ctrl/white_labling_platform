"use client";

import React, { useState, useEffect } from "react";
import {
  Type,
  Image as ImageIcon,
  Link2,
  Trash2,
  Check,
  X,
  UploadCloud,
  RotateCcw,
  Move,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { useEditorStore } from "@/store/editor-store";
import { api } from "@/services/api";
import toast from "react-hot-toast";

interface RightSidebarProps {
  documentId: number;
}

export function RightSidebar({ documentId }: RightSidebarProps) {
  const {
    selectedElement,
    activeTool,
    addEditOperation,
    removeEditOperation,
    editOperations,
    selectElement,
    document: doc,
    currentPage,
    pages,
    elements,
    setCurrentPage,
    totalPages,
    bumpPreview,
    pendingTemplate,
    lastTemplateEditId,
    setPendingTemplate,
    setLastTemplateEditId,
  } = useEditorStore();

  const [editText, setEditText] = useState("");
  const [editFontSize, setEditFontSize] = useState(12);
  const [editColor, setEditColor] = useState("#000000");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (selectedElement?.element_type === "text") {
      setEditText(selectedElement.content || "");
      setEditFontSize(selectedElement.properties.size || 12);
      setEditColor(selectedElement.properties.color || "#000000");
    }
  }, [selectedElement]);

  const handleSaveTextEdit = async () => {
    if (!selectedElement || !doc) return;
    setSaving(true);
    try {
      const op = await api.edits.save(
        documentId,
        "text_edit",
        {
          bbox: selectedElement.bbox,
          new_text: editText,
          font_size: editFontSize,
          color: editColor,
        },
        currentPage,
        selectedElement.id
      );
      addEditOperation(op);
      await api.elements.update(documentId, selectedElement.id, {
        content: editText,
        properties: {
          ...selectedElement.properties,
          size: editFontSize,
          color: editColor,
        },
      });
      toast.success("Text edit queued");
      selectElement(null);
    } catch {
      toast.error("Failed to save edit");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteElement = async () => {
    if (!selectedElement || !doc) return;
    setSaving(true);
    try {
      const op = await api.edits.save(
        documentId,
        "delete_element",
        { bbox: selectedElement.bbox },
        currentPage,
        selectedElement.id
      );
      addEditOperation(op);
      toast.success("Element will be removed on export");
      selectElement(null);
    } catch {
      toast.error("Failed to queue deletion");
    } finally {
      setSaving(false);
    }
  };

  const handleTemplateUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    const uploadToast = toast.loading("Uploading template...");
    try {
      const { filename } = await api.edits.uploadAsset(documentId, file);
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        const page = pages.find((p) => p.page_number === currentPage);
        const pdfW = page?.width || 595;
        const pdfH = page?.height || 842;
        setPendingTemplate({ filename, dataUrl, bbox: [0, 0, pdfW, pdfH], pageNum: currentPage });
        toast.success("Drag & resize on the PDF, then click Apply", { id: uploadToast });
      };
      reader.readAsDataURL(file);
    } catch {
      toast.error("Failed to upload template", { id: uploadToast });
    }
  };

  const handleApplyTemplate = async () => {
    if (!pendingTemplate) return;
    setSaving(true);
    try {
      const op = await api.edits.save(
        documentId,
        "replace_page_bg",
        { image_file: pendingTemplate.filename, bbox: pendingTemplate.bbox },
        currentPage
      );
      addEditOperation(op);
      setLastTemplateEditId(op.id);
      setPendingTemplate(null);
      bumpPreview();
      toast.success("Template applied!");
    } catch {
      toast.error("Failed to apply template");
    } finally {
      setSaving(false);
    }
  };

  const handleUndoTemplate = async () => {
    if (!lastTemplateEditId) return;
    setSaving(true);
    try {
      await api.edits.delete(documentId, lastTemplateEditId);
      removeEditOperation(lastTemplateEditId);
      setLastTemplateEditId(null);
      bumpPreview();
      toast.success("Template reverted");
    } catch {
      toast.error("Failed to undo template");
    } finally {
      setSaving(false);
    }
  };

  const textElements = elements.filter((e) => e.element_type === "text");
  const imageElements = elements.filter((e) => e.element_type === "image");
  const hasElements = elements.length > 0;

  if (!selectedElement) {
    return (
      <aside className="w-64 bg-white border-l border-gray-200 flex flex-col">
        <div className="p-4 border-b border-gray-200">
          <h3 className="text-sm font-semibold text-gray-700">Page Info</h3>
        </div>
        <div className="flex-1 flex flex-col p-4 gap-4">
          {/* Element counts */}
          <div className="bg-gray-50 rounded-lg p-3 space-y-2">
            <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
              Page {currentPage} Elements
            </p>
            <div className="flex items-center justify-between">
              <span className="text-xs text-gray-500 flex items-center gap-1">
                <Type className="h-3 w-3" /> Text blocks
              </span>
              <span className={`text-xs font-bold ${textElements.length > 0 ? "text-blue-600" : "text-gray-300"}`}>
                {textElements.length}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-gray-500 flex items-center gap-1">
                <ImageIcon className="h-3 w-3" /> Images
              </span>
              <span className={`text-xs font-bold ${imageElements.length > 0 ? "text-orange-600" : "text-gray-300"}`}>
                {imageElements.length}
              </span>
            </div>
          </div>

          {!hasElements ? (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-center">
              <p className="text-xs font-semibold text-amber-700">
                No editable elements on this page
              </p>
              <p className="text-xs text-amber-600 mt-1">
                This page may be a cover image or graphic-only page.
              </p>
              {currentPage < totalPages && (
                <button
                  onClick={() => setCurrentPage(currentPage + 1)}
                  className="mt-2 text-xs font-medium text-amber-800 underline"
                >
                  Go to page {currentPage + 1} →
                </button>
              )}
            </div>
          ) : (
            <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 text-center">
              <Type className="h-5 w-5 text-blue-500 mx-auto mb-1" />
              <p className="text-xs font-semibold text-blue-700">
                {textElements.length} text element{textElements.length !== 1 ? "s" : ""} found
              </p>
              <p className="text-xs text-blue-500 mt-1">
                Click any highlighted text in the PDF to edit it
              </p>
            </div>
          )}

          {/* Replace Template */}
          {pendingTemplate && pendingTemplate.pageNum === currentPage ? (
            <div>
              <p className="text-xs font-semibold text-purple-600 uppercase tracking-wide mb-2 flex items-center gap-1">
                <Move className="h-3 w-3" /> Position Template
              </p>
              <div className="bg-purple-50 border border-purple-200 rounded-lg p-2 mb-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={pendingTemplate.dataUrl} alt="Preview" className="w-full h-14 object-contain rounded mb-1" />
                <p className="text-[10px] text-purple-700 font-medium text-center">Drag on PDF to move</p>
                <p className="text-[10px] text-purple-500 text-center">Corner handles to resize</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" className="flex-1 bg-purple-600 hover:bg-purple-700 gap-1" onClick={handleApplyTemplate} disabled={saving}>
                  <Check className="h-3.5 w-3.5" /> Apply
                </Button>
                <Button size="sm" variant="outline" className="flex-1 gap-1" onClick={() => setPendingTemplate(null)}>
                  <X className="h-3.5 w-3.5" /> Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                Replace Template
              </p>
              <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-dashed border-purple-300 rounded-lg cursor-pointer hover:border-purple-500 hover:bg-purple-50/50 transition-all group">
                <UploadCloud className="h-6 w-6 text-purple-400 group-hover:text-purple-600 mb-1" />
                <span className="text-xs font-medium text-purple-600">Upload new template</span>
                <span className="text-[10px] text-purple-400 mt-0.5">PNG / JPG — drag to position</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleTemplateUpload} />
              </label>
              {lastTemplateEditId && (
                <button
                  onClick={handleUndoTemplate}
                  disabled={saving}
                  className="mt-2 w-full text-xs py-1.5 rounded border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-40 flex items-center justify-center gap-1"
                >
                  <RotateCcw className="h-3 w-3" /> Undo Last Template
                </button>
              )}
              <p className="text-[10px] text-gray-400 mt-1.5 text-center">
                Upload → drag & resize → Apply
              </p>
            </div>
          )}

          {/* Quick navigation */}
          <div>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
              Navigate
            </p>
            <div className="flex gap-1">
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage <= 1}
                className="flex-1 text-xs py-1.5 rounded border border-gray-200 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                ← Prev
              </button>
              <button
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage >= totalPages}
                className="flex-1 text-xs py-1.5 rounded border border-gray-200 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Next →
              </button>
            </div>
          </div>

          <p className="text-xs text-gray-400 text-center">
            Hover over text in the PDF to see editable areas
          </p>
        </div>
      </aside>
    );
  }

  if (selectedElement?.element_type === "text") {
    return (
      <aside className="w-64 bg-white border-l border-gray-200 flex flex-col overflow-y-auto">
        <div className="p-4 border-b border-gray-200 flex items-center gap-2">
          <Type className="h-4 w-4 text-blue-600" />
          <h3 className="text-sm font-semibold text-gray-700">Text Properties</h3>
        </div>
        <div className="flex-1 p-4 space-y-4">
          {/* Text content */}
          <div>
            <Label className="mb-1 block">Content</Label>
            <textarea
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              rows={4}
              className="w-full text-sm border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          {/* Font size */}
          <div>
            <Label className="mb-1 block">Font Size: {Math.round(editFontSize)}pt</Label>
            <Slider
              value={[editFontSize]}
              onValueChange={([v]) => setEditFontSize(v)}
              min={6}
              max={72}
              step={0.5}
            />
          </div>

          {/* Color */}
          <div>
            <Label className="mb-1 block">Text Color</Label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={editColor}
                onChange={(e) => setEditColor(e.target.value)}
                className="h-8 w-10 rounded cursor-pointer border border-gray-300"
              />
              <Input
                value={editColor}
                onChange={(e) => setEditColor(e.target.value)}
                className="flex-1 font-mono text-xs"
                placeholder="#000000"
              />
            </div>
          </div>

          {/* Original info */}
          <div className="bg-gray-50 rounded-md p-3 text-xs text-gray-500 space-y-1">
            <p><span className="font-medium">Font:</span> {selectedElement.properties.font || "Unknown"}</p>
            <p><span className="font-medium">Original size:</span> {selectedElement.properties.size}pt</p>
            <p><span className="font-medium">Page:</span> {selectedElement.page_number}</p>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2">
            <Button size="sm" onClick={handleSaveTextEdit} disabled={saving} className="gap-1">
              <Check className="h-3.5 w-3.5" />
              Apply Edit
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => selectElement(null)}
              className="gap-1"
            >
              <X className="h-3.5 w-3.5" />
              Cancel
            </Button>
            {/* Revert to original — only shown if this element has a saved edit */}
            {(() => {
              const lastEdit = [...editOperations]
                .reverse()
                .find((op) => op.operation === "text_edit" && op.element_id === selectedElement.id);
              if (!lastEdit) return null;
              return (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={saving}
                  className="gap-1 border-orange-300 text-orange-600 hover:bg-orange-50"
                  onClick={async () => {
                    setSaving(true);
                    try {
                      await api.edits.delete(documentId, lastEdit.id);
                      removeEditOperation(lastEdit.id);
                      bumpPreview();
                      selectElement(null);
                      toast.success("Text reverted to original");
                    } catch {
                      toast.error("Failed to revert");
                    } finally {
                      setSaving(false);
                    }
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Revert to Original
                </Button>
              );
            })()}
            <Button
              size="sm"
              variant="destructive"
              onClick={handleDeleteElement}
              disabled={saving}
              className="gap-1"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Element
            </Button>
          </div>
        </div>
      </aside>
    );
  }

  if (selectedElement?.element_type === "image") {
    return (
      <aside className="w-64 bg-white border-l border-gray-200 flex flex-col">
        <div className="p-4 border-b border-gray-200 flex items-center gap-2">
          <ImageIcon className="h-4 w-4 text-orange-600" />
          <h3 className="text-sm font-semibold text-gray-700">Image Properties</h3>
        </div>
        <div className="flex-1 p-4 space-y-4">
          <div className="bg-gray-50 rounded-md p-3 text-xs text-gray-500 space-y-1">
            <p>
              <span className="font-medium">Size:</span>{" "}
              {Math.round(selectedElement.properties.width || 0)} ×{" "}
              {Math.round(selectedElement.properties.height || 0)} pts
            </p>
            <p><span className="font-medium">Page:</span> {selectedElement.page_number}</p>
          </div>

          <div>
            <Label className="mb-1 block">Replace Image</Label>
            <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-blue-400 hover:bg-blue-50/50 transition-all">
              <ImageIcon className="h-6 w-6 text-gray-400 mb-1" />
              <span className="text-xs text-gray-500">Click to upload replacement</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file || !doc) return;
                  const reader = new FileReader();
                  reader.onload = async () => {
                    const base64 = reader.result as string;
                    try {
                      const op = await api.edits.save(
                        documentId,
                        "image_replace",
                        { bbox: selectedElement.bbox, image_base64: base64 },
                        currentPage,
                        selectedElement.id
                      );
                      addEditOperation(op);
                      toast.success("Image replacement queued");
                      selectElement(null);
                    } catch {
                      toast.error("Failed to queue image replacement");
                    }
                  };
                  reader.readAsDataURL(file);
                }}
              />
            </label>
          </div>

          <Button size="sm" variant="destructive" onClick={handleDeleteElement} className="gap-1 w-full">
            <Trash2 className="h-3.5 w-3.5" />
            Delete Image
          </Button>
        </div>
      </aside>
    );
  }

  if (selectedElement?.element_type === "link") {
    return (
      <aside className="w-64 bg-white border-l border-gray-200 flex flex-col">
        <div className="p-4 border-b border-gray-200 flex items-center gap-2">
          <Link2 className="h-4 w-4 text-green-600" />
          <h3 className="text-sm font-semibold text-gray-700">Link Properties</h3>
        </div>
        <div className="flex-1 p-4 space-y-3">
          <div className="bg-gray-50 rounded-md p-3 text-xs text-gray-500 break-all">
            <p className="font-medium mb-1">Current URL:</p>
            <p>{selectedElement.content || "No URL"}</p>
          </div>
          <div>
            <Label className="mb-1 block">New URL</Label>
            <Input placeholder="https://example.com" defaultValue={selectedElement.content || ""} id="link-url" />
          </div>
          <Button
            size="sm"
            className="w-full"
            onClick={async () => {
              const inp = document.getElementById("link-url") as HTMLInputElement;
              const newUrl = inp?.value;
              if (!newUrl) return;
              try {
                await api.elements.update(documentId, selectedElement.id, { content: newUrl });
                toast.success("Link updated");
                selectElement(null);
              } catch {
                toast.error("Failed to update link");
              }
            }}
          >
            Update Link
          </Button>
        </div>
      </aside>
    );
  }

  return (
    <aside className="w-64 bg-white border-l border-gray-200 flex flex-col">
      <div className="p-4 border-b border-gray-200">
        <h3 className="text-sm font-semibold text-gray-700">Properties</h3>
      </div>
      <div className="flex-1 flex items-center justify-center p-6 text-center">
        <p className="text-xs text-gray-400">Select a tool and click an element to edit</p>
      </div>
    </aside>
  );
}
