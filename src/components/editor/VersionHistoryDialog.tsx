import { useCallback, useEffect, useState } from "react";
import { History, Loader2, RotateCcw, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { DocumentVersion } from "@/types/document";
import {
  listDocumentVersions,
  recordVersion,
  removeVersion,
  restoreDocumentVersion,
} from "@/services/versioning";
import { useDocumentStore } from "@/store/documentStore";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatBytes } from "@/lib/utils";

const REASON_LABEL: Record<DocumentVersion["reason"], string> = {
  manual: "Checkpoint",
  autosave: "Autosave",
  export: "Before export",
  import: "Before import",
  restore: "Before restore",
};

function formatStamp(timestamp: number): string {
  return new Date(timestamp).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function VersionHistoryDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const document = useDocumentStore((state) => state.activeDocument);
  const replaceActiveDocument = useDocumentStore((state) => state.replaceActiveDocument);
  const [versions, setVersions] = useState<DocumentVersion[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    if (!document) return;
    setLoading(true);
    try {
      setVersions(await listDocumentVersions(document.id));
    } catch {
      toast.error("The local history could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [document]);

  useEffect(() => {
    if (!open) return;
    void refresh();
  }, [open, refresh]);

  if (!document) return null;

  const saveCheckpoint = async () => {
    setSaving(true);
    try {
      await useDocumentStore.getState().saveNow();
      await recordVersion(document, "manual", "Manual checkpoint");
      toast.success("Version saved");
      await refresh();
    } catch {
      toast.error("The version could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  const restore = async (version: DocumentVersion) => {
    setBusyId(version.id);
    try {
      await useDocumentStore.getState().saveNow();
      const restored = await restoreDocumentVersion(version.id);
      if (!restored) throw new Error("missing");
      replaceActiveDocument(restored);
      toast.success("Version restored", {
        description: "The previous state was kept in the history.",
      });
      onOpenChange(false);
    } catch {
      toast.error("This version could not be restored.");
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (version: DocumentVersion) => {
    setBusyId(version.id);
    try {
      await removeVersion(version.id);
      setVersions((current) => current.filter((item) => item.id !== version.id));
      toast.success("Version deleted");
    } catch {
      toast.error("This version could not be deleted.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-[620px] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="size-4 text-primary" />
            Version history
          </DialogTitle>
          <DialogDescription>
            {versions.length} local snapshot{versions.length === 1 ? "" : "s"} · capped at 25 per
            document. Nothing is uploaded.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-sunken/60 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2 text-[11px] text-muted-foreground">
            <Save className="size-3.5 shrink-0" />
            <span className="truncate">Save a checkpoint before a risky change.</span>
          </div>
          <Button size="sm" onClick={() => void saveCheckpoint()} disabled={saving}>
            {saving ? <Loader2 className="animate-spin" /> : <Save />}
            Save checkpoint
          </Button>
        </div>

        <div className="min-h-0 max-h-[52vh] overflow-y-auto pr-1">
          {loading ? (
            <div className="grid place-items-center py-12 text-muted-foreground">
              <Loader2 className="size-5 animate-spin" />
            </div>
          ) : versions.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border px-4 py-10 text-center">
              <History className="mx-auto size-5 text-muted-foreground/50" />
              <p className="mt-3 text-[12px] font-medium">No versions yet.</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                An automatic snapshot is created every three minutes of editing.
              </p>
            </div>
          ) : (
            <ol className="relative space-y-1 py-1">
              {versions.map((version, index) => (
                <li
                  key={version.id}
                  className="group relative flex gap-3 rounded-md px-2 py-2 transition-colors hover:bg-accent/40"
                >
                  <div className="relative flex w-4 shrink-0 justify-center">
                    <span className="mt-1 size-2 rounded-full bg-primary/70 ring-4 ring-background" />
                    {index < versions.length - 1 && (
                      <span className="absolute top-3 h-full w-px bg-border" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <p className="text-[12px] font-medium">{REASON_LABEL[version.reason]}</p>
                      <span className="text-[10px] text-muted-foreground">
                        {formatStamp(version.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                      {version.label ? `${version.label} · ` : ""}
                      {version.pageCount} page{version.pageCount === 1 ? "" : "s"} ·{" "}
                      {formatBytes(JSON.stringify(version.snapshot).length)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1 opacity-80 transition-opacity group-hover:opacity-100">
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => void restore(version)}
                      disabled={busyId === version.id}
                    >
                      {busyId === version.id ? (
                        <Loader2 className="animate-spin" />
                      ) : (
                        <RotateCcw />
                      )}
                      Restore
                    </Button>
                    <Button
                      size="icon-xs"
                      variant="ghost"
                      onClick={() => void remove(version)}
                      disabled={busyId === version.id}
                      aria-label="Delete this version"
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
