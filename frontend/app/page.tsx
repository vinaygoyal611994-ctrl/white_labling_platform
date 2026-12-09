"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  FileText,
  Plus,
  Search,
  BarChart3,
  CheckCircle2,
  Clock,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { UploadZone } from "@/components/dashboard/upload-zone";
import { DocumentCard } from "@/components/dashboard/document-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/services/api";
import type { Document } from "@/types/document";
import toast from "react-hot-toast";
import { Toaster } from "react-hot-toast";

function StatCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 flex items-center gap-3">
      <div className={`p-2.5 rounded-lg ${color}`}>
        <Icon className="h-5 w-5 text-white" />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        <p className="text-xs text-gray-500">{label}</p>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showUpload, setShowUpload] = useState(false);

  const fetchDocuments = useCallback(async () => {
    try {
      const docs = await api.documents.list();
      setDocuments(docs);
    } catch {
      toast.error("Failed to load documents");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDocuments();
    // Auto-refresh for analyzing documents
    const interval = setInterval(() => {
      setDocuments((prev) => {
        const hasAnalyzing = prev.some(
          (d) => d.status === "analyzing" || d.status === "uploaded"
        );
        if (hasAnalyzing) fetchDocuments();
        return prev;
      });
    }, 3000);
    return () => clearInterval(interval);
  }, [fetchDocuments]);

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this document? This cannot be undone.")) return;
    try {
      await api.documents.delete(id);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      toast.success("Document deleted");
    } catch {
      toast.error("Delete failed");
    }
  };

  const filtered = documents.filter((d) =>
    d.original_filename.toLowerCase().includes(search.toLowerCase())
  );

  const stats = {
    total: documents.length,
    ready: documents.filter((d) => d.status === "ready").length,
    processing: documents.filter((d) => d.status === "analyzing" || d.status === "uploaded").length,
    error: documents.filter((d) => d.status === "error").length,
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Toaster position="top-right" />

      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600 rounded-lg">
              <FileText className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-900">PDF Editor</h1>
              <p className="text-xs text-gray-500">White-Label PDF Platform</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button size="sm" variant="ghost" onClick={fetchDocuments}>
              <RefreshCw className="h-4 w-4" />
            </Button>
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => setShowUpload(!showUpload)}
            >
              <Plus className="h-4 w-4" />
              Upload PDF
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {/* Upload zone */}
        {showUpload && (
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-base font-semibold text-gray-800 mb-4">Upload New PDF</h2>
            <UploadZone onUploaded={() => { setShowUpload(false); fetchDocuments(); }} />
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard icon={FileText} label="Total Documents" value={stats.total} color="bg-blue-500" />
          <StatCard icon={CheckCircle2} label="Ready to Edit" value={stats.ready} color="bg-green-500" />
          <StatCard icon={Clock} label="Processing" value={stats.processing} color="bg-yellow-500" />
          <StatCard icon={AlertCircle} label="Errors" value={stats.error} color="bg-red-500" />
        </div>

        {/* Document list */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-gray-800">Your Documents</h2>
            <div className="relative w-56">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search documents…"
                className="pl-8 h-8 text-sm"
              />
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-44 bg-gray-200 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-xl border border-gray-200">
              <FileText className="h-12 w-12 text-gray-200 mx-auto mb-3" />
              {documents.length === 0 ? (
                <>
                  <p className="text-gray-600 font-medium">No documents yet</p>
                  <p className="text-sm text-gray-400 mt-1">Upload a PDF to get started</p>
                  <Button
                    className="mt-4 gap-1.5"
                    onClick={() => setShowUpload(true)}
                  >
                    <Plus className="h-4 w-4" />
                    Upload Your First PDF
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-gray-600 font-medium">No results for "{search}"</p>
                  <Button variant="ghost" size="sm" className="mt-2" onClick={() => setSearch("")}>
                    Clear search
                  </Button>
                </>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filtered.map((doc) => (
                <DocumentCard key={doc.id} document={doc} onDelete={handleDelete} />
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
