export type DocumentStatus = "uploaded" | "analyzing" | "ready" | "error";

export interface Document {
  id: number;
  filename: string;
  original_filename: string;
  file_size: number;
  page_count: number;
  status: DocumentStatus;
  doc_metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface DocumentPage {
  id: number;
  document_id: number;
  page_number: number;
  width: number;
  height: number;
  thumbnail_path: string | null;
  rotation: number;
}

export interface TextStyle {
  bold: boolean;
  italic: boolean;
  superscript: boolean;
}

export interface ElementProperties {
  font?: string;
  size?: number;
  color?: string;
  style?: TextStyle;
  origin?: [number, number];
  width?: number;
  height?: number;
  kind?: number;
  [key: string]: unknown;
}

export interface DocumentElement {
  id: number;
  document_id: number;
  page_number: number;
  element_type: "text" | "image" | "link";
  bbox: [number, number, number, number];
  content: string | null;
  properties: ElementProperties;
  is_editable: boolean;
}

export interface EditOperation {
  id: number;
  document_id: number;
  operation: string;
  page_number: number | null;
  element_id: number | null;
  data: Record<string, unknown>;
  created_at: string;
}

export interface HeaderConfig {
  enabled: boolean;
  height: number;
  bg_color: string;
  text_color: string;
  border_color: string;
  company_name: string;
  tagline: string;
  website: string;
  font_size: number;
  font_bold: boolean;
  font_italic: boolean;
  align: "left" | "center" | "right";
  logo_base64?: string;
  bg_image_base64?: string;
  bg_image_size: "cover" | "contain" | "stretch";
  bg_image_position: "left top" | "center top" | "right top" | "center center" | "left center" | "right center";
  bg_image_opacity: number;
}

export interface FooterConfig {
  enabled: boolean;
  height: number;
  bg_color: string;
  text_color: string;
  border_color: string;
  left_text: string;
  center_text: string;
  right_text: string;
  show_page_numbers: boolean;
  font_size: number;
  font_bold: boolean;
  font_italic: boolean;
  logo_base64?: string;
  bg_image_base64?: string;
  bg_image_size: "cover" | "contain" | "stretch";
  bg_image_position: "left top" | "center top" | "right top" | "center center" | "left center" | "right center";
  bg_image_opacity: number;
}

export interface BrandingConfig {
  header: HeaderConfig;
  footer: FooterConfig;
}

export interface BrandingProfile {
  id: number;
  name: string;
  company_name: string | null;
  logo_path: string | null;
  website: string | null;
  email: string | null;
  phone: string | null;
  primary_color: string;
  secondary_color: string;
  header_config: Partial<HeaderConfig>;
  footer_config: Partial<FooterConfig>;
  created_at: string;
}

export type ToolType =
  | "select"
  | "text"
  | "erase"
  | "image"
  | "logo"
  | "hyperlink"
  | "pages"
  | "header-footer"
  | "background";
