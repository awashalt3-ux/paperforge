import { useMemo, useState } from "react";
import {
  Eye,
  EyeOff,
  GripVertical,
  Image as ImageIcon,
  Lock,
  LockOpen,
  Square,
  Table2,
  Type,
} from "lucide-react";
import type { PaperElement } from "@/types/document";
import { useDocumentStore } from "@/store/documentStore";
import { useEditorStore } from "@/store/editorStore";
import { elementDisplayName } from "@/utils/elementDefaults";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function LayerIcon({ element }: { element: PaperElement }) {
  if (element.type === "text") return <Type className="size-3.5" />;
  if (element.type === "image") return <ImageIcon className="size-3.5" />;
  if (element.type === "table") return <Table2 className="size-3.5" />;
  return <Square className="size-3.5" />;
}

export function LayersPanel() {
  const document = useDocumentStore((state) => state.activeDocument);
  const updateElement = useDocumentStore((state) => state.updateElement);
  const setElementsLocked = useDocumentStore((state) => state.setElementsLocked);
  const setElementOrder = useDocumentStore((state) => state.setElementOrder);
  const activePageId = useEditorStore((state) => state.activePageId);
  const selectedIds = useEditorStore((state) => state.selectedIds);
  const setSelectedIds = useEditorStore((state) => state.setSelectedIds);
  const toggleSelectedId = useEditorStore((state) => state.toggleSelectedId);

  const [dragId, setDragId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const page = useMemo(
    () =>
      document?.pages.find((item) => item.id === activePageId) ?? document?.pages[0],
    [document, activePageId],
  );
  const layers = useMemo(() => (page ? [...page.elements].reverse() : []), [page]);

  if (!document || !page) return null;

  const moveLayer = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    const order = [...layers];
    const from = order.findIndex((element) => element.id === fromId);
    const to = order.findIndex((element) => element.id === toId);
    if (from < 0 || to < 0) return;
    const [moved] = order.splice(from, 1);
    order.splice(to, 0, moved);
    setElementOrder(
      page.id,
      order.map((element) => element.id).reverse(),
    );
  };

  const commitRename = (element: PaperElement) => {
    const clean = draft.trim();
    updateElement(
      element.id,
      { name: clean || undefined },
      { historyKey: `layer-name-${element.id}` },
    );
    setEditingId(null);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-border/70 px-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
          {layers.length} layer{layers.length === 1 ? "" : "s"}
        </p>
        <div className="flex items-center gap-1">
          <Button
            size="xs"
            variant="ghost"
            onClick={() => setElementsLocked(selectedIds, false)}
            disabled={selectedIds.length === 0}
          >
            Unlock all
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {layers.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border px-3 py-8 text-center">
            <p className="text-[11px] font-medium">This page is empty.</p>
            <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
              Add text, an image or a shape to create a layer.
            </p>
          </div>
        ) : (
          <div className="space-y-0.5">
            {layers.map((element) => {
              const isSelected = selectedIds.includes(element.id);
              return (
                <div
                  key={element.id}
                  draggable
                  onDragStart={(event) => {
                    setDragId(element.id);
                    event.dataTransfer.effectAllowed = "move";
                  }}
                  onDragOver={(event) => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (dragId) moveLayer(dragId, element.id);
                    setDragId(null);
                  }}
                  onDragEnd={() => setDragId(null)}
                  className={cn(
                    "group flex min-h-8 items-center gap-1.5 rounded-md border border-transparent px-1.5 py-1 transition-colors",
                    isSelected
                      ? "border-primary/20 bg-primary/[0.07]"
                      : "hover:border-border/70 hover:bg-accent/40",
                    dragId === element.id && "opacity-50",
                    !element.visible && "opacity-55",
                  )}
                >
                  <GripVertical className="size-3 shrink-0 cursor-grab text-muted-foreground/35" />
                  <button
                    type="button"
                    onClick={(event) => {
                      if (event.shiftKey || event.metaKey || event.ctrlKey) {
                        toggleSelectedId(element.id);
                      } else {
                        setSelectedIds([element.id]);
                      }
                    }}
                    onDoubleClick={() => {
                      setEditingId(element.id);
                      setDraft(element.name || elementDisplayName(element));
                    }}
                    className="flex min-w-0 flex-1 items-center gap-1.5 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="grid size-5 shrink-0 place-items-center rounded bg-muted/70 text-muted-foreground">
                      <LayerIcon element={element} />
                    </span>
                    {editingId === element.id ? (
                      <input
                        value={draft}
                        onChange={(event) => setDraft(event.target.value)}
                        onBlur={() => commitRename(element)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") commitRename(element);
                          if (event.key === "Escape") setEditingId(null);
                        }}
                        autoFocus
                        className="h-5 min-w-0 flex-1 rounded border border-input bg-card px-1 text-[10.5px] outline-none"
                        aria-label="Layer name"
                        onClick={(event) => event.stopPropagation()}
                      />
                    ) : (
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[10.5px] font-medium text-foreground/85">
                          {element.name || elementDisplayName(element)}
                        </span>
                        {element.type === "text" && element.text.trim() && (
                          <span className="block truncate text-[10px] text-muted-foreground/70">
                            {element.text.trim()}
                          </span>
                        )}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateElement(
                        element.id,
                        { visible: !element.visible },
                        { historyKey: `layer-visible-${element.id}` },
                      )
                    }
                    aria-label={element.visible ? "Hide layer" : "Show layer"}
                    className="rounded p-1 text-muted-foreground/45 hover:bg-background hover:text-foreground"
                  >
                    {element.visible ? <Eye className="size-3" /> : <EyeOff className="size-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setElementsLocked([element.id], !element.locked)}
                    aria-label={element.locked ? "Unlock layer" : "Lock layer"}
                    className={cn(
                      "rounded p-1 text-muted-foreground/45 hover:bg-background hover:text-foreground",
                      element.locked && "text-primary",
                    )}
                  >
                    {element.locked ? <Lock className="size-3" /> : <LockOpen className="size-3" />}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-border/70 px-3 py-2 text-[10.5px] leading-relaxed text-muted-foreground/70">
        The top of the list is in front. Drag to reorder, double-click to rename.
      </div>
    </div>
  );
}
