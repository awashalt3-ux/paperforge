import { useEffect, useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  FileText,
  History,
  Info,
  LayoutTemplate,
  Sparkles,
} from "lucide-react";
import type {
  DocumentHeaderFooter,
  HeaderFooterAlign,
  PaperDocument,
} from "@/types/document";
import {
  defaultHeaderFooter,
  formalHeaderFooter,
  minimalHeaderFooter,
} from "@/utils/headerFooter";
import { getPresetLabel, ptToMm } from "@/utils/pageSizes";
import { useDocumentStore } from "@/store/documentStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { VersionHistoryDialog } from "@/components/editor/VersionHistoryDialog";

function Section({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="border-b border-border/70 px-3.5 py-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[11px] font-semibold tracking-[-0.01em]">{title}</h3>
          {description && (
            <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">{description}</p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function AlignControl({
  value,
  onChange,
  disabled,
}: {
  value: HeaderFooterAlign;
  onChange: (value: HeaderFooterAlign) => void;
  disabled?: boolean;
}) {
  const options: { value: HeaderFooterAlign; icon: typeof AlignLeft; label: string }[] = [
    { value: "left", icon: AlignLeft, label: "Left" },
    { value: "center", icon: AlignCenter, label: "Center" },
    { value: "right", icon: AlignRight, label: "Right" },
  ];
  return (
    <div className="flex rounded-md border border-border bg-sunken/60 p-0.5">
      {options.map((option) => {
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            disabled={disabled}
            onClick={() => onChange(option.value)}
            aria-label={option.label}
            aria-pressed={value === option.value}
            className={cn(
              "grid size-6 place-items-center rounded text-muted-foreground transition-colors",
              value === option.value && "bg-card text-foreground shadow-sm",
              disabled && "opacity-40",
            )}
          >
            <Icon className="size-3" />
          </button>
        );
      })}
    </div>
  );
}

export function DocumentSettings({ document }: { document: PaperDocument }) {
  const updateHeaderFooter = useDocumentStore((state) => state.updateHeaderFooter);
  const setMetadata = useDocumentStore((state) => state.setMetadata);
  const renameActiveDocument = useDocumentStore((state) => state.renameActiveDocument);
  const setTags = useDocumentStore((state) => state.setTags);
  const setCollection = useDocumentStore((state) => state.setCollection);
  const collections = useDocumentStore((state) => state.collections);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [tagsDraft, setTagsDraft] = useState(document.tags?.join(", ") ?? "");

  useEffect(() => {
    setTagsDraft(document.tags?.join(", ") ?? "");
  }, [document.id, document.tags]);

  const commitTags = () => {
    const next = tagsDraft
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
    void setTags(document.id, next);
  };

  const settings: DocumentHeaderFooter = document.headerFooter ?? defaultHeaderFooter();
  const update = (patch: Partial<DocumentHeaderFooter>) => updateHeaderFooter(patch);
  const updateSlot = (
    slot: "header" | "footer",
    patch: Partial<DocumentHeaderFooter["header"]>,
  ) => update({ [slot]: { ...settings[slot], ...patch } } as Partial<DocumentHeaderFooter>);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <Section
        title="Header and footer"
        description="Applied to every page and rendered in the editor and PDF export."
        action={
          <Switch
            checked={settings.enabled}
            onCheckedChange={(enabled) => update({ enabled })}
            aria-label="Enable header and footer"
          />
        }
      >
        <div className={cn("space-y-3", !settings.enabled && "pointer-events-none opacity-45")}>
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { label: "None", icon: FileText, value: null },
              { label: "Minimal", icon: LayoutTemplate, value: "minimal" },
              { label: "Formal", icon: Sparkles, value: "formal" },
            ].map((preset) => {
              const Icon = preset.icon;
              const active =
                preset.value === null
                  ? !settings.enabled
                  : preset.value === "minimal"
                    ? settings.enabled && !settings.header.enabled && settings.footer.align === "center"
                    : settings.enabled && settings.header.enabled && settings.footer.align === "right";
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    if (preset.value === null) update({ enabled: false });
                    if (preset.value === "minimal") update(minimalHeaderFooter());
                    if (preset.value === "formal") update(formalHeaderFooter());
                  }}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-md border border-border bg-card px-2 py-2 text-[10px] font-medium transition-colors",
                    active ? "border-primary/40 text-primary ring-1 ring-primary/15" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-3.5" />
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-[10px] text-muted-foreground">Margin</Label>
              <div className="flex items-center gap-2">
                <Slider
                  value={[settings.margin]}
                  min={18}
                  max={96}
                  step={1}
                  onValueChange={([margin]) => update({ margin })}
                  aria-label="Header and footer margin"
                />
                <span className="w-8 text-right font-mono text-[10.5px] text-muted-foreground">
                  {Math.round(ptToMm(settings.margin))}mm
                </span>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-[10px] text-muted-foreground">Type size</Label>
              <Select
                value={String(settings.fontSize)}
                onValueChange={(value) => update({ fontSize: Number(value) })}
              >
                <SelectTrigger className="h-7 text-[11px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[7, 8, 8.5, 9, 10, 11, 12].map((size) => (
                    <SelectItem key={size} value={String(size)}>
                      {size} pt
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-sunken/40 px-2.5 py-2">
            <label
              htmlFor="header-footer-first-page"
              className="text-[10.5px] text-muted-foreground"
            >
              Show on the first page
            </label>
            <Switch
              id="header-footer-first-page"
              checked={settings.showOnFirstPage}
              onCheckedChange={(showOnFirstPage) => update({ showOnFirstPage })}
            />
          </div>

          {(["header", "footer"] as const).map((slot) => (
            <div key={slot} className="space-y-1.5 rounded-md border border-border bg-sunken/30 p-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  {slot === "header" ? "Header" : "Footer"}
                </span>
                <div className="flex items-center gap-2">
                  <AlignControl
                    value={settings[slot].align}
                    onChange={(align) => updateSlot(slot, { align })}
                    disabled={!settings[slot].enabled}
                  />
                  <Switch
                    checked={settings[slot].enabled}
                    onCheckedChange={(enabled) => updateSlot(slot, { enabled })}
                    aria-label={slot === "header" ? "Enable header" : "Enable footer"}
                  />
                </div>
              </div>
              <Input
                value={settings[slot].text}
                onChange={(event) => updateSlot(slot, { text: event.target.value })}
                placeholder={slot === "header" ? "{title}" : "{page} / {pages}"}
                className="h-7 text-[11px]"
                aria-label={slot === "header" ? "Header text" : "Footer text"}
              />
            </div>
          ))}

          <p className="flex items-start gap-1.5 text-[10.5px] leading-relaxed text-muted-foreground/75">
            <Info className="mt-0.5 size-3 shrink-0" />
            Tokens: <code>{"{page}"}</code> <code>{"{pages}"}</code> <code>{"{title}"}</code>{" "}
            <code>{"{date}"}</code>
          </p>
        </div>
      </Section>

      <Section title="Document details" description="Written into the exported PDF properties.">
        <div className="space-y-2.5">
          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground">Title</Label>
            <Input
              defaultValue={document.title}
              key={`title-${document.id}`}
              onBlur={(event) => {
                const clean = event.currentTarget.value.trim();
                if (clean && clean !== document.title) renameActiveDocument(clean);
                else event.currentTarget.value = document.title;
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur();
              }}
              className="h-7 text-[11.5px]"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground">Author</Label>
            <Input
              defaultValue={document.metadata.author}
              key={`author-${document.id}`}
              onBlur={(event) => setMetadata({ author: event.currentTarget.value.trim() })}
              placeholder="Your name or studio"
              className="h-7 text-[11.5px]"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground">Subject</Label>
            <Input
              defaultValue={document.metadata.subject}
              key={`subject-${document.id}`}
              onBlur={(event) => setMetadata({ subject: event.currentTarget.value.trim() })}
              placeholder="Document subject"
              className="h-7 text-[11.5px]"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground">Collection</Label>
            <Select
              value={document.collectionId ?? "none"}
              onValueChange={(value) =>
                void setCollection(document.id, value === "none" ? null : value)
              }
            >
              <SelectTrigger className="h-7 text-[11px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No collection</SelectItem>
                {collections.map((collection) => (
                  <SelectItem key={collection.id} value={collection.id}>
                    {collection.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="document-tags" className="text-[10px] text-muted-foreground">
              Tags
            </Label>
            <Input
              id="document-tags"
              value={tagsDraft}
              onChange={(event) => setTagsDraft(event.target.value)}
              onBlur={commitTags}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur();
              }}
              placeholder="client, invoice, urgent"
              className="h-7 text-[11.5px]"
            />
            <p className="text-[10px] text-muted-foreground">Separate tags with commas.</p>
          </div>
          <div className="space-y-1">
            <Label className="text-[10px] text-muted-foreground">Keywords</Label>
            <Input
              defaultValue={document.metadata.keywords.join(", ")}
              key={`keywords-${document.id}`}
              onBlur={(event) =>
                setMetadata({
                  keywords: event.currentTarget.value
                    .split(",")
                    .map((keyword) => keyword.trim())
                    .filter(Boolean),
                })
              }
              placeholder="invoice, client, 2026"
              className="h-7 text-[11.5px]"
            />
          </div>
        </div>
      </Section>

      <Section
        title="Document"
        description="Pages, format and local history."
        action={
          <Button size="xs" variant="outline" onClick={() => setVersionsOpen(true)}>
            <History />
            Versions
          </Button>
        }
      >
        <dl className="grid grid-cols-2 gap-2 text-[10.5px]">
          <div className="rounded-md border border-border bg-sunken/40 px-2.5 py-2">
            <dt className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">Pages</dt>
            <dd className="mt-0.5 font-medium tabular-nums">{document.pages.length}</dd>
          </div>
          <div className="rounded-md border border-border bg-sunken/40 px-2.5 py-2">
            <dt className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">Format</dt>
            <dd className="mt-0.5 truncate font-medium">
              {document.pages[0]
                ? getPresetLabel(document.pages[0].width, document.pages[0].height)
                : "—"}
            </dd>
          </div>
          <div className="rounded-md border border-border bg-sunken/40 px-2.5 py-2">
            <dt className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">Created</dt>
            <dd className="mt-0.5 font-medium">
              {new Date(document.createdAt).toLocaleDateString("en-GB")}
            </dd>
          </div>
          <div className="rounded-md border border-border bg-sunken/40 px-2.5 py-2">
            <dt className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">Modified</dt>
            <dd className="mt-0.5 font-medium">
              {new Date(document.updatedAt).toLocaleDateString("en-GB")}
            </dd>
          </div>
        </dl>
      </Section>

      <VersionHistoryDialog open={versionsOpen} onOpenChange={setVersionsOpen} />
    </div>
  );
}
