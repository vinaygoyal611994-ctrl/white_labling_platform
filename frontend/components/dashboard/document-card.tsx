"use client";

import React from "react";
import { FileText, Trash2, Edit2, Clock, HardDrive, Loader2, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatFileSize, formatDate } from "@/lib/utils";
import type { Document } from "@/types/document";
import Link from "next/link";

interface DocumentCardProps {
  document: Document;
  onDelete: (id: number) => void;
}

const statusConfig = {
  uploaded: { label: "Uploaded", variant: "secondary" as const, icon: Clock },
  analyzing: { label: "Analyzing", variant: "warning" as const, icon: Loader2 },
  ready: { label: "Ready", variant: "success" as const, icon: null },
  error: { label: "Error", variant: "destructive" as const, icon: AlertCircle },
};

export function DocumentCard({ document, onDelete }: DocumentCardProps) {
  const cfg = statusConfig[document.status] || statusConfig.uploaded;
  const isReady = document.status === "ready";
  const isAnalyzing = document.status === "analyzing";

  return (
    <Card className="group hover:shadow-md transition-shadow">
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className="p-2 bg-red-50 rounded-lg flex-shrink-0">
            <FileText className="h-6 w-6 text-red-500" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-medium text-gray-900 truncate text-sm" title={document.original_filename}>
              {document.original_filename}
            </p>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-xs text-gray-400 flex items-center gap-1">
                <HardDrive className="h-3 w-3" />
                {formatFileSize(document.file_size)}
              </span>
              {document.page_count > 0 && (
                <span className="text-xs text-gray-400">{document.page_count} pages</span>
              )}
            </div>
            <div className="flex items-center gap-1 mt-1">
              <Badge variant={cfg.variant} className="text-xs">
                {isAnalyzing && <Loader2 className="h-3 w-3 animate-spin mr-1" />}
                {cfg.label}
              </Badge>
            </div>
            <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {formatDate(document.created_at)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 mt-4">
          {isReady ? (
            <Link href={`/editor/${document.id}`} className="flex-1">
              <Button size="sm" className="w-full gap-1">
                <Edit2 className="h-3.5 w-3.5" />
                Open Editor
              </Button>
            </Link>
          ) : isAnalyzing ? (
            <Button size="sm" disabled className="flex-1">
              <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
              Processing…
            </Button>
          ) : (
            <Link href={`/editor/${document.id}`} className="flex-1">
              <Button size="sm" variant="outline" className="w-full gap-1">
                <Edit2 className="h-3.5 w-3.5" />
                Open
              </Button>
            </Link>
          )}
          <Button
            size="icon-sm"
            variant="ghost"
            className="text-gray-400 hover:text-red-500"
            onClick={() => onDelete(document.id)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
