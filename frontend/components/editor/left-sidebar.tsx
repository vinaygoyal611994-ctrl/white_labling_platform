"use client";

import React from "react";
import {
  MousePointer2,
  Type,
  Eraser,
  Image,
  Building2,
  Link2,
  Layers,
  LayoutTemplate,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useEditorStore } from "@/store/editor-store";
import type { ToolType } from "@/types/document";

interface ToolItem {
  id: ToolType;
  icon: React.ElementType;
  label: string;
  onClick?: () => void;
}

export function LeftSidebar() {
  const {
    activeTool,
    setActiveTool,
    toggleBrandingPanel,
    togglePageManager,
    toggleHyperlinkPanel,
    showBrandingPanel,
    showPageManager,
    showHyperlinkPanel,
  } = useEditorStore();

  const tools: ToolItem[] = [
    { id: "select", icon: MousePointer2, label: "Select" },
    { id: "text", icon: Type, label: "Edit Text" },
    { id: "erase", icon: Eraser, label: "Erase" },
    { id: "image", icon: Image, label: "Images" },
    {
      id: "header-footer",
      icon: LayoutTemplate,
      label: "Header / Footer",
      onClick: () => {
        setActiveTool("header-footer");
        toggleBrandingPanel();
      },
    },
    {
      id: "hyperlink",
      icon: Link2,
      label: "Hyperlinks",
      onClick: () => {
        setActiveTool("hyperlink");
        toggleHyperlinkPanel();
      },
    },
    {
      id: "pages",
      icon: Layers,
      label: "Pages",
      onClick: () => {
        setActiveTool("pages");
        togglePageManager();
      },
    },
    {
      id: "logo",
      icon: Building2,
      label: "Branding",
      onClick: () => {
        setActiveTool("logo");
        toggleBrandingPanel();
      },
    },
  ];

  const isActive = (tool: ToolItem) => {
    if (tool.id === "header-footer" || tool.id === "logo") return showBrandingPanel;
    if (tool.id === "pages") return showPageManager;
    if (tool.id === "hyperlink") return showHyperlinkPanel;
    return activeTool === tool.id;
  };

  return (
    <aside className="w-16 bg-gray-900 flex flex-col items-center pt-3 pb-4 gap-1 border-r border-gray-800">
      {tools.map((tool) => {
        const Icon = tool.icon;
        const active = isActive(tool);
        return (
          <button
            key={tool.id}
            onClick={() => {
              if (tool.onClick) {
                tool.onClick();
              } else {
                setActiveTool(tool.id);
              }
            }}
            title={tool.label}
            className={cn(
              "flex flex-col items-center justify-center w-12 h-12 rounded-lg transition-all gap-0.5",
              active
                ? "bg-blue-600 text-white"
                : "text-gray-400 hover:bg-gray-800 hover:text-white"
            )}
          >
            <Icon className="h-5 w-5" />
            <span className="text-[9px] leading-none">{tool.label.split(" ")[0]}</span>
          </button>
        );
      })}
    </aside>
  );
}
