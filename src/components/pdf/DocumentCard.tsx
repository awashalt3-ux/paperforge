import { useNavigate } from "react-router-dom";
import {
  Copy,
  ExternalLink,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  Star,
  Trash2,
  XCircle,
} from "lucide-react";
import type { DocumentSummary } from "@/types/document";
import { DocumentThumbnail } from "@/components/pdf/DocumentThumbnail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn, formatRelativeDate } from "@/lib/utils";
import { trashDaysRemaining } from "@/db/database";
import { useDocumentStore } from "@/store/documentStore";
import { toast } from "sonner";

interface DocumentCardProps {
  document: DocumentSummary;
  view: "grid" | "list";
  onRename: (document: DocumentSummary) => void;
  onDelete: (document: DocumentSummary) => void;
  onRestore?: (document: DocumentSummary) => void;
  onDestroy?: (document: DocumentSummary) => void;
  trashed?: boolean;
  selected?: boolean;
  selectionMode?: boolean;
  onToggleSelect?: (document: DocumentSummary) => void;
}

function DocumentMenu({
  document,
  onRename,
  onDelete,
  onRestore,
  onDestroy,
  trashed,
}: Pick<
  DocumentCardProps,
  "document" | "onRename" | "onDelete" | "onRestore" | "onDestroy" | "trashed"
>) {
  const navigate = useNavigate();
  const duplicateDocument = useDocumentStore((state) => state.duplicateDocument);

  if (trashed) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-xs"
            className="relative z-10 text-muted-foreground opacity-80 hover:opacity-100"
            aria-label={`Actions for ${document.title}`}
            onClick={(event) => event.stopPropagation()}
          >
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-52"
          onClick={(event) => event.stopPropagation()}
        >
          <DropdownMenuItem onClick={() => onRestore?.(document)}>
            <RotateCcw />
            Restore document
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => onDestroy?.(document)}
            className="text-destructive focus:bg-destructive/10 focus:text-destructive [&_svg]:text-destructive"
          >
            <XCircle />
            Delete permanently
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          className="relative z-10 text-muted-foreground opacity-80 hover:opacity-100"
          aria-label={`Actions for ${document.title}`}
          onClick={(event) => event.stopPropagation()}
        >
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-52"
        onClick={(event) => event.stopPropagation()}
      >
        <DropdownMenuItem onClick={() => navigate(`/editor/${document.id}`)}>
          <ExternalLink />
          Open document
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onRename(document)}>
          <Pencil />
          Rename
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={async () => {
            try {
              const copy = await duplicateDocument(document.id);
              toast.success(copy ? "Document duplicated" : "Could not duplicate document");
            } catch {
              toast.error("Could not duplicate document");
            }
          }}
        >
          <Copy />
          Duplicate
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => onDelete(document)}
          className="text-destructive focus:bg-destructive/10 focus:text-destructive [&_svg]:text-destructive"
        >
          <Trash2 />
          Move to trash
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function DocumentCard({
  document,
  view,
  onRename,
  onDelete,
  onRestore,
  onDestroy,
  trashed = false,
  selected = false,
  selectionMode = false,
  onToggleSelect,
}: DocumentCardProps) {
  const navigate = useNavigate();
  const setFavorite = useDocumentStore((state) => state.setFavorite);
  const open = () => {
    if (trashed) return;
    if (selectionMode) {
      onToggleSelect?.(document);
      return;
    }
    navigate(`/editor/${document.id}`);
  };
  const toggleFavorite = async () => {
    try {
      await setFavorite(document.id, !document.favorite);
    } catch {
      toast.error("The favorite could not be saved.");
    }
  };

  if (view === "list") {
    return (
      <div
        className={cn(
          "group flex items-center gap-4 rounded-md border border-transparent px-3 py-2 transition-colors",
          trashed ? "cursor-default" : "cursor-pointer hover:bg-accent/60",
          selected && "bg-accent ring-1 ring-ring/25",
        )}
        onClick={open}
        role={trashed ? undefined : "button"}
        aria-label={trashed ? undefined : `Open ${document.title}`}
        tabIndex={trashed ? undefined : 0}
        onKeyDown={(event) => {
          if (!trashed && event.key === "Enter") open();
        }}
      >
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onToggleSelect?.(document);
          }}
          className={cn(
            "grid size-4 shrink-0 place-items-center rounded-[3px] border transition-colors",
            selected ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card",
            !selectionMode && "opacity-0 group-hover:opacity-100",
          )}
          aria-label={selected ? "Deselect document" : "Select document"}
          aria-pressed={selected}
        >
          {selected && <span className="text-[10px] leading-none">✓</span>}
        </button>
        <div className="flex h-11 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[3px] border border-border bg-sunken">
          <DocumentThumbnail summary={document} maxWidth={30} maxHeight={40} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {document.favorite && <Star className="size-3 shrink-0 fill-warning text-warning" />}
            <p className="truncate text-[12.5px] font-medium">{document.title}</p>
            {document.templateId && (
              <Badge variant="slate" className="hidden shrink-0 sm:inline-flex">
                Template
              </Badge>
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {trashed && document.deletedAt
              ? `Deleted ${formatRelativeDate(document.deletedAt).toLowerCase()} · ${trashDaysRemaining(document.deletedAt)} day${
                  trashDaysRemaining(document.deletedAt) === 1 ? "" : "s"
                } left`
              : `Edited ${formatRelativeDate(document.updatedAt).toLowerCase()}`}{" "}
            · {document.pageCount} page{document.pageCount === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
          {!trashed && (
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={(event) => {
                event.stopPropagation();
                void toggleFavorite();
              }}
              aria-label={document.favorite ? "Remove from favorites" : "Add to favorites"}
            >
              <Star
                className={cn("size-3.5", document.favorite && "fill-warning text-warning")}
              />
            </Button>
          )}
          {trashed ? (
            <Button
              variant="ghost"
              size="xs"
              className="gap-1.5"
              onClick={(event) => {
                event.stopPropagation();
                onRestore?.(document);
              }}
            >
              <RotateCcw className="size-3.5" />
              Restore
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={(event) => {
                event.stopPropagation();
                onRename(document);
              }}
              aria-label="Rename document"
            >
              <Pencil className="size-3.5" />
            </Button>
          )}
          <DocumentMenu
            document={document}
            onRename={onRename}
            onDelete={onDelete}
            onRestore={onRestore}
            onDestroy={onDestroy}
            trashed={trashed}
          />
        </div>
        <span className="figure w-20 text-right text-[10.5px] text-muted-foreground/80">
          {new Date(document.updatedAt).toLocaleDateString("en-GB", {
            month: "short",
            day: "numeric",
          })}
        </span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-lg border bg-card transition-colors duration-150",
        trashed
          ? "cursor-default border-border opacity-80"
          : "cursor-pointer border-border hover:border-ring/40",
        selected && "border-ring/60 ring-1 ring-ring/25",
      )}
      onClick={open}
      role={trashed ? undefined : "button"}
      aria-label={trashed ? undefined : `Open ${document.title}`}
      tabIndex={trashed ? undefined : 0}
      onKeyDown={(event) => {
        if (!trashed && event.key === "Enter") open();
      }}
    >
      <div className="relative flex h-[176px] items-center justify-center overflow-hidden border-b border-border bg-sunken">
        <div className="pointer-events-none absolute inset-0 opacity-70 [background-image:radial-gradient(circle_at_1px_1px,hsl(var(--foreground)/.07)_1px,transparent_0)] [background-size:16px_16px]" />
        <div className="relative transition-transform duration-200 group-hover:-translate-y-0.5">
          <DocumentThumbnail summary={document} maxWidth={150} maxHeight={152} />
        </div>
        {trashed && (
          <span className="absolute left-2 top-2 rounded border border-warning/30 bg-warning/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-warning backdrop-blur">
            Trash
          </span>
        )}
        {!trashed && (
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={(event) => {
              event.stopPropagation();
              void toggleFavorite();
            }}
            className={cn(
              "absolute right-11 top-2 z-10 size-6 rounded border border-border bg-card/90 backdrop-blur transition-opacity",
              document.favorite
                ? "text-warning opacity-100"
                : "text-muted-foreground opacity-0 group-hover:opacity-100",
            )}
            aria-label={document.favorite ? "Remove from favorites" : "Add to favorites"}
          >
            <Star className={cn("size-3.5", document.favorite && "fill-warning")} />
          </Button>
        )}
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onToggleSelect?.(document);
          }}
          className={cn(
            "absolute left-2 top-2 z-10 grid size-5 place-items-center rounded-[3px] border bg-card/90 text-[10px] shadow-sm backdrop-blur transition-opacity",
            selected ? "border-primary bg-primary text-primary-foreground" : "border-input",
            !selectionMode && !selected && "opacity-0 group-hover:opacity-100",
          )}
          aria-label={selected ? "Deselect document" : "Select document"}
          aria-pressed={selected}
        >
          {selected ? "✓" : ""}
        </button>
        <div className={cn("absolute right-2 top-2 z-10 rounded border border-border bg-card/90 shadow-sm backdrop-blur transition-opacity", "opacity-0 group-hover:opacity-100")}>
          <DocumentMenu
            document={document}
            onRename={onRename}
            onDelete={onDelete}
            onRestore={onRestore}
            onDestroy={onDestroy}
            trashed={trashed}
          />
        </div>
      </div>
      <div className="flex items-start gap-2 p-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] font-medium leading-snug tracking-[-0.01em]">
            {document.title}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {document.pageCount} {document.pageCount === 1 ? "page" : "pages"}
            {" · "}
            {trashed && document.deletedAt
              ? `deleted ${formatRelativeDate(document.deletedAt).toLowerCase()}`
              : `edited ${formatRelativeDate(document.updatedAt).toLowerCase()}`}
          </p>
          {document.tags && document.tags.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {document.tags.slice(0, 2).map((tag) => (
                <span
                  key={tag}
                  className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
        {document.templateId && (
          <Badge variant="slate" className="shrink-0">
            Template
          </Badge>
        )}
        {trashed && (
          <Button
            variant="ghost"
            size="xs"
            className="shrink-0 gap-1"
            onClick={(event) => {
              event.stopPropagation();
              onRestore?.(document);
            }}
          >
            <RotateCcw className="size-3" />
            Restore
          </Button>
        )}
      </div>
    </div>
  );
}
