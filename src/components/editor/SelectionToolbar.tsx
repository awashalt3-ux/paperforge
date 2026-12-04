import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  ArrowUpToLine,
  Bold,
  Copy,
  Italic,
  Lock,
  LockOpen,
  Minus,
  Plus,
  Trash2,
  Underline,
} from "lucide-react";
import type { PaperElement, TextElement } from "@/types/document";
import { useDocumentStore } from "@/store/documentStore";
import { useEditorStore } from "@/store/editorStore";
import { cloneElementWithOffset } from "@/utils/elementDefaults";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function bounds(elements: PaperElement[]) {
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  for (const element of elements) {
    const radians = (element.rotation * Math.PI) / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const corners = [
      { x: 0, y: 0 },
      { x: element.width, y: 0 },
      { x: element.width, y: element.height },
      { x: 0, y: element.height },
    ].map((point) => ({
      x: element.x + point.x * cos - point.y * sin,
      y: element.y + point.x * sin + point.y * cos,
    }));
    left = Math.min(left, ...corners.map((point) => point.x));
    top = Math.min(top, ...corners.map((point) => point.y));
    right = Math.max(right, ...corners.map((point) => point.x));
    bottom = Math.max(bottom, ...corners.map((point) => point.y));
  }
  return { left, top, right, bottom };
}

function ToolButton({
  label,
  onClick,
  active,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Button
      type="button"
      size="icon-xs"
      variant={active ? "secondary" : "ghost"}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={cn("text-muted-foreground", active && "text-foreground")}
    >
      {children}
    </Button>
  );
}

export function SelectionToolbar({ hidden = false }: { hidden?: boolean }) {
  const paper = useDocumentStore((state) => state.activeDocument);
  const updateElement = useDocumentStore((state) => state.updateElement);
  const addElements = useDocumentStore((state) => state.addElements);
  const deleteElements = useDocumentStore((state) => state.deleteElements);
  const setElementsLocked = useDocumentStore((state) => state.setElementsLocked);
  const reorderElements = useDocumentStore((state) => state.reorderElements);
  const activePageId = useEditorStore((state) => state.activePageId);
  const selectedIds = useEditorStore((state) => state.selectedIds);
  const setSelectedIds = useEditorStore((state) => state.setSelectedIds);
  const zoom = useEditorStore((state) => state.zoom);
  const tool = useEditorStore((state) => state.tool);

  const page = useMemo(
    () => paper?.pages.find((item) => item.id === activePageId) ?? paper?.pages[0],
    [paper, activePageId],
  );
  const selected = useMemo(
    () => page?.elements.filter((element) => selectedIds.includes(element.id)) ?? [],
    [page, selectedIds],
  );
  const single = selected.length === 1 ? selected[0] : null;
  const text = single?.type === "text" ? (single as TextElement) : null;
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);

  const recompute = useCallback(() => {
    if (hidden || tool !== "select" || selected.length === 0 || !page) {
      setPosition(null);
      return;
    }
    const node = document.querySelector<HTMLElement>(`[data-page-canvas="${page.id}"]`);
    if (!node) {
      setPosition(null);
      return;
    }
    const rect = node.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      setPosition(null);
      return;
    }
    const box = bounds(selected);
    const centre = rect.left + ((box.left + box.right) / 2) * zoom;
    const top = rect.top + box.top * zoom - 42;
    setPosition({
      left: Math.min(Math.max(centre, 150), window.innerWidth - 150),
      top: Math.max(64, top),
    });
  }, [hidden, tool, selected, page, zoom]);

  useEffect(() => {
    recompute();
    const onScroll = () => recompute();
    window.addEventListener("resize", onScroll);
    const scroller = document.querySelector("#editor-scroll");
    scroller?.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("resize", onScroll);
      scroller?.removeEventListener("scroll", onScroll);
    };
  }, [recompute]);

  if (!position || selected.length === 0 || !page) return null;

  const setText = (patch: Partial<TextElement>, key: string) => {
    if (!text) return;
    updateElement<TextElement>(text.id, patch, { historyKey: `quick-${key}-${text.id}` });
  };

  const duplicate = () => {
    const clones = selected.map((element) => cloneElementWithOffset(element, 14));
    addElements(page.id, clones, {
      historyKey: `quick-duplicate-${clones.map((clone) => clone.id).join("-")}`,
    });
    setSelectedIds(clones.map((clone) => clone.id));
  };

  const locked = selected.every((element) => element.locked);

  return (
    <div
      className="fixed z-40 flex max-w-[calc(100vw-24px)] items-center gap-0.5 rounded-lg border border-border bg-popover/95 p-1 shadow-toolbar backdrop-blur animate-in-fade"
      style={{ left: position.left, top: position.top, transform: "translateX(-50%)" }}
      role="toolbar"
      aria-label="Selection actions"
    >
      {text && (
        <>
          <ToolButton
            label="Gras"
            active={text.fontWeight >= 600}
            onClick={() => setText({ fontWeight: text.fontWeight >= 600 ? 400 : 700 }, "bold")}
          >
            <Bold />
          </ToolButton>
          <ToolButton
            label="Italique"
            active={text.italic}
            onClick={() => setText({ italic: !text.italic }, "italic")}
          >
            <Italic />
          </ToolButton>
          <ToolButton
            label="Souligné"
            active={text.underline}
            onClick={() => setText({ underline: !text.underline }, "underline")}
          >
            <Underline />
          </ToolButton>
          <span className="mx-0.5 h-4 w-px bg-border" />
          <ToolButton
            label="Decrease size"
            onClick={() => setText({ fontSize: Math.max(4, text.fontSize - 1) }, "size-down")}
          >
            <Minus />
          </ToolButton>
          <span className="min-w-[26px] text-center font-mono text-[10.5px] text-muted-foreground">
            {Math.round(text.fontSize)}
          </span>
          <ToolButton
            label="Increase size"
            onClick={() => setText({ fontSize: Math.min(300, text.fontSize + 1) }, "size-up")}
          >
            <Plus />
          </ToolButton>
          <span className="mx-0.5 h-4 w-px bg-border" />
          <ToolButton
            label="Align left"
            active={text.align === "left"}
            onClick={() => setText({ align: "left" }, "align-left")}
          >
            <AlignLeft />
          </ToolButton>
          <ToolButton
            label="Center"
            active={text.align === "center"}
            onClick={() => setText({ align: "center" }, "align-center")}
          >
            <AlignCenter />
          </ToolButton>
          <ToolButton
            label="Align right"
            active={text.align === "right"}
            onClick={() => setText({ align: "right" }, "align-right")}
          >
            <AlignRight />
          </ToolButton>
          <label
            className="relative mx-0.5 grid size-6 cursor-pointer place-items-center rounded border border-border"
            style={{ backgroundColor: text.color }}
            title="Text colour"
          >
            <input
              type="color"
              value={text.color}
              onChange={(event) =>
                setText({ color: event.target.value }, `color-${event.target.value}`)
              }
              className="absolute inset-0 cursor-pointer opacity-0"
              aria-label="Text colour"
            />
          </label>
        </>
      )}

      {!text && selected.length > 1 && (
        <span className="px-1.5 text-[10px] font-medium text-muted-foreground">
          {selected.length} elements
        </span>
      )}

      {(text || selected.length > 1) && <span className="mx-0.5 h-4 w-px bg-border" />}

      <ToolButton label="Duplicate" onClick={duplicate}>
        <Copy />
      </ToolButton>
      <ToolButton
        label={locked ? "Unlock" : "Lock"}
        active={locked}
        onClick={() => setElementsLocked(selectedIds, !locked)}
      >
        {locked ? <Lock /> : <LockOpen />}
      </ToolButton>
      <ToolButton label="Bring to front" onClick={() => reorderElements(selectedIds, "front")}>
        <ArrowUpToLine />
      </ToolButton>
      <ToolButton label="Send to back" onClick={() => reorderElements(selectedIds, "back")}>
        <ArrowDownToLine />
      </ToolButton>
      <ToolButton
        label="Delete"
        onClick={() => {
          deleteElements(selectedIds);
          setSelectedIds([]);
        }}
        disabled={locked}
      >
        <Trash2 className="text-destructive/80" />
      </ToolButton>
    </div>
  );
}
