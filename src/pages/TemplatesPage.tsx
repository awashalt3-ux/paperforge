import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Check, Eye, Layers, Loader2, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { PagePreview } from "@/components/pdf/PagePreview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDocumentStore } from "@/store/documentStore";
import { useUIStore } from "@/store/uiStore";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import {
  TEMPLATE_DEFINITIONS,
  getTemplatePreviewPage,
  instantiateTemplate,
  type TemplateDefinition,
} from "@/templates";
import { cn } from "@/lib/utils";

function TemplateThumb({
  template,
  maxWidth = 280,
}: {
  template: TemplateDefinition;
  maxWidth?: number;
}) {
  const page = getTemplatePreviewPage(template.id);
  if (!page) return null;
  const scale = Math.min(maxWidth / page.width, 420 / page.height);
  return (
    <div className="paper-shadow overflow-hidden rounded-[2px] bg-white">
      <PagePreview page={page} width={Math.max(100, page.width * scale)} lazy={false} />
    </div>
  );
}

function TemplateSheetPreview({ template }: { template: TemplateDefinition }) {
  const pages = useMemo(() => instantiateTemplate(template.id)?.pages ?? [], [template.id]);
  const preview = pages.length > 0 ? pages : [getTemplatePreviewPage(template.id)].filter(Boolean);
  return (
    <div className="grid gap-5 rounded-lg bg-muted/40 p-5 sm:grid-cols-2">
      {preview.map((page, index) =>
        page ? (
          <div key={page.id ?? index} className="space-y-1.5">
            <div className="paper-shadow overflow-hidden rounded-sm bg-white">
              <PagePreview page={page} width={340} lazy={false} />
            </div>
            <p className="text-center font-mono text-[9px] text-muted-foreground">
              Page {index + 1}
            </p>
          </div>
        ) : null,
      )}
    </div>
  );
}

export function TemplatesPage() {
  useDocumentTitle("Templates");
  const navigate = useNavigate();
  const createFromDocument = useDocumentStore((state) => state.createFromDocument);
  const openCreateDialog = useUIStore((state) => state.setCreateDialogOpen);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [preview, setPreview] = useState<TemplateDefinition | null>(null);
  const [creatingId, setCreatingId] = useState<string | null>(null);

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(TEMPLATE_DEFINITIONS.map((t) => t.category)))],
    [],
  );

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return TEMPLATE_DEFINITIONS.filter((template) => {
      if (category !== "All" && template.category !== category) return false;
      if (!term) return true;
      return (
        template.title.toLowerCase().includes(term) ||
        template.description.toLowerCase().includes(term) ||
        template.tags.some((tag) => tag.toLowerCase().includes(term))
      );
    });
  }, [category, query]);

  const createFromTemplate = async (template: TemplateDefinition) => {
    setCreatingId(template.id);
    try {
      const document = instantiateTemplate(template.id);
      if (!document) throw new Error("Template unavailable");
      await createFromDocument(document);
      toast.success(`${template.title} created`);
      navigate(`/editor/${document.id}`);
    } catch {
      toast.error("This template could not be created.");
    } finally {
      setCreatingId(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1320px] px-5 pb-20 pt-7 sm:px-7 lg:px-9">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Templates</p>
          <h1 className="display mt-1.5 text-[26px] leading-tight tracking-[-0.03em] sm:text-[30px]">
            Start with a structure
          </h1>
          <p className="mt-1 max-w-xl text-[12px] leading-relaxed text-muted-foreground">
            Editable documents with real typography and page structure. Every text block, image and
            colour can be changed.
          </p>
        </div>
        <Button variant="outline" className="h-8" onClick={() => openCreateDialog(true)}>
          <Plus className="size-4" />
          Blank document
        </Button>
      </header>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1 sm:max-w-[320px]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground/60" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search templates"
            className="h-8 bg-card pl-8 text-[11.5px]"
          />
        </div>
        <span className="ml-auto text-[10.5px] text-muted-foreground">
          {visible.length} template{visible.length === 1 ? "" : "s"}
        </span>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[180px_minmax(0,1fr)] lg:items-start">
        <aside className="lg:sticky lg:top-20">
          <div className="flex gap-1 overflow-x-auto lg:flex-col">
            {categories.map((item) => {
              const count =
                item === "All"
                  ? TEMPLATE_DEFINITIONS.length
                  : TEMPLATE_DEFINITIONS.filter((template) => template.category === item).length;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setCategory(item)}
                  className={cn(
                    "flex h-8 shrink-0 items-center justify-between gap-3 rounded-md px-2.5 text-[11.5px] font-medium transition-colors",
                    category === item
                      ? "bg-secondary text-foreground"
                      : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                  )}
                >
                  <span>{item}</span>
                  <span className="font-mono text-[9px] text-muted-foreground/60">{count}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-4 hidden rounded-lg border border-border/70 bg-card/50 p-3 lg:block">
            <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              Tip
            </p>
            <p className="mt-1 text-[10.5px] leading-relaxed text-muted-foreground">
              Preview every page before choosing. Templates are copied to a new document, so the
              original stays available.
            </p>
          </div>
        </aside>

        <div>
          {visible.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((template) => {
                const page = getTemplatePreviewPage(template.id);
                const landscape = page ? page.width > page.height : false;
                return (
                  <article
                    key={template.id}
                    className="group flex flex-col overflow-hidden rounded-lg border border-border/70 bg-card transition-colors hover:border-foreground/20"
                  >
                    <button
                      type="button"
                      onClick={() => setPreview(template)}
                      className="relative flex h-[250px] items-center justify-center overflow-hidden border-b border-border/60 bg-muted/30 p-6"
                    >
                      <div className="transition-transform duration-200 group-hover:-translate-y-1">
                        <TemplateThumb template={template} maxWidth={landscape ? 250 : 190} />
                      </div>
                      <span className="absolute left-2.5 top-2.5 rounded border border-border/70 bg-card/90 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.07em] text-muted-foreground backdrop-blur">
                        {template.category}
                      </span>
                      <span className="absolute inset-x-0 bottom-0 flex justify-center pb-3 opacity-0 transition-opacity group-hover:opacity-100">
                        <span className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-card/95 px-2.5 text-[10.5px] font-medium shadow-sm backdrop-blur">
                          <Eye className="size-3" />
                          Preview pages
                        </span>
                      </span>
                    </button>
                    <div className="flex flex-1 flex-col p-3">
                      <h2 className="text-[12.5px] font-semibold tracking-[-0.01em]">
                        {template.title}
                      </h2>
                      <p className="mt-1 line-clamp-2 text-[10.5px] leading-relaxed text-muted-foreground">
                        {template.description}
                      </p>
                      <div className="mt-auto flex items-center gap-1.5 pt-3">
                        <Button
                          size="xs"
                          className="flex-1"
                          onClick={() => void createFromTemplate(template)}
                          disabled={creatingId !== null}
                        >
                          {creatingId === template.id ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Plus className="size-3.5" />
                          )}
                          Use template
                        </Button>
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => setPreview(template)}
                          aria-label={`Preview ${template.title}`}
                        >
                          <Eye className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-border/80 bg-card/35 px-6 py-14 text-center">
              <Search className="mx-auto size-5 text-muted-foreground/50" />
              <h2 className="mt-3 text-[14px] font-semibold">No template matches that.</h2>
              <p className="mt-1 text-[11.5px] text-muted-foreground">
                Try another category or clear the search.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setQuery("");
                  setCategory("All");
                }}
              >
                Clear filters
              </Button>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-4 rounded-lg border border-border/60 bg-card/40 px-4 py-3 text-[10.5px] text-muted-foreground">
            {[
              { icon: Check, text: "Vector PDF export" },
              { icon: Layers, text: "Real page structure" },
              { icon: ArrowRight, text: "Fully local" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <span key={item.text} className="flex items-center gap-1.5">
                  <Icon className="size-3.5 text-primary" />
                  {item.text}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      <Dialog open={Boolean(preview)} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent hideClose className="max-h-[92vh] max-w-[900px] overflow-hidden p-0">
          {preview && (
            <div className="flex max-h-[92vh] flex-col">
              <div className="flex items-start justify-between gap-4 border-b border-border/70 px-5 py-4">
                <div>
                  <DialogTitle className="text-[16px] font-semibold tracking-[-0.015em]">
                    {preview.title}
                  </DialogTitle>
                  <DialogDescription className="mt-0.5 text-[11px]">
                    {preview.description}
                  </DialogDescription>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setPreview(null)}
                  aria-label="Close preview"
                >
                  <X className="size-4" />
                </Button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-4">
                <TemplateSheetPreview template={preview} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 px-5 py-3">
                <div className="flex flex-wrap gap-1.5">
                  {preview.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded border border-border/70 bg-muted/40 px-1.5 py-0.5 text-[8.5px] font-medium uppercase tracking-wider text-muted-foreground"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => setPreview(null)}>
                    Close
                  </Button>
                  <Button
                    size="sm"
                    disabled={creatingId !== null}
                    onClick={() => {
                      const target = preview;
                      setPreview(null);
                      void createFromTemplate(target);
                    }}
                  >
                    {creatingId === preview.id ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Plus className="size-3.5" />
                    )}
                    Use this template
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
