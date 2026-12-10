"use client";

import { use } from "react";
import { EditorLayout } from "@/components/editor/editor-layout";
import { Toaster } from "react-hot-toast";

interface EditorPageProps {
  params: Promise<{ id: string }>;
}

export default function EditorPage({ params }: EditorPageProps) {
  const { id } = use(params);
  const documentId = parseInt(id, 10);

  if (isNaN(documentId)) {
    return (
      <div className="h-screen flex items-center justify-center">
        <p className="text-red-500">Invalid document ID</p>
      </div>
    );
  }

  return (
    <>
      <Toaster position="top-right" />
      <EditorLayout documentId={documentId} />
    </>
  );
}
