"use client";

import React, { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, FileText, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { api } from "@/services/api";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";

export function UploadZone({ onUploaded }: { onUploaded?: () => void }) {
  const [uploading, setUploading] = useState(false);
  const router = useRouter();

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      const file = acceptedFiles[0];
      if (!file) return;

      setUploading(true);
      const toastId = toast.loading(`Uploading ${file.name}…`);
      try {
        const doc = await api.documents.upload(file);
        toast.success("PDF uploaded! Analyzing content…", { id: toastId });
        onUploaded?.();
        router.push(`/editor/${doc.id}`);
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : "Upload failed";
        toast.error(msg, { id: toastId });
      } finally {
        setUploading(false);
      }
    },
    [router, onUploaded]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "application/pdf": [".pdf"] },
    maxFiles: 1,
    disabled: uploading,
  });

  return (
    <div
      {...getRootProps()}
      className={cn(
        "relative flex flex-col items-center justify-center w-full h-52 border-2 border-dashed rounded-xl cursor-pointer transition-all",
        isDragActive
          ? "border-blue-500 bg-blue-50"
          : "border-gray-300 bg-gray-50 hover:border-blue-400 hover:bg-blue-50/50",
        uploading && "opacity-60 cursor-wait"
      )}
    >
      <input {...getInputProps()} />
      {uploading ? (
        <>
          <Loader2 className="h-10 w-10 text-blue-500 animate-spin mb-3" />
          <p className="text-sm font-medium text-gray-700">Uploading & analyzing…</p>
        </>
      ) : (
        <>
          <div className="p-3 bg-blue-100 rounded-full mb-3">
            {isDragActive ? (
              <FileText className="h-8 w-8 text-blue-600" />
            ) : (
              <Upload className="h-8 w-8 text-blue-600" />
            )}
          </div>
          <p className="text-sm font-semibold text-gray-700">
            {isDragActive ? "Drop your PDF here" : "Drag & drop a PDF, or click to browse"}
          </p>
          <p className="text-xs text-gray-400 mt-1">PDF files only · Max 50 MB</p>
        </>
      )}
    </div>
  );
}
