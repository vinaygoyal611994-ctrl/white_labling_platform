"use client";

import React, { useEffect, useState } from "react";
import {
  Type, Check, X, Trash2,
  Bold, Italic, Underline,
  AlignLeft, AlignCenter, AlignRight,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { useEditorStore } from "@/store/editor-store";
import { api } from "@/services/api";
import toast from "react-hot-toast";

interface TextEditDialogProps {
  documentId: number;
}

const FONT_OPTIONS = [
  { label: "Helvetica", value: "helv" },
  { label: "Helvetica Bold", value: "hebo" },
  { label: "Times Roman", value: "tiro" },
  { label: "Courier", value: "cour" },
];

export function TextEditDialog({ documentId }: TextEditDialogProps) {
  const {
    pendingTextEdit,
    setPendingTextEdit,
    addEditOperation,
    removeEditOperation,
    editOperations,
    selectElement,
    currentPage,
    updateElement,
    markElementDeleted,
    bumpPreview,
  } = useEditorStore();

  const [text, setText] = useState("");
  const [fontSize, setFontSize] = useState(12);
  const [color, setColor] = useState("#000000");
  const [bold, setBold] = useState(false);
  const [italic, setItalic] = useState(false);
  const [align, setAlign] = useState<"left" | "center" | "right">("left");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (pendingTextEdit) {
      setText(pendingTextEdit.newText);
      setFontSize(pendingTextEdit.fontSize);
      setColor(pendingTextEdit.color);
      setBold(pendingTextEdit.bold ?? false);
      setItalic(pendingTextEdit.italic ?? false);
      setAlign(pendingTextEdit.align ?? "left");
    }
  }, [pendingTextEdit]);

  if (!pendingTextEdit) return null;

  const lastEdit = [...editOperations]
    .reverse()
    .find((op) => op.operation === "text_edit" && op.element_id === pendingTextEdit.element.id);

  const handleApply = async () => {
    setSaving(true);
    try {
      const op = await api.edits.save(
        documentId,
        "text_edit",
        {
          bbox: pendingTextEdit.element.bbox,
          new_text: text,
          font_size: fontSize,
          color,
          bold,
          italic,
          align,
        },
        currentPage,
        pendingTextEdit.element.id
      );
      addEditOperation(op);
      await api.elements.update(documentId, pendingTextEdit.element.id, {
        content: text,
        properties: {
          ...pendingTextEdit.element.properties,
          size: fontSize,
          color,
          bold,
          italic,
        },
      });
      updateElement(pendingTextEdit.element.id, {
        content: text,
        properties: { ...pendingTextEdit.element.properties, size: fontSize, color, bold, italic },
      });
      bumpPreview();
      toast.success("Text updated");
      setPendingTextEdit(null);
      selectElement(null);
    } catch {
      toast.error("Failed to save edit");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    try {
      const op = await api.edits.save(
        documentId,
        "delete_element",
        { bbox: pendingTextEdit.element.bbox },
        currentPage,
        pendingTextEdit.element.id
      );
      addEditOperation(op);
      markElementDeleted(pendingTextEdit.element.id);
      bumpPreview();
      toast.success("Element deleted");
      setPendingTextEdit(null);
      selectElement(null);
    } catch {
      toast.error("Failed to queue deletion");
    } finally {
      setSaving(false);
    }
  };

  const handleRevert = async () => {
    if (!lastEdit) return;
    setSaving(true);
    try {
      await api.edits.delete(documentId, lastEdit.id);
      removeEditOperation(lastEdit.id);
      bumpPreview();
      toast.success("Reverted to original");
      setPendingTextEdit(null);
      selectElement(null);
    } catch {
      toast.error("Failed to revert");
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setPendingTextEdit(null);
    selectElement(null);
  };

  const btnActive = "bg-gray-900 text-white";
  const btnInactive = "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 pointer-events-auto" onClick={handleCancel} />

      {/* Dialog */}
      <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-md mx-4 pointer-events-auto border border-gray-200">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-blue-100 rounded-lg">
              <Type className="h-4 w-4 text-blue-600" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-900">Edit Text</h3>
              <p className="text-xs text-gray-400">
                {pendingTextEdit.element.properties.font} · Page {currentPage}
              </p>
            </div>
          </div>
          <button onClick={handleCancel} className="text-gray-400 hover:text-gray-600">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-4">
          {/* Text content */}
          <div>
            <Label className="text-xs font-medium text-gray-600 mb-1.5 block">Text Content</Label>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={3}
              autoFocus
              className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none bg-gray-50"
            />
          </div>

          {/* Style + Alignment row */}
          <div className="flex items-center justify-between gap-4">
            {/* Bold / Italic */}
            <div>
              <p className="text-xs font-medium text-gray-500 mb-1.5">Style</p>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setBold((v) => !v)}
                  className={`w-8 h-8 rounded flex items-center justify-center text-sm font-bold transition-colors ${bold ? btnActive : btnInactive}`}
                  title="Bold"
                >
                  <Bold className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setItalic((v) => !v)}
                  className={`w-8 h-8 rounded flex items-center justify-center transition-colors ${italic ? btnActive : btnInactive}`}
                  title="Italic"
                >
                  <Italic className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Alignment */}
            <div>
              <p className="text-xs font-medium text-gray-500 mb-1.5">Alignment</p>
              <div className="flex gap-1">
                {(["left", "center", "right"] as const).map((a) => {
                  const Icon = a === "left" ? AlignLeft : a === "center" ? AlignCenter : AlignRight;
                  return (
                    <button
                      key={a}
                      type="button"
                      onClick={() => setAlign(a)}
                      className={`w-8 h-8 rounded flex items-center justify-center transition-colors ${align === a ? btnActive : btnInactive}`}
                      title={a.charAt(0).toUpperCase() + a.slice(1)}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Font size compact */}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-gray-500 mb-1.5">
                Size: <span className="text-blue-600 font-semibold">{Math.round(fontSize)}pt</span>
              </p>
              <Slider
                value={[fontSize]}
                onValueChange={([v]) => setFontSize(v)}
                min={6}
                max={72}
                step={0.5}
              />
            </div>
          </div>

          {/* Color */}
          <div>
            <Label className="text-xs font-medium text-gray-600 mb-1.5 block">Text Color</Label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-9 w-10 rounded-lg cursor-pointer border border-gray-200 flex-shrink-0"
              />
              <Input
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="flex-1 font-mono text-xs h-9"
                placeholder="#000000"
              />
              {/* Live preview */}
              <div
                className="flex-shrink-0 px-3 py-1 rounded border border-gray-200 text-sm"
                style={{
                  color,
                  fontWeight: bold ? "bold" : "normal",
                  fontStyle: italic ? "italic" : "normal",
                  textAlign: align,
                  minWidth: 80,
                }}
              >
                {text.slice(0, 10) || "Preview"}
              </div>
            </div>
          </div>

          {/* Original text preview */}
          <div className="bg-gray-50 rounded-lg px-3 py-2 border border-gray-100">
            <p className="text-xs text-gray-400 mb-0.5">Original text:</p>
            <p className="text-xs text-gray-600 italic truncate">"{pendingTextEdit.element.content}"</p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-gray-50 rounded-b-xl flex items-center gap-2 border-t border-gray-100">
          <Button onClick={handleApply} disabled={saving} className="flex-1 gap-1.5 h-9">
            <Check className="h-3.5 w-3.5" />
            Apply Edit
          </Button>
          <Button variant="outline" onClick={handleCancel} disabled={saving} className="h-9 px-4">
            Cancel
          </Button>
          {lastEdit && (
            <Button
              variant="outline"
              onClick={handleRevert}
              disabled={saving}
              className="h-9 px-3 border-orange-300 text-orange-600 hover:bg-orange-50"
              title="Revert to original text"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={saving}
            className="h-9 w-9 p-0"
            title="Delete this element"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
