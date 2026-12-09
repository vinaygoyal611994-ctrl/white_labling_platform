"use client";

import React, { useState, useEffect } from "react";
import { Type, Check, X, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { useEditorStore } from "@/store/editor-store";
import { api } from "@/services/api";
import toast from "react-hot-toast";
import type { PlacedText } from "@/store/editor-store";

interface AddTextDialogProps {
  documentId: number;
}

export function AddTextDialog({ documentId }: AddTextDialogProps) {
  const {
    pendingDrawText,
    setPendingDrawText,
    editingPlacedText,
    setEditingPlacedText,
    addPlacedText,
    updatePlacedText,
    removePlacedText,
    addEditOperation,
    removeEditOperation,
    bumpPreview,
    currentPage,
  } = useEditorStore();

  const [text, setText] = useState("Your text here");
  const [fontSize, setFontSize] = useState(14);
  const [color, setColor] = useState("#000000");
  const [bgColor, setBgColor] = useState("#ffffff");
  const [coverBg, setCoverBg] = useState(false);
  const [clearOriginal, setClearOriginal] = useState(false);
  const [align, setAlign] = useState<"left" | "center" | "right">("left");
  const [saving, setSaving] = useState(false);

  const isEditMode = !!editingPlacedText;
  const isOpen = !!pendingDrawText || !!editingPlacedText;

  // Sync form when switching modes
  useEffect(() => {
    if (editingPlacedText) {
      setText(editingPlacedText.text);
      setFontSize(editingPlacedText.fontSize);
      setColor(editingPlacedText.color);
      const hasBg = editingPlacedText.bgColor && editingPlacedText.bgColor !== "transparent";
      setCoverBg(!!hasBg);
      setBgColor(hasBg ? editingPlacedText.bgColor : "#ffffff");
      setAlign(editingPlacedText.align);
      setClearOriginal(editingPlacedText.clearOriginal ?? false);
    }
  }, [editingPlacedText]);

  useEffect(() => {
    if (pendingDrawText) {
      setText("Your text here");
      setFontSize(14);
      setColor("#000000");
      setBgColor("#ffffff");
      setCoverBg(false);
      setClearOriginal(false);
      setAlign("left");
    }
  }, [pendingDrawText]);

  if (!isOpen) return null;

  const handleClose = () => {
    setPendingDrawText(null);
    setEditingPlacedText(null);
  };

  // ── PLACE NEW ──
  const handlePlace = async () => {
    if (!pendingDrawText || !text.trim()) return;
    setSaving(true);
    try {
      const op = await api.edits.save(documentId, "add_text", {
        bbox: pendingDrawText.bbox,
        text: text.trim(),
        font_size: fontSize,
        color,
        bg_color: coverBg ? bgColor : null,
        align,
        clear_original: clearOriginal,
      }, currentPage);
      addEditOperation(op);

      const placed: PlacedText = {
        id: `placed-${Date.now()}`,
        operationId: op.id,
        pageNum: currentPage,
        bbox: pendingDrawText.bbox as [number, number, number, number],
        text: text.trim(),
        fontSize,
        color,
        bgColor: coverBg ? bgColor : "transparent",
        align,
        clearOriginal,
      };
      addPlacedText(placed);
      bumpPreview();
      toast.success("Text placed");
      setPendingDrawText(null);
    } catch {
      toast.error("Failed to place text");
    } finally {
      setSaving(false);
    }
  };

  // ── UPDATE EXISTING ──
  const handleUpdate = async () => {
    if (!editingPlacedText || !text.trim()) return;
    setSaving(true);
    try {
      // Remove old operation from backend + store
      await api.edits.delete(documentId, editingPlacedText.operationId);
      removeEditOperation(editingPlacedText.operationId);

      // Save updated operation
      const op = await api.edits.save(documentId, "add_text", {
        bbox: editingPlacedText.bbox,
        text: text.trim(),
        font_size: fontSize,
        color,
        bg_color: coverBg ? bgColor : null,
        align,
        clear_original: clearOriginal,
      }, editingPlacedText.pageNum);
      addEditOperation(op);

      updatePlacedText({
        ...editingPlacedText,
        operationId: op.id,
        text: text.trim(),
        fontSize,
        color,
        bgColor: coverBg ? bgColor : "transparent",
        align,
        clearOriginal,
      });
      bumpPreview();
      toast.success("Text updated");
      setEditingPlacedText(null);
    } catch {
      toast.error("Failed to update text");
    } finally {
      setSaving(false);
    }
  };

  // ── DELETE (from edit mode) ──
  const handleDelete = async () => {
    if (!editingPlacedText) return;
    setSaving(true);
    try {
      await api.edits.delete(documentId, editingPlacedText.operationId);
      removeEditOperation(editingPlacedText.operationId);
      removePlacedText(editingPlacedText.id);
      bumpPreview();
      toast.success("Text removed");
      setEditingPlacedText(null);
    } catch {
      toast.error("Failed to remove text");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
      <div className="absolute inset-0 bg-black/40 pointer-events-auto" onClick={handleClose} />
      <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-md mx-4 pointer-events-auto border border-gray-200">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <div className={`p-1.5 rounded-lg ${isEditMode ? "bg-blue-100" : "bg-orange-100"}`}>
              {isEditMode
                ? <Pencil className="h-4 w-4 text-blue-600" />
                : <Type className="h-4 w-4 text-orange-600" />}
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-900">
                {isEditMode ? "Edit Placed Text" : "Place New Text"}
              </h3>
              <p className="text-xs text-gray-400">
                Page {isEditMode ? editingPlacedText!.pageNum : currentPage}
              </p>
            </div>
          </div>
          <button onClick={handleClose} className="text-gray-400 hover:text-gray-600">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-4">
          <div>
            <Label className="text-xs font-medium text-gray-600 mb-1.5 block">Text Content</Label>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={3}
              autoFocus
              className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none bg-gray-50"
            />
          </div>

          {/* Alignment */}
          <div>
            <Label className="text-xs font-medium text-gray-600 mb-1.5 block">Alignment</Label>
            <div className="flex gap-1">
              {(["left", "center", "right"] as const).map((a) => (
                <button key={a} type="button" onClick={() => setAlign(a)}
                  className={["flex-1 py-1.5 text-xs rounded-lg border capitalize transition-all",
                    align === a ? "bg-blue-600 text-white border-blue-600 font-semibold"
                      : "bg-white text-gray-600 border-gray-300 hover:border-blue-400"].join(" ")}>
                  {a}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-xs font-medium text-gray-600 mb-1.5 block">
                Font Size: <span className="text-blue-600 font-semibold">{Math.round(fontSize)}pt</span>
              </Label>
              <Slider value={[fontSize]} onValueChange={([v]) => setFontSize(v)} min={6} max={72} step={1} />
            </div>
            <div>
              <Label className="text-xs font-medium text-gray-600 mb-1.5 block">Text Color</Label>
              <div className="flex items-center gap-2">
                <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 w-10 rounded-lg cursor-pointer border border-gray-200" />
                <Input value={color} onChange={(e) => setColor(e.target.value)} className="flex-1 font-mono text-xs h-9" />
              </div>
            </div>
          </div>

          {/* Remove original text layer */}
          <div className="border border-orange-200 bg-orange-50 rounded-lg p-3">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" checked={clearOriginal} onChange={(e) => setClearOriginal(e.target.checked)} className="rounded accent-orange-500" />
              <div>
                <span className="text-xs font-medium text-orange-800">Remove original PDF text in this area</span>
                <p className="text-[10px] text-orange-600 mt-0.5">Redacts existing text layer before placing new text. Works when original is a PDF text element (not a rasterized image).</p>
              </div>
            </label>
          </div>

          {/* Background cover — OFF by default */}
          <div className="border border-gray-200 rounded-lg p-3 space-y-2">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" checked={coverBg} onChange={(e) => setCoverBg(e.target.checked)} className="rounded" />
              <span className="text-xs font-medium text-gray-700">Cover original with solid background color</span>
            </label>
            {coverBg && (
              <div className="flex items-center gap-2 pl-6">
                <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="h-8 w-10 rounded cursor-pointer border border-gray-200" />
                <Input value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="flex-1 font-mono text-xs h-8" />
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-gray-50 rounded-b-xl flex items-center gap-2 border-t border-gray-100">
          {isEditMode ? (
            <>
              <Button onClick={handleUpdate} disabled={saving} className="flex-1 gap-1.5 h-9">
                <Check className="h-3.5 w-3.5" /> Update Text
              </Button>
              <Button variant="outline" onClick={handleClose} disabled={saving} className="h-9 px-4">
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleDelete} disabled={saving} className="h-9 px-3 text-xs">
                Delete
              </Button>
            </>
          ) : (
            <>
              <Button onClick={handlePlace} disabled={saving}
                className="flex-1 gap-1.5 h-9 bg-orange-500 hover:bg-orange-600 text-white">
                <Check className="h-3.5 w-3.5" /> Place Text
              </Button>
              <Button variant="outline" onClick={handleClose} disabled={saving} className="h-9 px-4">
                Cancel
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
