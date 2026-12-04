import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  CheckSquare,
  Clock3,
  FilePlus2,
  FileText,
  FolderArchive,
  FolderInput,
  Grid2X2,
  LayoutGrid,
  LayoutList,
  Loader2,
  MoreHorizontal,
  Plus,
  Scissors,
  Search,
  Sparkles,
  Stamp,
  Star,
  Trash2,
  Upload,
  UploadCloud,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { DocumentSummary } from "@/types/document";
import { DocumentCard } from "@/components/pdf/DocumentCard";
import { DocumentThumbnail } from "@/components/pdf/DocumentThumbnail";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { WelcomeCard } from "@/components/common/OnboardingTour";
import { PagePreview } from "@/components/pdf/PagePreview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useDocumentStore } from "@/store/documentStore";
import { useUIStore } from "@/store/uiStore";
import { TEMPLATE_DEFINITIONS, getTemplatePreviewPage, instantiateTemplate } from "@/templates";
import { importProjectFile } from "@/services/projects";
import { TRASH_RETENTION_DAYS } from "@/db/database";
import { cn, formatRelativeDate } from "@/lib/utils";

type Filter = "all" | "favorites" | "templates" | "blank" | "trash" | `collection:${string}`;
type Sort = "recent" | "name" | "pages";

function RenameDocumentDialog({
  document,
  onClose,
}: {
  document: DocumentSummary | null;
  onClose: () => void;
}) {
  const renameDocument = useDocumentStore((state) => state.renameDocument);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (document) setTitle(document.title);
  }, [document]);

  const submit = async () => {
    if (!document || !title.trim()) return;
    setBusy(true);
    try {
      await renameDocument(document.id, title);
      toast.success("Document renamed");
      onClose();
    } catch {
      toast.error("Could not rename this document.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={Boolean(document)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-[420px]">
        <DialogHeader>
          <DialogTitle>Rename document</DialogTitle>
          <DialogDescription>Give this PDF a name you will recognise later.</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="rename-document">Document name</Label>
          <Input
            id="rename-document"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void submit();
            }}
            autoFocus
            onFocus={(event) => event.currentTarget.select()}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={busy || !title.trim()}>
            {busy && <Loader2 className="size-4 animate-spin" />}
            Save name
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TemplateStrip() {
  const navigate = useNavigate();
  const createFromDocument = useDocumentStore((state) => state.createFromDocument);
  const [creatingId, setCreatingId] = useState<string | null>(null);

  const createFromTemplate = async (templateId: string) => {
    setCreatingId(templateId);
    try {
      const document = instantiateTemplate(templateId);
      if (!document) throw new Error("Template unavailable");
      await createFromDocument(document);
      toast.success("Template ready to edit");
      navigate(`/editor/${document.id}`);
    } catch {
      toast.error("This template could not be created.");
    } finally {
      setCreatingId(null);
    }
  };

  return (
    <section className="mt-10">
      <div className="mb-3 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Start from a template</h2>
          <p className="mt-0.5 text-[11.5px] text-muted-foreground">
            Structured layouts you can edit immediately.
          </p>
        </div>
        <Button variant="ghost" size="sm" asChild className="hidden text-muted-foreground sm:flex">
          <Link to="/templates">
            Browse all
            <ArrowRight className="size-3.5" />
          </Link>
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {TEMPLATE_DEFINITIONS.slice(0, 4).map((template) => {
          const preview = getTemplatePreviewPage(template.id);
          if (!preview) return null;
          const previewWidth = preview.width > preview.height ? 150 : 82;
          return (
            <div
              key={template.id}
              className="group flex flex-col overflow-hidden rounded-lg border border-border/70 bg-card transition-colors hover:border-foreground/20"
            >
              <div className="relative flex h-[132px] items-center justify-center overflow-hidden border-b border-border/60 bg-muted/30">
                <div className="paper-shadow overflow-hidden rounded-[2px] bg-white transition-transform duration-200 group-hover:-translate-y-0.5">
                  <PagePreview page={preview} width={previewWidth} lazy={false} />
                </div>
              </div>
              <div className="flex flex-1 items-center gap-2 p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-medium">{template.title}</p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">{template.category}</p>
                </div>
                <Button
                  size="xs"
                  variant="soft"
                  disabled={creatingId !== null}
                  onClick={() => void createFromTemplate(template.id)}
                >
                  {creatingId === template.id ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Plus className="size-3.5" />
                  )}
                  Use
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

const QUICK_TOOLS = [
  { id: "merge", label: "Merge PDFs", icon: LayoutGrid },
  { id: "split", label: "Split PDF", icon: Scissors },
  { id: "watermark", label: "Watermark", icon: Stamp },
  { id: "nup", label: "N-up", icon: Sparkles },
] as const;

export function DashboardPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const documents = useDocumentStore((state) => state.documents);
  const trashedDocuments = useDocumentStore((state) => state.trashedDocuments);
  const collections = useDocumentStore((state) => state.collections);
  const initialized = useDocumentStore((state) => state.initialized);
  const isLoading = useDocumentStore((state) => state.isLoading);
  const deleteDocument = useDocumentStore((state) => state.deleteDocument);
  const destroyDocument = useDocumentStore((state) => state.destroyDocument);
  const restoreDocument = useDocumentStore((state) => state.restoreDocument);
  const emptyTrash = useDocumentStore((state) => state.emptyTrash);
  const refreshDocuments = useDocumentStore((state) => state.refreshDocuments);
  const bulkUpdate = useDocumentStore((state) => state.bulkUpdate);
  const openCreateDialog = useUIStore((state) => state.setCreateDialogOpen);
  const openImportDialog = useUIStore((state) => state.setImportDialogOpen);

  const initialFilter = (): Filter => {
    const requested = searchParams.get("filter");
    const collection = searchParams.get("collection");
    if (collection) return `collection:${collection}`;
    if (requested === "favorites" || requested === "trash" || requested === "templates" || requested === "blank") {
      return requested;
    }
    return "all";
  };

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [sort, setSort] = useState<Sort>("recent");
  const [view, setView] = useState<"grid" | "list">(() => {
    if (typeof window === "undefined") return "grid";
    return window.localStorage.getItem("paperforge-view") === "list" ? "list" : "grid";
  });
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [renameTarget, setRenameTarget] = useState<DocumentSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentSummary | null>(null);
  const [destroyTarget, setDestroyTarget] = useState<DocumentSummary | null>(null);
  const [emptyTrashOpen, setEmptyTrashOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [importingProject, setImportingProject] = useState(false);
  const projectInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    window.localStorage.setItem("paperforge-view", view);
  }, [view]);

  useEffect(() => {
    setFilter(initialFilter());
    // The URL is the source of truth when arriving from the sidebar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const pages = useMemo(
    () => documents.reduce((total, document) => total + document.pageCount, 0),
    [documents],
  );
  const favorites = useMemo(
    () => documents.filter((document) => document.favorite),
    [documents],
  );
  const activeCollection = filter.startsWith("collection:")
    ? collections.find((collection) => collection.id === filter.slice("collection:".length))
    : null;
  const showingTrash = filter === "trash";
  const source = showingTrash ? trashedDocuments : documents;

  const visibleDocuments = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const filtered = source.filter((document) => {
      if (!showingTrash && filter === "templates" && !document.templateId) return false;
      if (!showingTrash && filter === "blank" && document.templateId) return false;
      if (!showingTrash && filter === "favorites" && !document.favorite) return false;
      if (!showingTrash && filter.startsWith("collection:")) {
        if (document.collectionId !== filter.slice("collection:".length)) return false;
      }
      if (normalized) {
        const haystack = [
          document.title,
          ...(document.tags ?? []),
          collections.find((collection) => collection.id === document.collectionId)?.name ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(normalized)) return false;
      }
      return true;
    });
    return [...filtered].sort((a, b) => {
      if (sort === "name") return a.title.localeCompare(b.title);
      if (sort === "pages") return b.pageCount - a.pageCount;
      if (showingTrash) return (b.deletedAt ?? 0) - (a.deletedAt ?? 0);
      return b.updatedAt - a.updatedAt;
    });
  }, [source, filter, query, sort, showingTrash, collections]);

  const recent = documents.slice(0, 3);

  const changeFilter = (next: Filter) => {
    setFilter(next);
    setQuery("");
    setSelectedIds([]);
    setSelectionMode(false);
    const params = new URLSearchParams();
    if (next === "favorites") params.set("filter", "favorites");
    if (next.startsWith("collection:")) params.set("collection", next.slice("collection:".length));
    setSearchParams(params, { replace: true });
  };

  const toggleSelected = (document: DocumentSummary) => {
    setSelectionMode(true);
    setSelectedIds((current) =>
      current.includes(document.id)
        ? current.filter((id) => id !== document.id)
        : [...current, document.id],
    );
  };

  const restore = async (document: DocumentSummary) => {
    try {
      await restoreDocument(document.id);
      toast.success("Document restored");
    } catch {
      toast.error("This document could not be restored.");
    }
  };

  const handleImportProject = async (file: File | null) => {
    if (!file) return;
    setImportingProject(true);
    try {
      const document = await importProjectFile(file);
      await refreshDocuments();
      toast.success("Project imported");
      navigate(`/editor/${document.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The project could not be imported.");
    } finally {
      setImportingProject(false);
    }
  };

  const bulkFavorite = async (favorite: boolean) => {
    try {
      await bulkUpdate(selectedIds, { favorite });
      toast.success(
        `${selectedIds.length} document${selectedIds.length === 1 ? "" : "s"} updated`,
      );
      setSelectedIds([]);
      setSelectionMode(false);
    } catch {
      toast.error("The selection could not be updated.");
    }
  };

  const bulkCollection = async (collectionId: string | null) => {
    try {
      await bulkUpdate(selectedIds, { collectionId });
      toast.success("Collection updated");
      setSelectedIds([]);
      setSelectionMode(false);
    } catch {
      toast.error("The collection could not be updated.");
    }
  };

  const bulkTrash = async () => {
    setDeleting(true);
    try {
      await Promise.all(selectedIds.map((id) => deleteDocument(id)));
      toast.success(
        `${selectedIds.length} document${selectedIds.length === 1 ? "" : "s"} moved to trash`,
      );
      setSelectedIds([]);
      setSelectionMode(false);
    } catch {
      toast.error("The selection could not be moved to the trash.");
    } finally {
      setDeleting(false);
    }
  };

  const filterChips: { id: Filter; label: string; count?: number }[] = [
    { id: "all", label: "All", count: documents.length },
    { id: "favorites", label: "Favorites", count: favorites.length },
    { id: "templates", label: "Templates" },
    { id: "blank", label: "Blank" },
    { id: "trash", label: "Trash", count: trashedDocuments.length },
  ];

  return (
    <div className="mx-auto w-full max-w-[1320px] px-5 pb-24 pt-7 sm:px-7 lg:px-9">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Documents</p>
          <h1 className="display mt-1.5 text-[26px] leading-tight tracking-[-0.03em] sm:text-[30px]">
            Your workspace
          </h1>
          <p className="mt-1 text-[12px] text-muted-foreground">
            {documents.length} document{documents.length === 1 ? "" : "s"} · {pages} page
            {pages === 1 ? "" : "s"} · saved on this device
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" className="h-8" onClick={() => openImportDialog(true)}>
            <Upload className="size-4" />
            Import PDF
          </Button>
          <Button className="h-8" onClick={() => openCreateDialog(true)}>
            <Plus className="size-4" />
            New document
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon-sm" className="h-8 w-8">
                <MoreHorizontal className="size-4" />
                <span className="sr-only">More document actions</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>Workspace</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => openCreateDialog(true)} className="gap-2">
                <FilePlus2 />
                Blank PDF
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => openImportDialog(true)} className="gap-2">
                <UploadCloud />
                Import PDF
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => projectInputRef.current?.click()}
                disabled={importingProject}
                className="gap-2"
              >
                {importingProject ? <Loader2 className="animate-spin" /> : <FolderArchive />}
                Import project file
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/tools" className="gap-2">
                  <Sparkles />
                  Open PDF tools
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <input
            ref={projectInputRef}
            type="file"
            accept=".json,.paperforge,application/json"
            className="hidden"
            onChange={(event) => {
              void handleImportProject(event.target.files?.[0] ?? null);
              event.currentTarget.value = "";
            }}
          />
        </div>
      </header>

      <div className="mt-4">
        <WelcomeCard />
      </div>

      {recent.length > 0 && (
        <section className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              Continue
            </h2>
            <span className="text-[10px] text-muted-foreground/60">Last opened documents</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            {recent.map((document) => (
              <Link
                key={document.id}
                to={`/editor/${document.id}`}
                className="group flex items-center gap-3 rounded-lg border border-border/70 bg-card px-3 py-2.5 transition-colors hover:border-foreground/20"
              >
                <div className="grid h-12 w-9 shrink-0 place-items-center overflow-hidden rounded border border-border/60 bg-muted/30">
                  <DocumentThumbnail summary={document} maxWidth={30} maxHeight={42} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {document.favorite && (
                      <Star className="size-2.5 shrink-0 fill-amber-400 text-amber-400" />
                    )}
                    <p className="truncate text-[12px] font-medium">{document.title}</p>
                  </div>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    {formatRelativeDate(document.updatedAt)} · {document.pageCount}p
                  </p>
                </div>
                <ArrowRight className="size-3.5 shrink-0 text-muted-foreground/40 transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-6 grid gap-2 rounded-lg border border-border/70 bg-card/45 p-3 sm:grid-cols-3">
        {[
          { label: "Documents", value: documents.length, icon: FileText },
          { label: "Pages", value: pages, icon: LayoutList },
          { label: "Favorites", value: favorites.length, icon: Star },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="flex items-center gap-2.5 px-1">
              <span className="grid size-7 place-items-center rounded-md bg-muted/60 text-muted-foreground">
                <Icon className="size-3.5" />
              </span>
              <span className="font-mono text-[15px] font-medium tabular-nums">{stat.value}</span>
              <span className="text-[10px] uppercase tracking-[0.07em] text-muted-foreground">
                {stat.label}
              </span>
            </div>
          );
        })}
      </section>

      <section className="mt-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
            Quick tools
          </h2>
          <Link to="/tools" className="text-[10.5px] text-muted-foreground hover:text-foreground">
            All 11 tools <ArrowRight className="inline size-3" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {QUICK_TOOLS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.id}
                to={`/tools?tool=${item.id}`}
                className="flex items-center gap-2.5 rounded-lg border border-border/70 bg-card px-3 py-2.5 text-[11.5px] font-medium text-foreground/80 transition-colors hover:border-foreground/20 hover:text-foreground"
              >
                <span className="grid size-7 place-items-center rounded-md bg-primary/[0.08] text-primary">
                  <Icon className="size-3.5" />
                </span>
                {item.label}
              </Link>
            );
          })}
        </div>
      </section>

      <TemplateStrip />

      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.01em]">
              {showingTrash
                ? "Trash"
                : activeCollection
                  ? activeCollection.name
                  : filter === "favorites"
                    ? "Favorites"
                    : "Library"}
            </h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {showingTrash
                ? `Kept for ${TRASH_RETENTION_DAYS} days before permanent removal.`
                : `${visibleDocuments.length} document${visibleDocuments.length === 1 ? "" : "s"} shown`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="relative min-w-[190px] flex-1 sm:w-[260px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground/60" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={showingTrash ? "Search trash" : "Search title, tag, collection"}
                className="h-8 bg-card pl-8 text-[11.5px]"
              />
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 gap-1.5 text-muted-foreground">
                  <Clock3 className="size-3.5" />
                  {sort === "recent" ? "Recent" : sort === "name" ? "Name" : "Pages"}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuItem onClick={() => setSort("recent")}>Recently edited</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setSort("name")}>Name</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setSort("pages")}>Page count</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              variant={selectionMode ? "secondary" : "outline"}
              size="sm"
              className="h-8 gap-1.5"
              onClick={() => {
                setSelectionMode((current) => !current);
                setSelectedIds([]);
              }}
            >
              <CheckSquare className="size-3.5" />
              Select
            </Button>
            <div className="flex items-center gap-0.5 rounded-md border border-border bg-card p-0.5">
              <Button
                variant={view === "grid" ? "secondary" : "ghost"}
                size="icon-xs"
                onClick={() => setView("grid")}
                aria-label="Grid view"
                aria-pressed={view === "grid"}
              >
                <Grid2X2 className="size-3.5" />
              </Button>
              <Button
                variant={view === "list" ? "secondary" : "ghost"}
                size="icon-xs"
                onClick={() => setView("list")}
                aria-label="List view"
                aria-pressed={view === "list"}
              >
                <LayoutList className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1">
          {filterChips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => changeFilter(chip.id)}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium transition-colors",
                filter === chip.id
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
              )}
            >
              {chip.label}
              {chip.count !== undefined && (
                <span className="font-mono text-[9px] text-muted-foreground/60">{chip.count}</span>
              )}
            </button>
          ))}
          <span className="mx-1 h-4 w-px bg-border" />
          {collections.map((collection) => {
            const id = `collection:${collection.id}` as Filter;
            return (
              <button
                key={collection.id}
                type="button"
                onClick={() => changeFilter(id)}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium transition-colors",
                  filter === id
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                )}
              >
                <span
                  className="size-1.5 rounded-full"
                  style={{ backgroundColor: collection.color }}
                />
                {collection.name}
              </button>
            );
          })}
        </div>

        {showingTrash && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/20 bg-amber-500/[0.05] px-3 py-2">
            <p className="text-[10.5px] leading-relaxed text-amber-800 dark:text-amber-200">
              Restoring returns a document to the library.
            </p>
            {trashedDocuments.length > 0 && (
              <Button
                variant="outline"
                size="xs"
                className="gap-1.5 border-destructive/25 text-destructive hover:bg-destructive/10"
                onClick={() => setEmptyTrashOpen(true)}
              >
                <Trash2 className="size-3.5" />
                Empty trash
              </Button>
            )}
          </div>
        )}

        {!initialized || (isLoading && documents.length === 0) ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-[280px] animate-pulse rounded-lg border border-border/60 bg-card/50"
              />
            ))}
          </div>
        ) : visibleDocuments.length > 0 ? (
          view === "grid" ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {visibleDocuments.map((document) => (
                <DocumentCard
                  key={document.id}
                  document={document}
                  view="grid"
                  onRename={setRenameTarget}
                  onDelete={setDeleteTarget}
                  onRestore={(target) => void restore(target)}
                  onDestroy={setDestroyTarget}
                  trashed={showingTrash}
                  selected={selectedIds.includes(document.id)}
                  selectionMode={selectionMode}
                  onToggleSelect={toggleSelected}
                />
              ))}
            </div>
          ) : (
            <div className="mt-4 overflow-hidden rounded-lg border border-border/60 bg-card/40 p-1">
              {visibleDocuments.map((document) => (
                <DocumentCard
                  key={document.id}
                  document={document}
                  view="list"
                  onRename={setRenameTarget}
                  onDelete={setDeleteTarget}
                  onRestore={(target) => void restore(target)}
                  onDestroy={setDestroyTarget}
                  trashed={showingTrash}
                  selected={selectedIds.includes(document.id)}
                  selectionMode={selectionMode}
                  onToggleSelect={toggleSelected}
                />
              ))}
            </div>
          )
        ) : (
          <div className="mt-4 rounded-lg border border-dashed border-border/80 bg-card/35 px-6 py-12 text-center">
            <div className="mx-auto grid size-10 place-items-center rounded-full border border-border bg-card text-muted-foreground">
              {showingTrash ? <Trash2 className="size-4" /> : <FileText className="size-4" />}
            </div>
            <h3 className="mt-3 text-[14px] font-semibold">
              {showingTrash
                ? "The trash is empty."
                : query
                  ? "No documents match this search."
                  : filter === "favorites"
                    ? "No favorites yet."
                    : activeCollection
                      ? "This collection is empty."
                      : "No documents yet."}
            </h3>
            <p className="mx-auto mt-1 max-w-sm text-[11.5px] leading-relaxed text-muted-foreground">
              {showingTrash
                ? "Deleted documents stay here temporarily."
                : query
                  ? "Try a different title, tag or collection."
                  : filter === "favorites"
                    ? "Use the star on a document card to pin it here."
                    : "Start with a blank page, import a PDF, or choose a template."}
            </p>
            <div className="mt-4 flex justify-center gap-2">
              {!showingTrash && (
                <>
                  <Button variant="outline" size="sm" onClick={() => openImportDialog(true)}>
                    <FolderInput className="size-3.5" />
                    Import PDF
                  </Button>
                  <Button size="sm" onClick={() => openCreateDialog(true)}>
                    <Plus className="size-3.5" />
                    New document
                  </Button>
                </>
              )}
              {showingTrash && (
                <Button variant="outline" size="sm" onClick={() => changeFilter("all")}>
                  Back to library
                </Button>
              )}
            </div>
          </div>
        )}
      </section>

      <p className="mt-10 flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground">
        <FileText className="size-3" />
        Local-first workspace. No account, no upload.
      </p>

      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-lg border border-border bg-popover p-1.5 shadow-lift">
          <span className="px-2 text-[11px] font-medium">
            {selectedIds.length} selected
          </span>
          <span className="mx-1 h-4 w-px bg-border" />
          <Button variant="ghost" size="xs" className="gap-1.5" onClick={() => void bulkFavorite(true)}>
            <Star className="size-3.5" />
            Favorite
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="xs" className="gap-1.5">
                <FolderInput className="size-3.5" />
                Collection
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" className="w-48">
              <DropdownMenuItem onClick={() => void bulkCollection(null)}>
                No collection
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {collections.map((collection) => (
                <DropdownMenuItem
                  key={collection.id}
                  onClick={() => void bulkCollection(collection.id)}
                >
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: collection.color }}
                  />
                  {collection.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="ghost"
            size="xs"
            className="gap-1.5 text-destructive hover:text-destructive"
            onClick={() => void bulkTrash()}
            disabled={deleting}
          >
            <Trash2 className="size-3.5" />
            Trash
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={() => {
              setSelectedIds([]);
              setSelectionMode(false);
            }}
            aria-label="Clear selection"
          >
            <X className="size-3.5" />
          </Button>
        </div>
      )}

      <RenameDocumentDialog document={renameTarget} onClose={() => setRenameTarget(null)} />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Move this document to the trash?"
        description={
          deleteTarget
            ? `“${deleteTarget.title}” will be moved to the trash and kept for ${TRASH_RETENTION_DAYS} days.`
            : ""
        }
        confirmLabel="Move to trash"
        loading={deleting}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            await deleteDocument(deleteTarget.id);
            toast.success("Moved to trash");
            setDeleteTarget(null);
          } catch {
            toast.error("The document could not be deleted.");
          } finally {
            setDeleting(false);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(destroyTarget)}
        onOpenChange={(open) => !open && setDestroyTarget(null)}
        title="Delete permanently?"
        description={
          destroyTarget
            ? `“${destroyTarget.title}” and any imported pages will be erased immediately. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete permanently"
        destructive
        loading={deleting}
        onConfirm={async () => {
          if (!destroyTarget) return;
          setDeleting(true);
          try {
            await destroyDocument(destroyTarget.id);
            toast.success("Document deleted permanently");
            setDestroyTarget(null);
          } catch {
            toast.error("The document could not be deleted.");
          } finally {
            setDeleting(false);
          }
        }}
      />

      <ConfirmDialog
        open={emptyTrashOpen}
        onOpenChange={setEmptyTrashOpen}
        title="Empty the trash?"
        description={`This permanently removes ${trashedDocuments.length} document${
          trashedDocuments.length === 1 ? "" : "s"
        }. This cannot be undone.`}
        confirmLabel="Empty trash"
        destructive
        loading={deleting}
        onConfirm={async () => {
          setDeleting(true);
          try {
            const removed = await emptyTrash();
            toast.success(
              removed > 0
                ? `${removed} document${removed === 1 ? "" : "s"} removed`
                : "Nothing to remove",
            );
            setEmptyTrashOpen(false);
          } catch {
            toast.error("The trash could not be emptied.");
          } finally {
            setDeleting(false);
          }
        }}
      />
    </div>
  );
}
