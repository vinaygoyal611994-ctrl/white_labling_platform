"use client";

import { create } from "zustand";
import type {
  Document,
  DocumentPage,
  DocumentElement,
  EditOperation,
  BrandingConfig,
  ToolType,
} from "@/types/document";

interface PendingTextEdit {
  element: DocumentElement;
  newText: string;
  fontSize: number;
  color: string;
  bold: boolean;
  italic: boolean;
  align: "left" | "center" | "right";
}

export interface PlacedText {
  id: string;
  operationId: number;
  pageNum: number;
  bbox: [number, number, number, number];
  text: string;
  fontSize: number;
  color: string;
  bgColor: string;
  align: "left" | "center" | "right";
  clearOriginal?: boolean;
}

export interface PendingDrawText {
  bbox: [number, number, number, number];
  pageNum: number;
}

interface EditorState {
  // Document
  document: Document | null;
  pages: DocumentPage[];
  currentPage: number;
  totalPages: number;

  // Elements
  elements: DocumentElement[];
  selectedElement: DocumentElement | null;

  // Editor UI
  activeTool: ToolType;
  zoom: number;
  isDirty: boolean;
  isSaving: boolean;
  isExporting: boolean;
  showBrandingPanel: boolean;
  showPageManager: boolean;
  showHyperlinkPanel: boolean;

  // Edits history
  editOperations: EditOperation[];

  // Branding
  branding: BrandingConfig;

  // Pending text edit dialog
  pendingTextEdit: PendingTextEdit | null;

  // Draw-text-box feature (for image pages)
  pendingDrawText: PendingDrawText | null;
  editingPlacedText: PlacedText | null;
  placedTexts: PlacedText[];

  // Pending template positioning (before saving to DB)
  pendingTemplate: {
    filename: string;
    dataUrl: string;
    bbox: [number, number, number, number];
    pageNum: number;
  } | null;
  lastTemplateEditId: number | null;

  // Local visual edit tracking (for instant preview)
  locallyEditedIds: number[];
  locallyDeletedIds: number[];
  previewVersion: number;

  // Actions
  setDocument: (doc: Document) => void;
  setPages: (pages: DocumentPage[]) => void;
  setCurrentPage: (page: number) => void;
  setElements: (elements: DocumentElement[]) => void;
  updateElement: (id: number, patch: Partial<DocumentElement>) => void;
  markElementDeleted: (id: number) => void;
  bumpPreview: () => void;
  setActiveTool: (tool: ToolType) => void;
  setZoom: (zoom: number) => void;
  selectElement: (element: DocumentElement | null) => void;
  markDirty: () => void;
  markClean: () => void;
  setIsSaving: (v: boolean) => void;
  setIsExporting: (v: boolean) => void;
  addEditOperation: (op: EditOperation) => void;
  removeEditOperation: (id: number) => void;
  updateBranding: (config: Partial<BrandingConfig>) => void;
  updateHeaderConfig: (config: Partial<BrandingConfig["header"]>) => void;
  updateFooterConfig: (config: Partial<BrandingConfig["footer"]>) => void;
  toggleBrandingPanel: (open?: boolean) => void;
  togglePageManager: (open?: boolean) => void;
  toggleHyperlinkPanel: (open?: boolean) => void;
  setPendingTextEdit: (edit: PendingTextEdit | null) => void;
  setPendingDrawText: (p: PendingDrawText | null) => void;
  setEditingPlacedText: (t: PlacedText | null) => void;
  addPlacedText: (t: PlacedText) => void;
  updatePlacedText: (t: PlacedText) => void;
  removePlacedText: (id: string) => void;
  setPendingTemplate: (t: { filename: string; dataUrl: string; bbox: [number, number, number, number]; pageNum: number } | null) => void;
  updatePendingTemplateBbox: (bbox: [number, number, number, number]) => void;
  setLastTemplateEditId: (id: number | null) => void;
  reset: () => void;
}

const DEFAULT_BRANDING: BrandingConfig = {
  header: {
    enabled: false,
    height: 60,
    bg_color: "#ffffff",
    text_color: "#111827",
    border_color: "#e5e7eb",
    company_name: "",
    tagline: "",
    website: "",
    font_size: 14,
    font_bold: false,
    font_italic: false,
    align: "left",
    logo_base64: "",
    bg_image_base64: "",
    bg_image_size: "cover",
    bg_image_position: "center center",
    bg_image_opacity: 1,
  },
  footer: {
    enabled: false,
    height: 40,
    bg_color: "#f9fafb",
    text_color: "#6b7280",
    border_color: "#e5e7eb",
    left_text: "",
    center_text: "",
    right_text: "",
    show_page_numbers: true,
    font_size: 9,
    font_bold: false,
    font_italic: false,
    logo_base64: "",
    bg_image_base64: "",
    bg_image_size: "cover",
    bg_image_position: "center center",
    bg_image_opacity: 1,
  },
};

export const useEditorStore = create<EditorState>((set, get) => ({
  document: null,
  pages: [],
  currentPage: 1,
  totalPages: 0,
  elements: [],
  selectedElement: null,
  activeTool: "select",
  zoom: 1,
  isDirty: false,
  isSaving: false,
  isExporting: false,
  showBrandingPanel: false,
  showPageManager: false,
  showHyperlinkPanel: false,
  editOperations: [],
  branding: DEFAULT_BRANDING,
  pendingTextEdit: null,
  pendingDrawText: null,
  editingPlacedText: null,
  placedTexts: [],
  pendingTemplate: null,
  lastTemplateEditId: null,
  locallyEditedIds: [],
  locallyDeletedIds: [],
  previewVersion: 0,

  setDocument: (doc) =>
    set({ document: doc, totalPages: doc.page_count, currentPage: 1 }),

  setPages: (pages) => set({ pages }),

  setCurrentPage: (page) =>
    set({ currentPage: page, selectedElement: null }),

  setElements: (elements) => set({ elements }),

  updateElement: (id, patch) =>
    set((s) => ({
      elements: s.elements.map((el) => el.id === id ? { ...el, ...patch } : el),
      locallyEditedIds: s.locallyEditedIds.includes(id)
        ? s.locallyEditedIds
        : [...s.locallyEditedIds, id],
    })),

  markElementDeleted: (id) =>
    set((s) => ({
      locallyDeletedIds: s.locallyDeletedIds.includes(id)
        ? s.locallyDeletedIds
        : [...s.locallyDeletedIds, id],
    })),

  bumpPreview: () => set((s) => ({ previewVersion: s.previewVersion + 1 })),

  setActiveTool: (tool) =>
    set({ activeTool: tool, selectedElement: null }),

  setZoom: (zoom) => set({ zoom: Math.max(0.25, Math.min(4, zoom)) }),

  selectElement: (element) => set({ selectedElement: element }),

  markDirty: () => set({ isDirty: true }),
  markClean: () => set({ isDirty: false }),
  setIsSaving: (v) => set({ isSaving: v }),
  setIsExporting: (v) => set({ isExporting: v }),

  addEditOperation: (op) =>
    set((s) => ({ editOperations: [...s.editOperations, op], isDirty: true })),

  removeEditOperation: (id) =>
    set((s) => ({
      editOperations: s.editOperations.filter((e) => e.id !== id),
      isDirty: true,
    })),

  updateBranding: (config) =>
    set((s) => ({ branding: { ...s.branding, ...config }, isDirty: true })),

  updateHeaderConfig: (config) =>
    set((s) => ({
      branding: { ...s.branding, header: { ...s.branding.header, ...config } },
      isDirty: true,
    })),

  updateFooterConfig: (config) =>
    set((s) => ({
      branding: { ...s.branding, footer: { ...s.branding.footer, ...config } },
      isDirty: true,
    })),

  toggleBrandingPanel: (open) =>
    set((s) => ({
      showBrandingPanel: open !== undefined ? open : !s.showBrandingPanel,
      showPageManager: false,
      showHyperlinkPanel: false,
    })),

  togglePageManager: (open) =>
    set((s) => ({
      showPageManager: open !== undefined ? open : !s.showPageManager,
      showBrandingPanel: false,
      showHyperlinkPanel: false,
    })),

  toggleHyperlinkPanel: (open) =>
    set((s) => ({
      showHyperlinkPanel: open !== undefined ? open : !s.showHyperlinkPanel,
      showBrandingPanel: false,
      showPageManager: false,
    })),

  setPendingTextEdit: (edit) => set({ pendingTextEdit: edit }),

  setPendingDrawText: (p) => set({ pendingDrawText: p }),

  setEditingPlacedText: (t) => set({ editingPlacedText: t }),

  addPlacedText: (t) => set((s) => ({ placedTexts: [...s.placedTexts, t] })),

  updatePlacedText: (t) =>
    set((s) => ({
      placedTexts: s.placedTexts.map((p) => (p.id === t.id ? t : p)),
    })),

  removePlacedText: (id) =>
    set((s) => ({ placedTexts: s.placedTexts.filter((t) => t.id !== id) })),

  setPendingTemplate: (t) => set({ pendingTemplate: t }),

  updatePendingTemplateBbox: (bbox) =>
    set((s) => s.pendingTemplate ? { pendingTemplate: { ...s.pendingTemplate, bbox } } : {}),

  setLastTemplateEditId: (id) => set({ lastTemplateEditId: id }),

  reset: () =>
    set({
      document: null,
      pages: [],
      currentPage: 1,
      totalPages: 0,
      elements: [],
      selectedElement: null,
      activeTool: "select",
      zoom: 1,
      isDirty: false,
      editOperations: [],
      branding: DEFAULT_BRANDING,
      pendingTextEdit: null,
      locallyEditedIds: [],
      locallyDeletedIds: [],
      previewVersion: 0,
      pendingDrawText: null,
      editingPlacedText: null,
      placedTexts: [],
      pendingTemplate: null,
      lastTemplateEditId: null,
    }),
}));
