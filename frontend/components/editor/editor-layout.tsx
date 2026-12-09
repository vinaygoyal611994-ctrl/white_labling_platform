"use client";

import React, { useEffect, useRef } from "react";
import { Loader2, AlertCircle, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { LeftSidebar } from "./left-sidebar";
import { Toolbar } from "./toolbar";
import { PdfViewer } from "./pdf-viewer";
import { RightSidebar } from "./right-sidebar";
import { BrandingPanel } from "./branding-panel";
import { PageThumbnails } from "./page-thumbnails";
import { HyperlinkPanel } from "./hyperlink-panel";
import { TextEditDialog } from "./text-edit-dialog";
import { AddTextDialog } from "./add-text-dialog";
import { useEditorStore } from "@/store/editor-store";
import { api } from "@/services/api";
import toast from "react-hot-toast";

interface EditorLayoutProps {
  documentId: number;
}

export function EditorLayout({ documentId }: EditorLayoutProps) {
  const {
    document,
    setDocument,
    setPages,
    totalPages,
    showBrandingPanel,
    showPageManager,
    showHyperlinkPanel,
    toggleBrandingPanel,
    togglePageManager,
    toggleHyperlinkPanel,
    reset,
  } = useEditorStore();

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    reset();

    const loadDocument = async () => {
      try {
        const doc = await api.documents.get(documentId);
        setDocument(doc);

        if (doc.status === "ready") {
          const pages = await api.pages.list(documentId);
          setPages(pages);
        } else if (doc.status === "analyzing" || doc.status === "uploaded") {
          // Poll until ready
          pollRef.current = setInterval(async () => {
            try {
              const updated = await api.documents.get(documentId);
              setDocument(updated);
              if (updated.status === "ready") {
                clearInterval(pollRef.current!);
                const pages = await api.pages.list(documentId);
                setPages(pages);
                toast.success("Document ready to edit!");
              } else if (updated.status === "error") {
                clearInterval(pollRef.current!);
                toast.error("Document analysis failed");
              }
            } catch {
              clearInterval(pollRef.current!);
            }
          }, 2000);
        }
      } catch {
        toast.error("Failed to load document");
      }
    };

    loadDocument();

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [documentId, reset, setDocument, setPages]);

  if (!document) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <Loader2 className="h-10 w-10 animate-spin text-blue-600 mx-auto mb-3" />
          <p className="text-gray-600 font-medium">Loading document…</p>
        </div>
      </div>
    );
  }

  if (document.status === "error") {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <AlertCircle className="h-10 w-10 text-red-500 mx-auto mb-3" />
          <p className="text-gray-800 font-semibold">Document Processing Failed</p>
          <p className="text-sm text-gray-500 mt-1">
            {(document.doc_metadata?.error as string) || "Unknown error"}
          </p>
          <Link href="/" className="mt-4 inline-block">
            <Button variant="outline" size="sm">← Back to Dashboard</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (document.status === "analyzing" || document.status === "uploaded") {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <Loader2 className="h-10 w-10 animate-spin text-blue-600 mx-auto mb-3" />
          <p className="text-gray-800 font-semibold">Analyzing Document…</p>
          <p className="text-sm text-gray-500 mt-1">
            Extracting text, images, and structure. This may take a moment.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-gray-100 overflow-hidden">
      {/* Header bar */}
      <div className="flex items-center gap-3 px-4 py-2 bg-gray-900 text-white border-b border-gray-800 flex-shrink-0">
        <Link href="/">
          <Button size="icon-sm" variant="ghost" className="text-gray-400 hover:text-white">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <span className="text-sm font-medium truncate max-w-xs" title={document.original_filename}>
          {document.original_filename}
        </span>
        <span className="text-xs text-gray-500 ml-auto">
          {totalPages} page{totalPages !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Toolbar */}
      <Toolbar documentId={documentId} />

      {/* Floating dialogs — render on top of everything */}
      <TextEditDialog documentId={documentId} />
      <AddTextDialog documentId={documentId} />

      {/* Main area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left tool sidebar */}
        <LeftSidebar />

        {/* Center: Scrollable PDF canvas */}
        <main className="flex-1 overflow-auto bg-gray-700 relative">
          <PdfViewer documentId={documentId} />
        </main>

        {/* Right: Contextual panels (only one shown at a time) */}
        {showBrandingPanel && (
          <BrandingPanel onClose={() => toggleBrandingPanel(false)} />
        )}
        {showPageManager && (
          <PageThumbnails
            documentId={documentId}
            onClose={() => togglePageManager(false)}
          />
        )}
        {showHyperlinkPanel && (
          <HyperlinkPanel
            documentId={documentId}
            onClose={() => toggleHyperlinkPanel(false)}
          />
        )}
        {!showBrandingPanel && !showPageManager && !showHyperlinkPanel && (
          <RightSidebar documentId={documentId} />
        )}
      </div>
    </div>
  );
}
