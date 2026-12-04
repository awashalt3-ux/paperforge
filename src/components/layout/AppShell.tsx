import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ChevronRight,
  FileText,
  Folder,
  FolderPlus,
  HelpCircle,
  Keyboard,
  Menu,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { DocumentCollection } from "@/types/document";
import { Brand, BrandMark } from "@/components/common/Brand";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn, formatBytes, isTypingTarget } from "@/lib/utils";
import { subscribeToDocumentChanges } from "@/lib/syncTabs";
import { DESTINATIONS } from "@/lib/navigation";
import { useDocumentStore } from "@/store/documentStore";
import { useUIStore } from "@/store/uiStore";

const nav = DESTINATIONS;

const ROUTE_LABELS: Record<string, string> = {
  "/": "Documents",
  "/templates": "Templates",
  "/tools": "PDF tools",
  "/settings": "Settings",
  "/help": "Help",
};

function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem("paperforge-sidebar") === "collapsed";
  });
  useEffect(() => {
    window.localStorage.setItem("paperforge-sidebar", collapsed ? "collapsed" : "expanded");
  }, [collapsed]);
  return [collapsed, setCollapsed] as const;
}

interface CollectionFormState {
  mode: "create" | "rename";
  id?: string;
  name: string;
}

function CollectionDialog({
  state,
  onClose,
}: {
  state: CollectionFormState | null;
  onClose: () => void;
}) {
  const createCollection = useDocumentStore((store) => store.createCollection);
  const renameCollection = useDocumentStore((store) => store.renameCollection);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(state?.name ?? "");
  }, [state]);

  const submit = async () => {
    if (!state || !name.trim()) return;
    setBusy(true);
    try {
      if (state.mode === "create") {
        const created = await createCollection(name);
        if (!created) {
          toast.error("A collection with this name already exists.");
          return;
        }
        toast.success("Collection created");
      } else if (state.id) {
        await renameCollection(state.id, name);
        toast.success("Collection renamed");
      }
      onClose();
    } catch {
      toast.error("The collection could not be saved.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={Boolean(state)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-[420px]">
        <DialogHeader>
          <DialogTitle>
            {state?.mode === "rename" ? "Rename collection" : "New collection"}
          </DialogTitle>
          <DialogDescription>
            Collections group documents locally. Moving a document never changes the file.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="collection-name">Name</Label>
          <Input
            id="collection-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void submit();
            }}
            placeholder="Client work"
            maxLength={60}
            autoFocus
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={() => void submit()} disabled={busy || !name.trim()}>
            {state?.mode === "rename" ? "Save name" : "Create collection"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AppShell() {
  const [collapsed, setCollapsed] = useSidebarCollapsed();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collectionForm, setCollectionForm] = useState<CollectionFormState | null>(null);
  const [deleteCollectionTarget, setDeleteCollectionTarget] =
    useState<DocumentCollection | null>(null);
  const [usedBytes, setUsedBytes] = useState<number | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const documents = useDocumentStore((state) => state.documents);
  const collections = useDocumentStore((state) => state.collections);
  const initialize = useDocumentStore((state) => state.initialize);
  const refreshDocuments = useDocumentStore((state) => state.refreshDocuments);
  const deleteCollection = useDocumentStore((state) => state.deleteCollection);
  const openCreateDialog = useUIStore((state) => state.setCreateDialogOpen);
  const openImportDialog = useUIStore((state) => state.setImportDialogOpen);
  const setCommandOpen = useUIStore((state) => state.setCommandOpen);
  const setHelpOpen = useUIStore((state) => state.setHelpOpen);
  const setShortcutsOpen = useUIStore((state) => state.setShortcutsOpen);

  const favorites = useMemo(
    () => documents.filter((document) => document.favorite).slice(0, 4),
    [documents],
  );
  const pages = useMemo(
    () => documents.reduce((total, document) => total + document.pageCount, 0),
    [documents],
  );
  const breadcrumb = useMemo(() => {
    if (location.pathname.startsWith("/editor/")) return "Document";
    return ROUTE_LABELS[location.pathname] ?? "Paperforge";
  }, [location.pathname]);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  // Writes from another tab should not leave this dashboard showing stale
  // titles, thumbnails, or counts.
  useEffect(() => subscribeToDocumentChanges(() => void refreshDocuments()), [refreshDocuments]);

  useEffect(() => {
    setDrawerOpen(false);
    const main = document.getElementById("app-scroll");
    main?.scrollTo({ top: 0 });
  }, [location.pathname]);

  useEffect(() => {
    let cancelled = false;
    if (typeof navigator === "undefined" || !navigator.storage?.estimate) return;
    void navigator.storage
      .estimate()
      .then((estimate) => {
        if (!cancelled) setUsedBytes(estimate.usage ?? null);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [documents.length]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
      if (document.querySelector('[role="dialog"][data-state="open"]')) return;
      if (event.key === "?") {
        event.preventDefault();
        useUIStore.getState().setShortcutsOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    let pending = false;
    let timer = 0;
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
        pending = false;
        return;
      }
      if (event.key.toLowerCase() === "g") {
        pending = true;
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          pending = false;
        }, 1200);
        return;
      }
      if (!pending) return;
      pending = false;
      const map: Record<string, string> = {
        d: "/",
        t: "/templates",
        p: "/tools",
        h: "/help",
        s: "/settings",
      };
      const target = map[event.key.toLowerCase()];
      if (!target) return;
      event.preventDefault();
      navigate(target);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [navigate]);

  const sidebarBody = (compact: boolean) => (
    <>
      <div className={cn("px-2.5 pb-1 pt-3", compact && "px-2")}>
        <div className={cn("flex items-center gap-1", compact && "flex-col")}>
          <Button
            variant="outline"
            onClick={() => openCreateDialog(true)}
            className={cn(
              "h-8 gap-2 bg-card",
              compact ? "w-9 p-0" : "flex-1 justify-start px-2.5",
            )}
          >
            <Plus className="size-3.5" />
            {!compact && <span>New document</span>}
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size={compact ? "icon" : "icon-sm"}
                className="size-8 shrink-0 bg-card"
                onClick={() => openImportDialog(true)}
                aria-label="Import PDF"
              >
                <Upload className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Import a PDF</TooltipContent>
          </Tooltip>
        </div>
      </div>

      <nav className={cn("flex flex-col gap-px px-2.5 pt-2", compact && "items-center px-2")}>
        {nav.map((item) => {
          const Icon = item.icon;
          const isActive = item.end
            ? location.pathname === item.to
            : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
          const link = (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "group relative flex h-8 items-center gap-2.5 rounded-md text-[12px] font-medium transition-colors",
                compact ? "w-9 justify-center" : "w-full px-2.5",
                isActive
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
            >
              {isActive && !compact && (
                <span className="absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-r-full bg-info" />
              )}
              <Icon className="size-4 shrink-0" strokeWidth={1.75} />
              {!compact && <span>{item.label}</span>}
              {!compact && item.to === "/tools" && (
                <span className="figure ml-auto text-[10px] text-muted-foreground/70">11</span>
              )}
            </NavLink>
          );
          return compact ? (
            <Tooltip key={item.to}>
              <TooltipTrigger asChild>{link}</TooltipTrigger>
              <TooltipContent side="right">{item.label}</TooltipContent>
            </Tooltip>
          ) : (
            link
          );
        })}
      </nav>

      {!compact && (
        <div className="mt-5 min-h-0 flex-1 overflow-y-auto px-2.5">
          <div className="mb-1 flex h-6 items-center justify-between px-1">
            <Link
              to="/?filter=favorites"
              className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground"
            >
              Favorites
            </Link>
            <Star className="size-3 text-muted-foreground/40" />
          </div>
          {favorites.length === 0 ? (
            <p className="px-1 pb-1 text-[10.5px] leading-relaxed text-muted-foreground/70">
              Star a document to keep it here.
            </p>
          ) : (
            favorites.map((document) => (
              <Link
                key={document.id}
                to={`/editor/${document.id}`}
                className="flex h-7 items-center gap-2 rounded-md px-1.5 text-[11.5px] text-foreground/80 hover:bg-accent hover:text-foreground"
              >
                <FileText className="size-3 shrink-0 text-muted-foreground/60" />
                <span className="truncate">{document.title}</span>
              </Link>
            ))
          )}

          <div className="mb-1 mt-5 flex h-6 items-center justify-between px-1">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Collections
            </span>
            <button
              type="button"
              onClick={() => setCollectionForm({ mode: "create", name: "" })}
              className="grid size-5 place-items-center rounded text-muted-foreground/60 hover:bg-accent hover:text-foreground"
              aria-label="New collection"
            >
              <FolderPlus className="size-3.5" />
            </button>
          </div>
          {collections.length === 0 ? (
            <p className="px-1 pb-1 text-[10.5px] leading-relaxed text-muted-foreground/70">
              Group related documents.
            </p>
          ) : (
            collections.map((collection) => {
              const count = documents.filter(
                (document) => document.collectionId === collection.id,
              ).length;
              return (
                <div
                  key={collection.id}
                  className="group flex h-7 items-center gap-1 rounded-md px-1.5 hover:bg-accent"
                >
                  <Link
                    to={`/?collection=${collection.id}`}
                    className="flex min-w-0 flex-1 items-center gap-2 text-[11.5px] text-foreground/80 hover:text-foreground"
                  >
                    <Folder
                      className="size-3 shrink-0"
                      style={{ color: collection.color }}
                      strokeWidth={1.9}
                    />
                    <span className="truncate">{collection.name}</span>
                  </Link>
                  <span className="figure text-[10px] text-muted-foreground/60">{count}</span>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="grid size-5 place-items-center rounded text-muted-foreground/50 opacity-0 hover:bg-background hover:text-foreground group-hover:opacity-100"
                        aria-label={`Actions for ${collection.name}`}
                      >
                        <MoreHorizontal className="size-3" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-44">
                      <DropdownMenuItem
                        onClick={() =>
                          setCollectionForm({
                            mode: "rename",
                            id: collection.id,
                            name: collection.name,
                          })
                        }
                      >
                        <Pencil />
                        Rename
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => setDeleteCollectionTarget(collection)}
                        className="text-destructive focus:text-destructive"
                      >
                        <Trash2 />
                        Delete collection
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              );
            })
          )}
        </div>
      )}

      {compact && <div className="flex-1" />}

      <div className={cn("border-t border-border/70 p-2.5", compact && "flex flex-col items-center gap-1")}>
        {!compact && (
          <div className="mb-2 px-0.5">
            <div className="flex items-center justify-between text-[10.5px] text-muted-foreground">
              <span>Local storage</span>
              <span className="figure">{usedBytes !== null ? formatBytes(usedBytes) : "—"}</span>
            </div>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-info/80"
                style={{
                  width: `${usedBytes ? Math.min(100, Math.max(2, (usedBytes / (120 * 1024 * 1024)) * 100)) : 2}%`,
                }}
              />
            </div>
            <p className="mt-1.5 text-[10.5px] text-muted-foreground/75">
              {documents.length} {documents.length === 1 ? "document" : "documents"} · {pages}{" "}
              {pages === 1 ? "page" : "pages"}
            </p>
          </div>
        )}
        <div className={cn("flex items-center", compact ? "flex-col gap-1" : "justify-between gap-1")}>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setHelpOpen(true)}
            className="text-muted-foreground"
            aria-label="Quick help"
          >
            <HelpCircle className="size-4" />
          </Button>
          {!compact && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setShortcutsOpen(true)}
              className="text-muted-foreground"
              aria-label="Keyboard shortcuts"
            >
              <Keyboard className="size-4" />
            </Button>
          )}
          <div className={cn("flex items-center gap-1", compact && "flex-col")}>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setCollapsed(!compact)}
              className="text-muted-foreground"
              aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
            >
              {compact ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
            </Button>
          </div>
        </div>
        {!compact && (
          <div className="mt-1 flex items-center justify-between px-0.5 text-[10px] text-muted-foreground/60">
            <span className="figure">v{__APP_VERSION__}</span>
            <span className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-[hsl(var(--success))]" />
              On device
            </span>
          </div>
        )}
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-background">
      <header className="fixed inset-x-0 top-0 z-50 flex h-14 items-center border-b border-border bg-background/85 backdrop-blur-xl">
        <div
          className={cn(
            "hidden shrink-0 items-center border-r border-border px-4 md:flex",
            collapsed ? "w-16 justify-center" : "w-[248px]",
          )}
        >
          <Link to="/" aria-label="Paperforge home">
            {collapsed ? <BrandMark /> : <Brand />}
          </Link>
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-2 px-3 md:px-4">
          <Button
            variant="ghost"
            size="icon-sm"
            className="md:hidden"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation"
          >
            <Menu className="size-4" />
          </Button>
          <div className="hidden min-w-0 flex-1 items-center gap-1.5 text-[11.5px] sm:flex">
            <span className="text-muted-foreground">Workspace</span>
            <ChevronRight className="size-3 text-muted-foreground/40" />
            <span className="truncate font-medium text-foreground">{breadcrumb}</span>
          </div>
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="flex h-8 w-full max-w-[320px] items-center gap-2 rounded-md border border-input bg-card px-2.5 text-left text-[11.5px] text-muted-foreground shadow-[0_1px_1px_rgba(9,9,12,0.03)] transition-colors hover:border-ring/40 hover:text-foreground"
            aria-label="Search documents and commands"
          >
            <Search className="size-3.5 shrink-0" />
            <span className="flex-1 truncate">Search or run a command</span>
            <kbd className="figure hidden shrink-0 rounded border border-border bg-muted/60 px-1 py-px text-[10px] sm:inline">
              ⌘K
            </kbd>
          </button>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              className="sm:hidden"
              onClick={() => setCommandOpen(true)}
              aria-label="Search"
            >
              <Search className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="hidden gap-1.5 text-muted-foreground hover:text-foreground sm:inline-flex"
              onClick={() => openImportDialog(true)}
            >
              <Upload className="size-3.5" />
              Import
            </Button>
            <Button size="sm" className="hidden gap-1.5 sm:inline-flex" onClick={() => openCreateDialog(true)}>
              <Plus className="size-3.5" />
              New
            </Button>
            <div className="mx-1 hidden h-5 w-px bg-border sm:block" />
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground"
              onClick={() => setHelpOpen(true)}
              aria-label="Open help"
            >
              <HelpCircle className="size-4" />
            </Button>
            <ThemeToggle compact />
          </div>
        </div>
      </header>

      <aside
        className={cn(
          "fixed bottom-0 left-0 top-14 z-40 hidden flex-col border-r border-border bg-sidebar transition-[width] duration-200 md:flex",
          collapsed ? "w-16" : "w-[248px]",
        )}
      >
        {sidebarBody(collapsed)}
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-foreground/20 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation"
          />
          <aside className="relative flex h-full w-[280px] flex-col border-r border-border bg-sidebar shadow-2xl animate-in-up">
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-border/60 px-4">
              <Brand />
              <Button variant="ghost" size="icon-sm" onClick={() => setDrawerOpen(false)} aria-label="Close navigation">
                <X className="size-4" />
              </Button>
            </div>
            <div className="flex min-h-0 flex-1 flex-col">{sidebarBody(false)}</div>
          </aside>
        </div>
      )}

      <div className={cn("min-h-screen pt-14 transition-[padding] duration-200", collapsed ? "md:pl-16" : "md:pl-[248px]")}>
        <main id="app-scroll" className="min-h-screen">
          <Outlet />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-background/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden">
        {nav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium",
                  isActive ? "text-primary" : "text-muted-foreground",
                )
              }
            >
              <Icon className="size-4" strokeWidth={1.8} />
              <span>{item.label === "PDF tools" ? "Tools" : item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <CollectionDialog state={collectionForm} onClose={() => setCollectionForm(null)} />
      <ConfirmDialog
        open={Boolean(deleteCollectionTarget)}
        onOpenChange={(open) => !open && setDeleteCollectionTarget(null)}
        title="Delete this collection?"
        description={
          deleteCollectionTarget
            ? `“${deleteCollectionTarget.name}” will be removed. Its documents stay in the library and are not deleted.`
            : ""
        }
        confirmLabel="Delete collection"
        destructive
        onConfirm={async () => {
          if (!deleteCollectionTarget) return;
          try {
            await deleteCollection(deleteCollectionTarget.id);
            toast.success("Collection deleted");
          } catch {
            toast.error("The collection could not be deleted.");
          } finally {
            setDeleteCollectionTarget(null);
          }
        }}
      />
    </div>
  );
}
