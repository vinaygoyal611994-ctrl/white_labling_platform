"use client";

import React, { useEffect, useState } from "react";
import { X, Link2, ExternalLink, Trash2, Edit2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/services/api";
import type { DocumentElement } from "@/types/document";
import toast from "react-hot-toast";

interface HyperlinkPanelProps {
  documentId: number;
  onClose: () => void;
}

export function HyperlinkPanel({ documentId, onClose }: HyperlinkPanelProps) {
  const [links, setLinks] = useState<DocumentElement[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editUrl, setEditUrl] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.elements
      .links(documentId)
      .then(setLinks)
      .catch(() => toast.error("Failed to load links"))
      .finally(() => setLoading(false));
  }, [documentId]);

  const handleUpdate = async (link: DocumentElement) => {
    try {
      await api.elements.update(documentId, link.id, { content: editUrl });
      setLinks((prev) =>
        prev.map((l) => (l.id === link.id ? { ...l, content: editUrl } : l))
      );
      toast.success("Link updated");
      setEditingId(null);
    } catch {
      toast.error("Failed to update link");
    }
  };

  return (
    <div className="w-72 bg-white border-l border-gray-200 flex flex-col overflow-hidden">
      <div className="flex items-center justify-between p-3 border-b border-gray-200">
        <div className="flex items-center gap-2">
          <Link2 className="h-4 w-4 text-green-600" />
          <h3 className="text-sm font-semibold text-gray-800">Hyperlinks</h3>
          <span className="text-xs text-gray-400">({links.length})</span>
        </div>
        <Button size="icon-sm" variant="ghost" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="p-4 text-xs text-gray-400 text-center">Loading links…</div>
        ) : links.length === 0 ? (
          <div className="p-6 text-center">
            <Link2 className="h-8 w-8 text-gray-200 mx-auto mb-2" />
            <p className="text-xs text-gray-400">No hyperlinks found in this document</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {links.map((link) => (
              <div key={link.id} className="p-3 hover:bg-gray-50">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-gray-500 mb-0.5">Page {link.page_number}</p>
                    {editingId === link.id ? (
                      <div className="flex items-center gap-1">
                        <Input
                          value={editUrl}
                          onChange={(e) => setEditUrl(e.target.value)}
                          className="h-7 text-xs"
                          autoFocus
                        />
                        <Button
                          size="icon-sm"
                          onClick={() => handleUpdate(link)}
                          className="h-7 w-7"
                        >
                          <Check className="h-3 w-3" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => setEditingId(null)}
                          className="h-7 w-7"
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ) : (
                      <p
                        className="text-xs text-blue-600 truncate"
                        title={link.content || undefined}
                      >
                        {link.content || "No URL"}
                      </p>
                    )}
                  </div>
                  {editingId !== link.id && (
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {link.content && (
                        <a
                          href={link.content}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-gray-400 hover:text-blue-600 transition-colors"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                      <button
                        onClick={() => {
                          setEditingId(link.id);
                          setEditUrl(link.content || "");
                        }}
                        className="text-gray-400 hover:text-blue-600 transition-colors"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
