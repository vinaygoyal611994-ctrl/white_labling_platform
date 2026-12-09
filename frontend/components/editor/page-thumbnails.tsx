"use client";

import React from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEditorStore } from "@/store/editor-store";
import { api } from "@/services/api";
import { cn } from "@/lib/utils";

interface PageThumbnailsProps {
  documentId: number;
  onClose: () => void;
}

export function PageThumbnails({ documentId, onClose }: PageThumbnailsProps) {
  const { pages, currentPage, setCurrentPage, totalPages } = useEditorStore();

  const pageList = pages.length > 0
    ? pages
    : Array.from({ length: totalPages }, (_, i) => ({
        page_number: i + 1,
        id: i,
        document_id: documentId,
        width: 595,
        height: 842,
        thumbnail_path: null,
        rotation: 0,
      }));

  return (
    <div className="w-56 bg-white border-l border-gray-200 flex flex-col overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 border-b border-gray-200">
        <h3 className="text-xs font-semibold text-gray-700">Pages ({totalPages})</h3>
        <Button size="icon-sm" variant="ghost" onClick={onClose}>
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto py-2 px-2 space-y-2">
        {pageList.map((page) => (
          <button
            key={page.page_number}
            onClick={() => setCurrentPage(page.page_number)}
            className={cn(
              "w-full flex flex-col items-center gap-1 p-1 rounded-lg border-2 transition-all",
              currentPage === page.page_number
                ? "border-blue-500 bg-blue-50"
                : "border-transparent hover:border-gray-200 hover:bg-gray-50"
            )}
          >
            <div className="w-full bg-gray-100 rounded overflow-hidden aspect-[3/4]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={api.pages.thumbnailUrl(documentId, page.page_number)}
                alt={`Page ${page.page_number}`}
                className="w-full h-full object-contain"
                loading="lazy"
              />
            </div>
            <span
              className={cn(
                "text-xs font-medium",
                currentPage === page.page_number ? "text-blue-600" : "text-gray-500"
              )}
            >
              {page.page_number}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
