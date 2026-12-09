import axios from "axios";
import type {
  Document,
  DocumentPage,
  DocumentElement,
  EditOperation,
  BrandingProfile,
} from "@/types/document";

const BASE = "/api";

const client = axios.create({ baseURL: BASE });

export const api = {
  documents: {
    upload: async (file: File): Promise<Document> => {
      const form = new FormData();
      form.append("file", file);
      const { data } = await client.post<Document>("/documents", form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data;
    },

    list: async (): Promise<Document[]> => {
      const { data } = await client.get<Document[]>("/documents");
      return data;
    },

    get: async (id: number): Promise<Document> => {
      const { data } = await client.get<Document>(`/documents/${id}`);
      return data;
    },

    delete: async (id: number): Promise<void> => {
      await client.delete(`/documents/${id}`);
    },
  },

  pages: {
    list: async (docId: number): Promise<DocumentPage[]> => {
      const { data } = await client.get<DocumentPage[]>(`/documents/${docId}/pages`);
      return data;
    },

    renderUrl: (docId: number, pageNum: number, scale = 1.5) =>
      `${BASE}/documents/${docId}/pages/${pageNum}/render?scale=${scale}`,

    previewUrl: (docId: number, pageNum: number, scale = 2.0, version = 0) =>
      `${BASE}/documents/${docId}/pages/${pageNum}/preview?scale=${scale}&_v=${version}`,

    thumbnailUrl: (docId: number, pageNum: number) =>
      `${BASE}/documents/${docId}/pages/${pageNum}/thumbnail`,
  },

  elements: {
    list: async (docId: number, pageNum?: number): Promise<DocumentElement[]> => {
      const params = pageNum ? `?page_number=${pageNum}` : "";
      const { data } = await client.get<DocumentElement[]>(`/documents/${docId}/elements${params}`);
      return data;
    },

    update: async (
      docId: number,
      elementId: number,
      update: { content?: string; properties?: Record<string, unknown> }
    ): Promise<DocumentElement> => {
      const { data } = await client.patch<DocumentElement>(
        `/documents/${docId}/elements/${elementId}`,
        update
      );
      return data;
    },

    links: async (docId: number): Promise<DocumentElement[]> => {
      const { data } = await client.get<DocumentElement[]>(`/documents/${docId}/links`);
      return data;
    },
  },

  edits: {
    save: async (
      docId: number,
      operation: string,
      data: Record<string, unknown>,
      pageNumber?: number,
      elementId?: number
    ): Promise<EditOperation> => {
      const { data: result } = await client.post<EditOperation>(`/documents/${docId}/edits`, {
        operation,
        page_number: pageNumber,
        element_id: elementId,
        data,
      });
      return result;
    },

    list: async (docId: number): Promise<EditOperation[]> => {
      const { data } = await client.get<EditOperation[]>(`/documents/${docId}/edits`);
      return data;
    },

    delete: async (docId: number, editId: number): Promise<void> => {
      await client.delete(`/documents/${docId}/edits/${editId}`);
    },

    clear: async (docId: number): Promise<void> => {
      await client.delete(`/documents/${docId}/edits`);
    },

    uploadAsset: async (docId: number, file: File): Promise<{ asset_id: string; filename: string }> => {
      const form = new FormData();
      form.append("file", file);
      const { data } = await client.post(`/documents/${docId}/upload-asset`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data;
    },
  },

  export: {
    generate: async (
      docId: number,
      brandingConfig?: Record<string, unknown>,
      applyToAllPages = true
    ): Promise<{ download_url: string; filename: string }> => {
      const { data } = await client.post(`/documents/${docId}/export`, {
        apply_branding: !!brandingConfig,
        branding_config: brandingConfig || null,
        apply_to_all_pages: applyToAllPages,
      });
      return data;
    },

    downloadUrl: (docId: number, filename: string) =>
      `${BASE}/documents/${docId}/download/${filename}`,
  },

  branding: {
    list: async (): Promise<BrandingProfile[]> => {
      const { data } = await client.get<BrandingProfile[]>("/branding");
      return data;
    },

    create: async (profile: Omit<BrandingProfile, "id" | "logo_path" | "created_at">): Promise<BrandingProfile> => {
      const { data } = await client.post<BrandingProfile>("/branding", profile);
      return data;
    },

    update: async (id: number, profile: Partial<BrandingProfile>): Promise<BrandingProfile> => {
      const { data } = await client.put<BrandingProfile>(`/branding/${id}`, profile);
      return data;
    },

    delete: async (id: number): Promise<void> => {
      await client.delete(`/branding/${id}`);
    },

    uploadLogo: async (profileId: number, file: File): Promise<{ logo_path: string }> => {
      const form = new FormData();
      form.append("file", file);
      const { data } = await client.post(`/branding/${profileId}/logo`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data;
    },
  },
};
