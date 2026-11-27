import { lazy, Suspense, useEffect } from "react";
import { Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { ErrorBoundary } from "@/components/common/ErrorBoundary";
import { CommandPalette } from "@/components/common/CommandPalette";
import { HelpDialog } from "@/components/common/HelpDialog";
import { OnboardingTour } from "@/components/common/OnboardingTour";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CreateDocumentDialog } from "@/components/pdf/CreateDocumentDialog";
import { ImportPdfDialog } from "@/components/pdf/ImportPdfDialog";
import { AppShell } from "@/components/layout/AppShell";
import { ShortcutsDialog } from "@/components/editor/ShortcutsDialog";
import { DashboardPage } from "@/pages/DashboardPage";
import { applyTheme, usePreferencesStore } from "@/store/preferencesStore";

const TemplatesPage = lazy(() =>
  import("@/pages/TemplatesPage").then((module) => ({ default: module.TemplatesPage })),
);
const SettingsPage = lazy(() =>
  import("@/pages/SettingsPage").then((module) => ({ default: module.SettingsPage })),
);
const ToolsPage = lazy(() =>
  import("@/pages/ToolsPage").then((module) => ({ default: module.ToolsPage })),
);
const HelpPage = lazy(() =>
  import("@/pages/HelpPage").then((module) => ({ default: module.HelpPage })),
);
const EditorPage = lazy(() =>
  import("@/pages/EditorPage").then((module) => ({ default: module.EditorPage })),
);
const NotFoundPage = lazy(() =>
  import("@/pages/NotFoundPage").then((module) => ({ default: module.NotFoundPage })),
);

function PageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1320px] px-5 pb-20 pt-7 sm:px-7 lg:px-9">
      <div className="h-3 w-20 animate-pulse rounded bg-muted" />
      <div className="mt-3 h-8 w-64 animate-pulse rounded bg-muted" />
      <div className="mt-2 h-3 w-80 animate-pulse rounded bg-muted/70" />
      <div className="mt-7 grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="h-20 animate-pulse rounded-lg border border-border/60 bg-card/50"
          />
        ))}
      </div>
      <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="h-56 animate-pulse rounded-lg border border-border/60 bg-card/40"
          />
        ))}
      </div>
    </div>
  );
}

function StudioEffects() {
  const theme = usePreferencesStore((state) => state.theme);
  const reduceMotion = usePreferencesStore((state) => state.reduceMotion);

  useEffect(() => {
    applyTheme(theme);
    if (theme !== "system" || typeof window === "undefined") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [theme]);

  useEffect(() => {
    document.documentElement.classList.toggle("reduce-motion", reduceMotion);
  }, [reduceMotion]);

  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <TooltipProvider delayDuration={260} skipDelayDuration={120}>
        <StudioEffects />
        <Suspense fallback={<PageSkeleton />}>
          <Routes>
            <Route path="/editor/:id" element={<EditorPage />} />
            <Route element={<AppShell />}>
              <Route index element={<DashboardPage />} />
              <Route path="/templates" element={<TemplatesPage />} />
              <Route path="/tools" element={<ToolsPage />} />
              <Route path="/help" element={<HelpPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </Suspense>
        <CreateDocumentDialog />
        <ImportPdfDialog />
        <CommandPalette />
        <HelpDialog />
        <ShortcutsDialog />
        <OnboardingTour />
        <Toaster
          position="bottom-right"
          closeButton
          toastOptions={{
            className:
              "!rounded-lg !border-border !bg-card !text-card-foreground !shadow-lift",
            style: {
              fontFamily: "Inter, system-ui, sans-serif",
              fontSize: "12px",
            },
          }}
        />
      </TooltipProvider>
    </ErrorBoundary>
  );
}
