import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, FileText, Home, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { DESTINATIONS } from "@/lib/navigation";
import { useDocumentStore } from "@/store/documentStore";
import { useUIStore } from "@/store/uiStore";
import { formatRelativeDate } from "@/lib/utils";

export function NotFoundPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const initialize = useDocumentStore((state) => state.initialize);
  const documents = useDocumentStore((state) => state.documents);
  const setCommandOpen = useUIStore((state) => state.setCommandOpen);
  const [query, setQuery] = useState("");

  useDocumentTitle("Page not found");

  useEffect(() => {
    void initialize();
  }, [initialize]);

  const matches = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return [];
    return documents
      .filter((document) => document.title.toLowerCase().includes(term))
      .slice(0, 4);
  }, [documents, query]);

  const recent = documents.slice(0, 3);
  const requestedPath = `${location.pathname}${location.search}`;

  return (
    <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] w-full max-w-[760px] flex-col justify-center px-5 pb-24 pt-10 sm:px-7">
      <div className="rounded-lg border border-border/70 bg-card p-6 sm:p-8">
        <p className="font-mono text-[11px] text-muted-foreground">404</p>
        <h1 className="display mt-2 text-[26px] leading-none tracking-[-0.04em]">Page not found</h1>
        <p className="mt-1.5 max-w-md text-[12px] leading-relaxed text-muted-foreground">
          The address <code className="rounded bg-muted px-1 py-0.5 text-[10.5px]">{requestedPath}</code>{" "}
          does not match a document, template or tool. Your documents are still on this device.
        </p>

        <div className="relative mt-5">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground/60" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search your documents"
            aria-label="Search your documents"
            className="h-8 w-full rounded-md border border-input bg-card pl-8 pr-3 text-[12px] outline-none focus:ring-2 focus:ring-ring/30"
          />
        </div>
        {query.trim() && (
          <div className="mt-1.5 overflow-hidden rounded-md border border-border bg-card">
            {matches.length > 0 ? (
              matches.map((document) => (
                <button
                  key={document.id}
                  type="button"
                  onClick={() => navigate(`/editor/${document.id}`)}
                  className="flex w-full items-center gap-2 px-2.5 py-2 text-left hover:bg-accent/70"
                >
                  <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate text-[11.5px]">{document.title}</span>
                  <span className="shrink-0 text-[10.5px] text-muted-foreground">
                    {formatRelativeDate(document.updatedAt)}
                  </span>
                </button>
              ))
            ) : (
              <p className="px-2.5 py-2 text-[11px] text-muted-foreground">
                No document named “{query.trim()}”.
              </p>
            )}
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          <Button asChild size="sm">
            <Link to="/">
              <Home className="size-3.5" />
              Back to workspace
            </Link>
          </Button>
          <Button variant="outline" size="sm" onClick={() => setCommandOpen(true)}>
            <Search className="size-3.5" />
            Search everything
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/help">
              <ArrowLeft className="size-3.5" />
              Help
            </Link>
          </Button>
        </div>
      </div>

      {recent.length > 0 && (
        <section className="mt-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
            Continue
          </p>
          <div className="mt-2 space-y-1">
            {recent.map((document) => (
              <Link
                key={document.id}
                to={`/editor/${document.id}`}
                className="group flex items-center gap-2 rounded-md border border-border/60 bg-card/60 px-2.5 py-2 hover:border-foreground/20"
              >
                <FileText className="size-3.5 text-muted-foreground/60" />
                <span className="min-w-0 flex-1 truncate text-[11.5px]">{document.title}</span>
                <ArrowRight className="size-3 text-muted-foreground/40 transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        </section>
      )}

      <nav className="mt-5 grid gap-2 sm:grid-cols-2" aria-label="Destinations">
        {DESTINATIONS.map((destination) => {
          const Icon = destination.icon;
          return (
            <Link
              key={destination.to}
              to={destination.to}
              className="flex items-center gap-2.5 rounded-md border border-border/60 bg-card/50 px-3 py-2 text-[11.5px] text-foreground/80 hover:border-foreground/20 hover:text-foreground"
            >
              <Icon className="size-3.5 text-muted-foreground" />
              {destination.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
