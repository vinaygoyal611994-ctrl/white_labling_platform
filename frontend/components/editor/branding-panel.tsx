"use client";

import React, { useRef } from "react";
import { X, Upload, Image as ImageIcon, Trash2, Bold, Italic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useEditorStore } from "@/store/editor-store";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { HeaderConfig, FooterConfig } from "@/types/document";

interface BrandingPanelProps {
  onClose: () => void;
}

function BgImageSection({
  bg_image_base64,
  bg_image_size,
  bg_image_position,
  bg_image_opacity,
  onUpdate,
}: {
  bg_image_base64: string;
  bg_image_size: HeaderConfig["bg_image_size"];
  bg_image_position: HeaderConfig["bg_image_position"];
  bg_image_opacity: number;
  onUpdate: (patch: Record<string, unknown>) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onUpdate({ bg_image_base64: reader.result as string });
    reader.readAsDataURL(file);
  };

  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden">
      <div className="flex items-center gap-2 px-3 py-2 bg-gray-50 border-b border-gray-200">
        <ImageIcon className="h-3.5 w-3.5 text-gray-500" />
        <span className="text-xs font-semibold text-gray-700">Background Image</span>
      </div>
      <div className="p-3 space-y-3">
        {bg_image_base64 ? (
          <>
            <div
              className="relative w-full h-16 rounded-lg overflow-hidden border border-gray-200"
              style={{
                backgroundImage: `url(${bg_image_base64})`,
                backgroundSize: bg_image_size === "stretch" ? "100% 100%" : bg_image_size,
                backgroundPosition: bg_image_position,
                backgroundRepeat: "no-repeat",
                opacity: bg_image_opacity,
              }}
            >
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-[10px] bg-black/40 text-white px-2 py-0.5 rounded">Preview</span>
              </div>
            </div>
            <div className="flex gap-2">
              <label className="flex-1 cursor-pointer">
                <div className="flex items-center justify-center gap-1 text-xs text-blue-600 border border-blue-200 rounded-lg py-1.5 hover:bg-blue-50 transition-all">
                  <Upload className="h-3 w-3" />
                  Change
                </div>
                <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleUpload} />
              </label>
              <Button
                size="sm"
                variant="ghost"
                className="flex-1 text-red-500 border border-red-100 hover:bg-red-50 text-xs"
                onClick={() => onUpdate({ bg_image_base64: "" })}
              >
                <Trash2 className="h-3 w-3 mr-1" />
                Remove
              </Button>
            </div>

            <div>
              <Label className="text-xs mb-1 block">Image Fit</Label>
              <Select
                value={bg_image_size}
                onValueChange={(v: HeaderConfig["bg_image_size"]) => onUpdate({ bg_image_size: v })}
              >
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cover">Cover (fill & crop)</SelectItem>
                  <SelectItem value="contain">Contain (fit inside)</SelectItem>
                  <SelectItem value="stretch">Stretch (fill exactly)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs mb-1 block">Position</Label>
              <Select
                value={bg_image_position}
                onValueChange={(v: HeaderConfig["bg_image_position"]) => onUpdate({ bg_image_position: v })}
              >
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="left top">Top Left</SelectItem>
                  <SelectItem value="center top">Top Center</SelectItem>
                  <SelectItem value="right top">Top Right</SelectItem>
                  <SelectItem value="left center">Middle Left</SelectItem>
                  <SelectItem value="center center">Center</SelectItem>
                  <SelectItem value="right center">Middle Right</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs mb-1 block">
                Opacity: <span className="font-semibold text-blue-600">{Math.round((bg_image_opacity ?? 1) * 100)}%</span>
              </Label>
              <Slider
                value={[bg_image_opacity ?? 1]}
                onValueChange={([v]) => onUpdate({ bg_image_opacity: v })}
                min={0.05} max={1} step={0.05}
              />
            </div>
          </>
        ) : (
          <label className="flex flex-col items-center gap-2 cursor-pointer border border-dashed border-gray-300 rounded-lg p-4 hover:border-blue-400 hover:bg-blue-50/30 transition-all">
            <ImageIcon className="h-6 w-6 text-gray-300" />
            <span className="text-xs text-gray-500 text-center">
              Upload background image<br />
              <span className="text-gray-400">PNG, JPG, WEBP</span>
            </span>
            <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleUpload} />
          </label>
        )}
      </div>
    </div>
  );
}

function FontStyleRow({
  bold,
  italic,
  onBoldChange,
  onItalicChange,
}: {
  bold: boolean;
  italic: boolean;
  onBoldChange: (v: boolean) => void;
  onItalicChange: (v: boolean) => void;
}) {
  return (
    <div>
      <Label className="mb-1.5 block">Font Style</Label>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onBoldChange(!bold)}
          className={[
            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-bold transition-all",
            bold
              ? "bg-blue-600 text-white border-blue-600"
              : "bg-white text-gray-600 border-gray-300 hover:border-blue-400 hover:text-blue-600",
          ].join(" ")}
        >
          <Bold className="h-3.5 w-3.5" />
          Bold
        </button>
        <button
          type="button"
          onClick={() => onItalicChange(!italic)}
          className={[
            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm italic transition-all",
            italic
              ? "bg-blue-600 text-white border-blue-600"
              : "bg-white text-gray-600 border-gray-300 hover:border-blue-400 hover:text-blue-600",
          ].join(" ")}
        >
          <Italic className="h-3.5 w-3.5" />
          Italic
        </button>
      </div>
    </div>
  );
}

export function BrandingPanel({ onClose }: BrandingPanelProps) {
  const { branding, updateHeaderConfig, updateFooterConfig } = useEditorStore();
  const { header, footer } = branding;
  const logoInputRef = useRef<HTMLInputElement>(null);
  const footerLogoInputRef = useRef<HTMLInputElement>(null);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => updateHeaderConfig({ logo_base64: reader.result as string });
    reader.readAsDataURL(file);
  };

  const handleFooterLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => updateFooterConfig({ logo_base64: reader.result as string });
    reader.readAsDataURL(file);
  };

  return (
    <div className="w-72 bg-white border-l border-gray-200 flex flex-col overflow-hidden">
      <div className="flex items-center justify-between p-4 border-b border-gray-200">
        <h3 className="text-sm font-semibold text-gray-800">Header & Footer</h3>
        <Button size="icon-sm" variant="ghost" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto">
        <Tabs defaultValue="header" className="w-full">
          <div className="px-4 pt-3">
            <TabsList className="w-full">
              <TabsTrigger value="header" className="flex-1">Header</TabsTrigger>
              <TabsTrigger value="footer" className="flex-1">Footer</TabsTrigger>
            </TabsList>
          </div>

          {/* ── HEADER TAB ── */}
          <TabsContent value="header" className="px-4 pb-4 space-y-4 mt-3">
            <div className="flex items-center justify-between">
              <Label>Enable Header</Label>
              <Switch
                checked={header.enabled}
                onCheckedChange={(v) => updateHeaderConfig({ enabled: v })}
              />
            </div>

            {header.enabled && (
              <>
                {/* Logo */}
                <div>
                  <Label className="mb-1 block">Company Logo</Label>
                  {header.logo_base64 ? (
                    <div className="flex items-center gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={header.logo_base64} alt="Logo" className="h-10 object-contain border rounded" />
                      <Button size="sm" variant="ghost" onClick={() => updateHeaderConfig({ logo_base64: "" })} className="text-red-500">
                        Remove
                      </Button>
                    </div>
                  ) : (
                    <label className="flex items-center gap-2 cursor-pointer border border-dashed border-gray-300 rounded-lg p-3 hover:border-blue-400 hover:bg-blue-50/30 transition-all">
                      <Upload className="h-4 w-4 text-gray-400" />
                      <span className="text-xs text-gray-500">Upload logo (PNG/JPG)</span>
                      <input ref={logoInputRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={handleLogoUpload} />
                    </label>
                  )}
                </div>

                {/* Background image */}
                <BgImageSection
                  bg_image_base64={header.bg_image_base64 ?? ""}
                  bg_image_size={header.bg_image_size}
                  bg_image_position={header.bg_image_position}
                  bg_image_opacity={header.bg_image_opacity}
                  onUpdate={(patch) => updateHeaderConfig(patch as Partial<HeaderConfig>)}
                />

                <div>
                  <Label className="mb-1 block">Company Name</Label>
                  <Input value={header.company_name} onChange={(e) => updateHeaderConfig({ company_name: e.target.value })} placeholder="Your Company Name" />
                </div>

                <div>
                  <Label className="mb-1 block">Tagline</Label>
                  <Input value={header.tagline} onChange={(e) => updateHeaderConfig({ tagline: e.target.value })} placeholder="Your tagline or subtitle" />
                </div>

                <div>
                  <Label className="mb-1 block">Website</Label>
                  <Input value={header.website} onChange={(e) => updateHeaderConfig({ website: e.target.value })} placeholder="www.yoursite.com" />
                </div>

                <div>
                  <Label className="mb-1 block">Text Alignment</Label>
                  <div className="flex gap-1">
                    {(["left", "center", "right"] as const).map((a) => (
                      <button
                        key={a}
                        type="button"
                        onClick={() => updateHeaderConfig({ align: a })}
                        className={[
                          "flex-1 py-1.5 text-xs rounded-lg border capitalize transition-all",
                          header.align === a
                            ? "bg-blue-600 text-white border-blue-600 font-semibold"
                            : "bg-white text-gray-600 border-gray-300 hover:border-blue-400",
                        ].join(" ")}
                      >
                        {a}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Font style */}
                <FontStyleRow
                  bold={header.font_bold}
                  italic={header.font_italic}
                  onBoldChange={(v) => updateHeaderConfig({ font_bold: v })}
                  onItalicChange={(v) => updateHeaderConfig({ font_italic: v })}
                />

                <div>
                  <Label className="mb-1 block">Header Height: {header.height}px</Label>
                  <Slider value={[header.height]} onValueChange={([v]) => updateHeaderConfig({ height: v })} min={30} max={120} step={5} />
                </div>

                <div>
                  <Label className="mb-1 block">Font Size: {header.font_size}pt</Label>
                  <Slider value={[header.font_size]} onValueChange={([v]) => updateHeaderConfig({ font_size: v })} min={8} max={24} step={1} />
                </div>

                <div>
                  <Label className="mb-1 block">Background Color</Label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={header.bg_color} onChange={(e) => updateHeaderConfig({ bg_color: e.target.value })} className="h-8 w-10 rounded cursor-pointer border border-gray-300" />
                    <Input value={header.bg_color} onChange={(e) => updateHeaderConfig({ bg_color: e.target.value })} className="flex-1 font-mono text-xs" />
                  </div>
                </div>

                <div>
                  <Label className="mb-1 block">Text Color</Label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={header.text_color} onChange={(e) => updateHeaderConfig({ text_color: e.target.value })} className="h-8 w-10 rounded cursor-pointer border border-gray-300" />
                    <Input value={header.text_color} onChange={(e) => updateHeaderConfig({ text_color: e.target.value })} className="flex-1 font-mono text-xs" />
                  </div>
                </div>
              </>
            )}
          </TabsContent>

          {/* ── FOOTER TAB ── */}
          <TabsContent value="footer" className="px-4 pb-4 space-y-4 mt-3">
            <div className="flex items-center justify-between">
              <Label>Enable Footer</Label>
              <Switch
                checked={footer.enabled}
                onCheckedChange={(v) => updateFooterConfig({ enabled: v })}
              />
            </div>

            {footer.enabled && (
              <>
                {/* Logo */}
                <div>
                  <Label className="mb-1 block">Footer Logo</Label>
                  {footer.logo_base64 ? (
                    <div className="flex items-center gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={footer.logo_base64} alt="Footer Logo" className="h-10 object-contain border rounded" />
                      <Button size="sm" variant="ghost" onClick={() => updateFooterConfig({ logo_base64: "" })} className="text-red-500">
                        Remove
                      </Button>
                    </div>
                  ) : (
                    <label className="flex items-center gap-2 cursor-pointer border border-dashed border-gray-300 rounded-lg p-3 hover:border-blue-400 hover:bg-blue-50/30 transition-all">
                      <Upload className="h-4 w-4 text-gray-400" />
                      <span className="text-xs text-gray-500">Upload logo (PNG/JPG)</span>
                      <input ref={footerLogoInputRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={handleFooterLogoUpload} />
                    </label>
                  )}
                </div>

                {/* Background image */}
                <BgImageSection
                  bg_image_base64={footer.bg_image_base64 ?? ""}
                  bg_image_size={footer.bg_image_size}
                  bg_image_position={footer.bg_image_position}
                  bg_image_opacity={footer.bg_image_opacity}
                  onUpdate={(patch) => updateFooterConfig(patch as Partial<FooterConfig>)}
                />

                <div>
                  <Label className="mb-1 block">Left Text</Label>
                  <Input value={footer.left_text} onChange={(e) => updateFooterConfig({ left_text: e.target.value })} placeholder="© 2024 Your Company" />
                </div>

                <div>
                  <Label className="mb-1 block">Center Text</Label>
                  <Input value={footer.center_text} onChange={(e) => updateFooterConfig({ center_text: e.target.value })} placeholder="Confidential" />
                </div>

                <div>
                  <Label className="mb-1 block">Right Text</Label>
                  <Input value={footer.right_text} onChange={(e) => updateFooterConfig({ right_text: e.target.value })} placeholder="contact@company.com" />
                </div>

                <div className="flex items-center justify-between">
                  <Label>Show Page Numbers</Label>
                  <Switch checked={footer.show_page_numbers} onCheckedChange={(v) => updateFooterConfig({ show_page_numbers: v })} />
                </div>

                {/* Font style */}
                <FontStyleRow
                  bold={footer.font_bold}
                  italic={footer.font_italic}
                  onBoldChange={(v) => updateFooterConfig({ font_bold: v })}
                  onItalicChange={(v) => updateFooterConfig({ font_italic: v })}
                />

                <div>
                  <Label className="mb-1 block">Footer Height: {footer.height}px</Label>
                  <Slider value={[footer.height]} onValueChange={([v]) => updateFooterConfig({ height: v })} min={20} max={80} step={5} />
                </div>

                <div>
                  <Label className="mb-1 block">Font Size: {footer.font_size}pt</Label>
                  <Slider value={[footer.font_size]} onValueChange={([v]) => updateFooterConfig({ font_size: v })} min={6} max={16} step={1} />
                </div>

                <div>
                  <Label className="mb-1 block">Background Color</Label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={footer.bg_color} onChange={(e) => updateFooterConfig({ bg_color: e.target.value })} className="h-8 w-10 rounded cursor-pointer border border-gray-300" />
                    <Input value={footer.bg_color} onChange={(e) => updateFooterConfig({ bg_color: e.target.value })} className="flex-1 font-mono text-xs" />
                  </div>
                </div>

                <div>
                  <Label className="mb-1 block">Text Color</Label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={footer.text_color} onChange={(e) => updateFooterConfig({ text_color: e.target.value })} className="h-8 w-10 rounded cursor-pointer border border-gray-300" />
                    <Input value={footer.text_color} onChange={(e) => updateFooterConfig({ text_color: e.target.value })} className="flex-1 font-mono text-xs" />
                  </div>
                </div>
              </>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
