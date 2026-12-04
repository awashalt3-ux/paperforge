import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  Compass,
  Database,
  Download,
  HardDrive,
  Loader2,
  Monitor,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { useOnboardingStore } from "@/components/common/OnboardingTour";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { useDocumentStore } from "@/store/documentStore";
import {
  usePreferencesStore,
  applyTheme,
  type DefaultPageSize,
  type ThemeMode,
} from "@/store/preferencesStore";
import { clearAllData, db } from "@/db/database";
import { exportLibraryFile, importLibraryFile } from "@/services/projects";
import { cn, formatBytes } from "@/lib/utils";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";

const SETTINGS_SECTIONS = [
  { id: "appearance", label: "Appearance" },
  { id: "documents", label: "New documents" },
  { id: "editor", label: "Editor" },
  { id: "storage", label: "Local data" },
  { id: "backup", label: "Backup & restore" },
  { id: "about", label: "About" },
];

const themeOptions: { value: ThemeMode; label: string; description: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", description: "Neutral paper", icon: Sun },
  { value: "dark", label: "Dark", description: "Graphite", icon: Moon },
  { value: "system", label: "System", description: "Match device", icon: Monitor },
];

function SettingsSection({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-20 rounded-lg border border-border bg-card p-4 sm:p-5"
    >
      <div className="mb-4">
        <h2 className="text-[13px] font-semibold tracking-[-0.01em]">{title}</h2>
        {description && (
          <p className="mt-1 max-w-xl text-[11.5px] leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {children}
    </section>
  );
}

function SettingRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-6 border-b border-border/55 py-3.5 last:border-b-0 last:pb-0 first:pt-0">
      <div className="min-w-0">
        <p className="text-[12px] font-medium">{label}</p>
        {description && (
          <p className="mt-0.5 text-[10.5px] leading-relaxed text-muted-foreground">{description}</p>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export function SettingsPage() {
  useDocumentTitle("Settings");
  const preferences = usePreferencesStore();
  const documents = useDocumentStore((state) => state.documents);
  const trashedDocuments = useDocumentStore((state) => state.trashedDocuments);
  const refreshDocuments = useDocumentStore((state) => state.refreshDocuments);
  const resetOnboarding = useOnboardingStore((state) => state.reset);
  const onboardingCompleted = useOnboardingStore((state) => state.completed);
  const [assetBytes, setAssetBytes] = useState(0);
  const [assetCount, setAssetCount] = useState(0);
  const [quota, setQuota] = useState<{ usage: number; quota: number } | null>(null);
  const [loadingStorage, setLoadingStorage] = useState(true);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [emptyTrashOpen, setEmptyTrashOpen] = useState(false);
  const [exportingLibrary, setExportingLibrary] = useState(false);
  const [importingLibrary, setImportingLibrary] = useState(false);
  const libraryInputRef = useRef<HTMLInputElement>(null);

  const loadStorage = async () => {
    setLoadingStorage(true);
    try {
      const assets = await db.pdfAssets.toArray();
      setAssetCount(assets.length);
      setAssetBytes(assets.reduce((total, asset) => total + asset.bytes.byteLength, 0));
      if (navigator.storage?.estimate) {
        const estimate = await navigator.storage.estimate();
        setQuota({ usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 });
      }
    } catch {
      setQuota(null);
    } finally {
      setLoadingStorage(false);
    }
  };

  useEffect(() => {
    void loadStorage();
  }, [documents.length]);

  const setTheme = (theme: ThemeMode) => {
    preferences.setTheme(theme);
    applyTheme(theme);
  };

  const handleClear = async () => {
    setClearing(true);
    try {
      await clearAllData();
      useDocumentStore.setState({
        activeDocument: null,
        historyPast: [],
        historyFuture: [],
        documents: [],
        trashedDocuments: [],
        collections: [],
        saveStatus: "idle",
        lastSavedAt: null,
      });
      await refreshDocuments();
      toast.success("All local documents were removed");
      setClearOpen(false);
      void loadStorage();
    } catch {
      toast.error("The local database could not be cleared.");
    } finally {
      setClearing(false);
    }
  };

  const handleEmptyTrash = async () => {
    setClearing(true);
    try {
      const removed = await useDocumentStore.getState().emptyTrash();
      toast.success(
        removed > 0
          ? `${removed} trashed document${removed === 1 ? "" : "s"} removed`
          : "The trash was already empty",
      );
      setEmptyTrashOpen(false);
      void loadStorage();
    } catch {
      toast.error("The trash could not be emptied.");
    } finally {
      setClearing(false);
    }
  };

  const handleExportLibrary = async () => {
    setExportingLibrary(true);
    try {
      const count = await exportLibraryFile();
      toast.success("Library backup saved", {
        description: `${count} document${count === 1 ? "" : "s"} exported with their PDF assets.`,
      });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "The library backup could not be created.",
      );
    } finally {
      setExportingLibrary(false);
    }
  };

  const handleImportLibrary = async (file: File | undefined) => {
    if (!file) return;
    setImportingLibrary(true);
    try {
      const { documents: restored, collections } = await importLibraryFile(file);
      await refreshDocuments();
      void loadStorage();
      toast.success(`${restored} document${restored === 1 ? "" : "s"} restored`, {
        description:
          collections > 0
            ? `${collections} collection${collections === 1 ? "" : "s"} restored too.`
            : "Trashed documents are not part of a backup.",
      });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "This library backup could not be restored.",
      );
    } finally {
      setImportingLibrary(false);
      if (libraryInputRef.current) libraryInputRef.current.value = "";
    }
  };

  const storagePercent =
    quota && quota.quota > 0 ? Math.min(100, (quota.usage / quota.quota) * 100) : 0;

  return (
    <div className="mx-auto w-full max-w-[1180px] px-5 pb-20 pt-7 sm:px-7 lg:px-9">
      <header>
        <h1 className="display text-[27px] leading-none tracking-[-0.04em] sm:text-[30px]">
          Settings
        </h1>
        <p className="mt-2 max-w-xl text-[12px] leading-relaxed text-muted-foreground">
          Appearance, editor behaviour, and the local data kept in this browser.
        </p>
      </header>

      <div className="mt-6 grid gap-5 lg:grid-cols-[150px_minmax(0,1fr)] lg:items-start">
        <nav className="sticky top-20 hidden flex-col gap-0.5 lg:flex" aria-label="Settings sections">
          {SETTINGS_SECTIONS.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className="flex h-7 items-center rounded-md px-2 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
            >
              {section.label}
            </a>
          ))}
        </nav>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px] xl:items-start">
        <div className="space-y-4">
          <SettingsSection
            id="appearance"
            title="Appearance"
            description="A neutral interface around a white page, with one accent colour for selection and focus."
          >
            <div className="grid grid-cols-3 gap-2.5">
              {themeOptions.map((option) => {
                const Icon = option.icon;
                const active = preferences.theme === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setTheme(option.value)}
                    className={cn(
                      "relative flex flex-col items-start gap-3 rounded-lg border p-3.5 text-left transition-all",
                      active
                        ? "border-[hsl(var(--info))]/40 bg-[hsl(var(--info))]/[0.055] shadow-[inset_0_0_0_1px_hsl(var(--primary)/.12)]"
                        : "border-border/70 bg-background/30 hover:border-foreground/15 hover:bg-accent/30",
                    )}
                  >
                    <div className="flex w-full items-center justify-between">
                      <div
                        className={cn(
                          "grid size-8 place-items-center rounded-lg",
                          active
                            ? "bg-[hsl(var(--info))] text-white dark:bg-[hsl(var(--info))] dark:text-background"
                            : "bg-muted/80 text-muted-foreground",
                        )}
                      >
                        <Icon className="size-4" />
                      </div>
                      {active && (
                        <span className="grid size-4 place-items-center rounded-full bg-[hsl(var(--info))] text-white dark:bg-[hsl(var(--info))] dark:text-background">
                          <Check className="size-2.5" />
                        </span>
                      )}
                    </div>
                    <div>
                      <p className="text-[12px] font-medium">{option.label}</p>
                      <p className="mt-0.5 text-[10.5px] text-muted-foreground">{option.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </SettingsSection>

          <SettingsSection
            id="documents"
            title="New documents"
            description="These defaults apply whenever you create a blank PDF."
          >
            <SettingRow label="Default page size" description="A4, A5, or US Letter.">
              <Select
                value={preferences.defaultPageSize}
                onValueChange={(value) =>
                  preferences.setDefaultPageSize(value as DefaultPageSize)
                }
              >
                <SelectTrigger className="w-[150px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="a4">A4 · 210 × 297 mm</SelectItem>
                  <SelectItem value="a5">A5 · 148 × 210 mm</SelectItem>
                  <SelectItem value="letter">Letter · 8.5 × 11 in</SelectItem>
                </SelectContent>
              </Select>
            </SettingRow>
            <SettingRow label="Default orientation" description="Portrait is best for most documents.">
              <div className="flex rounded-lg border border-border/70 bg-muted/40 p-0.5">
                {(["portrait", "landscape"] as const).map((orientation) => (
                  <button
                    key={orientation}
                    type="button"
                    onClick={() => preferences.setDefaultOrientation(orientation)}
                    className={cn(
                      "rounded-md px-3 py-1.5 text-[10.5px] font-medium capitalize transition-colors",
                      preferences.defaultOrientation === orientation
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {orientation}
                  </button>
                ))}
              </div>
            </SettingRow>
          </SettingsSection>

          <SettingsSection
            id="editor"
            title="Editor"
            description="How the canvas behaves while you work."
          >
            <SettingRow
              label="Show grid"
              description="Display a subtle alignment grid on each page."
            >
              <Switch
                checked={preferences.showGrid}
                onCheckedChange={preferences.setShowGrid}
                aria-label="Show grid"
              />
            </SettingRow>
            <SettingRow
              label="Snap to grid"
              description="Align elements to the grid while dragging."
            >
              <Switch
                checked={preferences.snapToGrid}
                onCheckedChange={preferences.setSnapToGrid}
                aria-label="Snap to grid"
              />
            </SettingRow>
            <SettingRow
              label="Grid size"
              description={`${preferences.gridSize} points between grid lines.`}
            >
              <div className="flex w-[172px] items-center gap-3">
                <Slider
                  value={[preferences.gridSize]}
                  onValueChange={([value]) => preferences.setGridSize(value)}
                  min={4}
                  max={40}
                  step={2}
                  aria-label="Grid size"
                />
                <span className="w-7 text-right font-mono text-[10px] text-muted-foreground">
                  {preferences.gridSize}
                </span>
              </div>
            </SettingRow>
            <SettingRow
              label="Autosave"
              description="Save changes to this browser 500 ms after you stop typing."
            >
              <Switch
                checked={preferences.autosave}
                onCheckedChange={preferences.setAutosave}
                aria-label="Autosave"
              />
            </SettingRow>
            <SettingRow
              label="Reduce motion"
              description="Minimise interface transitions and animations."
            >
              <Switch
                checked={preferences.reduceMotion}
                onCheckedChange={preferences.setReduceMotion}
                aria-label="Reduce motion"
              />
            </SettingRow>
          </SettingsSection>

          <SettingsSection
            id="storage"
            title="Local data"
            description="Documents, imported PDF pages and previews stay in this browser. No account and no upload."
          >
            <div className="rounded-lg border border-border/60 bg-muted/20 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="grid size-8 place-items-center rounded-lg bg-card text-muted-foreground shadow-sm ring-1 ring-border/60">
                    <HardDrive className="size-3.5" />
                  </div>
                  <div>
                    <p className="text-[12px] font-medium">Browser storage</p>
                    <p className="text-[10px] text-muted-foreground">
                      {loadingStorage
                        ? "Measuring local data…"
                        : `${documents.length} document${documents.length === 1 ? "" : "s"}${
                            trashedDocuments.length > 0
                              ? ` · ${trashedDocuments.length} in trash`
                              : ""
                          } · ${assetCount} imported file${assetCount === 1 ? "" : "s"}`}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-mono text-[12px] font-medium">{formatBytes(assetBytes)}</p>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    PDF assets
                  </p>
                </div>
              </div>
              {quota && quota.quota > 0 && (
                <div className="mt-4">
                  <div className="h-1.5 overflow-hidden rounded-full bg-border/60">
                    <div
                      className="h-full rounded-full bg-[hsl(var(--info))] transition-[width] duration-500 dark:bg-[hsl(var(--info))]"
                      style={{ width: `${Math.max(1, storagePercent)}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex justify-between text-[10px] text-muted-foreground">
                    <span>{formatBytes(quota.usage)} used by this site</span>
                    <span>{formatBytes(quota.quota)} available</span>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/60 bg-muted/15 px-4 py-3.5">
              <div>
                <p className="text-[12px] font-medium">Trash</p>
                <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                  {trashedDocuments.length === 0
                    ? "Deleted documents appear here for 30 days before they are purged."
                    : `${trashedDocuments.length} document${
                        trashedDocuments.length === 1 ? "" : "s"
                      } can still be restored from the dashboard.`}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => setEmptyTrashOpen(true)}
                disabled={trashedDocuments.length === 0}
              >
                <Trash2 className="size-3.5" />
                Empty trash
              </Button>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/15 bg-destructive/[0.035] px-4 py-3.5">
              <div>
                <p className="text-[12px] font-medium">Delete all local documents</p>
                <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                  Removes every document, trashed item, and imported PDF. Preferences are kept.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="border-destructive/25 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setClearOpen(true)}
                disabled={documents.length === 0 && trashedDocuments.length === 0}
              >
                <Trash2 className="size-3.5" />
                Clear library
              </Button>
            </div>
          </SettingsSection>

          <SettingsSection
            id="backup"
            title="Backup & restore"
            description="Browser storage can be cleared by the browser itself. Keep a portable copy of the whole workspace, or bring one back into this browser."
          >
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/60 bg-muted/15 px-4 py-3.5">
              <div>
                <p className="text-[12px] font-medium">Export the library</p>
                <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                  {documents.length === 0
                    ? "There are no documents to back up yet."
                    : `${documents.length} document${
                        documents.length === 1 ? "" : "s"
                      }, their PDF assets, and your collections in one file. Trashed documents are not included.`}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => void handleExportLibrary()}
                disabled={exportingLibrary || documents.length === 0}
              >
                {exportingLibrary ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Download className="size-3.5" />
                )}
                Export library
              </Button>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/60 bg-muted/15 px-4 py-3.5">
              <div>
                <p className="text-[12px] font-medium">Restore a backup</p>
                <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                  Documents, pages, and collections are added alongside what is already here. Nothing
                  is overwritten.
                </p>
              </div>
              <input
                ref={libraryInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(event) => void handleImportLibrary(event.target.files?.[0])}
              />
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => libraryInputRef.current?.click()}
                disabled={importingLibrary}
              >
                {importingLibrary ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Upload className="size-3.5" />
                )}
                Restore backup
              </Button>
            </div>
          </SettingsSection>
        </div>

        <aside id="about" className="scroll-mt-20 space-y-4 xl:sticky xl:top-20">
          <div className="rounded-lg border border-border/70 bg-card/65 p-4">
            <div className="flex items-center gap-2 text-primary">
              <ShieldCheck className="size-3.5" />
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em]">
                Local-first
              </p>
            </div>
            <p className="mt-2 text-[12px] font-medium">No account. No upload.</p>
            <p className="mt-1 text-[10.5px] leading-relaxed text-muted-foreground">
              PDF reading, rendering, editing and export all happen in this tab. Your files are not
              sent to a server by Paperforge.
            </p>
            <div className="mt-3 flex items-center gap-1.5 border-t border-border/60 pt-2.5 text-[10.5px] text-muted-foreground">
              <Database className="size-3" />
              IndexedDB · paperforge-db
            </div>
          </div>

          <div className="rounded-lg border border-border/70 bg-card/65 p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              Maintenance
            </p>
            <p className="mt-2 text-[12px] font-medium">Reset workspace preferences</p>
            <p className="mt-1 text-[10.5px] leading-relaxed text-muted-foreground">
              Restore the original theme, page defaults, and editor behaviour. Documents are not
              affected.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3 w-full"
              onClick={() => {
                usePreferencesStore.setState({
                  theme: "light",
                  defaultPageSize: "a4",
                  defaultOrientation: "portrait",
                  showGrid: false,
                  showRulers: false,
                  snapToGrid: true,
                  gridSize: 10,
                  autosave: true,
                  reduceMotion: false,
                });
                applyTheme("light");
                toast.success("Preferences reset");
              }}
            >
              <RotateCcw className="size-3.5" />
              Reset preferences
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="mt-1.5 w-full gap-1.5 text-muted-foreground"
              onClick={() => {
                resetOnboarding();
                useOnboardingStore.getState().startTour();
                toast.success("Welcome tour opened", {
                  description: "It walks through the three ways to start a document.",
                });
              }}
            >
              <Compass className="size-3.5" />
              {onboardingCompleted ? "Replay the welcome tour" : "Take the welcome tour"}
            </Button>
          </div>

          <div className="rounded-lg border border-border/70 bg-card/40 p-4 text-[10px] leading-relaxed text-muted-foreground">
            <p className="font-medium text-foreground/80">Export project files</p>
            <p className="mt-1">
              To move a document to another browser, open it and choose{" "}
              <span className="font-medium text-foreground/70">Project file → Export</span>. It
              includes the document and any original PDF pages as one portable file.
            </p>
            <Button variant="link" size="sm" className="mt-1 h-auto p-0 text-[10px]" asChild>
              <Link to="/help">Read the help guide</Link>
            </Button>
          </div>
        </aside>
        </div>
      </div>

      <ConfirmDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title="Delete all local documents?"
        description={`This will permanently remove ${
          documents.length + trashedDocuments.length
        } document${
          documents.length + trashedDocuments.length === 1 ? "" : "s"
        } (including the trash) and every imported PDF from this browser. This cannot be undone.`}
        confirmLabel="Delete everything"
        destructive
        loading={clearing || loadingStorage}
        onConfirm={handleClear}
      />
      <ConfirmDialog
        open={emptyTrashOpen}
        onOpenChange={setEmptyTrashOpen}
        title="Empty the trash?"
        description={`This permanently removes ${trashedDocuments.length} document${
          trashedDocuments.length === 1 ? "" : "s"
        } and any imported PDF pages they use. Restored documents are not affected.`}
        confirmLabel="Empty trash"
        destructive
        loading={clearing}
        onConfirm={handleEmptyTrash}
      />
      {loadingStorage && (
        <div className="pointer-events-none fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-border/70 bg-card/90 px-3 py-1.5 text-[10px] text-muted-foreground shadow-lift backdrop-blur">
          <Loader2 className="size-3 animate-spin" />
          Measuring local storage
        </div>
      )}
    </div>
  );
}
