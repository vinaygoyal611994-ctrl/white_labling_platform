"use client";

import React from "react";
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize,
  Save,
  Download,
  Undo2,
  RotateCcw,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEditorStore } from "@/store/editor-store";
import { api } from "@/services/api";
import toast from "react-hot-toast";
import { downloadBlob } from "@/lib/utils";

interface ToolbarProps {
  documentId: number;
}

export function Toolbar({ documentId }: ToolbarProps) {
  const {
    currentPage,
    totalPages,
    zoom,
    isDirty,
    isSaving,
    isExporting,
    editOperations,
    branding,
    setCurrentPage,
    setZoom,
    setIsSaving,
    setIsExporting,
    removeEditOperation,
    markClean,
  } = useEditorStore();

  const goToPrev = () => {
    if (currentPage > 1) setCurrentPage(currentPage - 1);
  };

  const goToNext = () => {
    if (currentPage < totalPages) setCurrentPage(currentPage + 1);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      toast.success("Changes saved to server");
      markClean();
    } catch {
      toast.error("Save failed");
    } finally {
      setIsSaving(false);
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    const toastId = toast.loading("Generating PDF…");
    try {
      const hasHeader = branding.header.enabled;
      const hasFooter = branding.footer.enabled;
      const brandingConfig =
        hasHeader || hasFooter
          ? {
              header: hasHeader ? branding.header : undefined,
              footer: hasFooter ? branding.footer : undefined,
            }
          : null;

      const result = await api.export.generate(documentId, brandingConfig ?? undefined);
      const downloadUrl = result.download_url;
      const fullUrl = downloadUrl.startsWith("http") ? downloadUrl : downloadUrl;

      // Trigger download
      const response = await fetch(fullUrl);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      downloadBlob(url, result.filename);
      URL.revokeObjectURL(url);

      toast.success("PDF exported & downloaded!", { id: toastId });
    } catch (err) {
      toast.error("Export failed", { id: toastId });
    } finally {
      setIsExporting(false);
    }
  };

  const handleUndo = async () => {
    const last = editOperations[editOperations.length - 1];
    if (!last) return;
    try {
      await api.edits.delete(documentId, last.id);
      removeEditOperation(last.id);
      toast.success("Undone");
    } catch {
      toast.error("Undo failed");
    }
  };

  return (
    <div className="flex items-center justify-between px-4 py-2 bg-white border-b border-gray-200 shadow-sm">
      {/* Left: Page Navigation */}
      <div className="flex items-center gap-1">
        <Button size="icon-sm" variant="ghost" onClick={goToPrev} disabled={currentPage <= 1}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="text-sm text-gray-700 select-none px-1">
          Page <span className="font-semibold">{currentPage}</span> of{" "}
          <span className="font-semibold">{totalPages}</span>
        </span>
        <Button size="icon-sm" variant="ghost" onClick={goToNext} disabled={currentPage >= totalPages}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Center: Zoom */}
      <div className="flex items-center gap-1">
        <Button size="icon-sm" variant="ghost" onClick={() => setZoom(zoom - 0.25)} disabled={zoom <= 0.25}>
          <ZoomOut className="h-4 w-4" />
        </Button>
        <span className="text-sm font-medium text-gray-700 w-14 text-center select-none">
          {Math.round(zoom * 100)}%
        </span>
        <Button size="icon-sm" variant="ghost" onClick={() => setZoom(zoom + 0.25)} disabled={zoom >= 4}>
          <ZoomIn className="h-4 w-4" />
        </Button>
        <Button size="icon-sm" variant="ghost" onClick={() => setZoom(1)} title="Reset zoom">
          <Maximize className="h-4 w-4" />
        </Button>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2">
        {editOperations.length > 0 && (
          <Button size="sm" variant="ghost" onClick={handleUndo} className="gap-1 text-gray-600">
            <Undo2 className="h-3.5 w-3.5" />
            Undo
          </Button>
        )}
        <Button
          size="sm"
          variant="outline"
          onClick={handleSave}
          disabled={!isDirty || isSaving}
          className="gap-1"
        >
          {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          {isDirty ? "Save*" : "Saved"}
        </Button>
        <Button
          size="sm"
          onClick={handleExport}
          disabled={isExporting}
          className="gap-1 bg-green-600 hover:bg-green-700"
        >
          {isExporting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Download className="h-3.5 w-3.5" />
          )}
          Export PDF
        </Button>
      </div>
    </div>
  );
}
