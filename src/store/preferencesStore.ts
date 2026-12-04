import { create } from "zustand";
import { persist } from "zustand/middleware";

export type ThemeMode = "light" | "dark" | "system";
export type DefaultPageSize = "a4" | "a5" | "letter";

/** How many drawn signatures are kept for reuse. */
export const MAX_SIGNATURES = 6;

interface PreferencesState {
  theme: ThemeMode;
  defaultPageSize: DefaultPageSize;
  defaultOrientation: "portrait" | "landscape";
  showGrid: boolean;
  showRulers: boolean;
  snapToGrid: boolean;
  gridSize: number;
  autosave: boolean;
  reduceMotion: boolean;
  /** Drawn signatures (PNG data URLs) kept on this device for reuse. */
  signatures: string[];
  setTheme: (theme: ThemeMode) => void;
  setDefaultPageSize: (size: DefaultPageSize) => void;
  setDefaultOrientation: (orientation: "portrait" | "landscape") => void;
  setShowGrid: (value: boolean) => void;
  setShowRulers: (value: boolean) => void;
  setSnapToGrid: (value: boolean) => void;
  setGridSize: (value: number) => void;
  setAutosave: (value: boolean) => void;
  setReduceMotion: (value: boolean) => void;
  addSignature: (dataUrl: string) => void;
  removeSignature: (dataUrl: string) => void;
}

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      theme: "light",
      defaultPageSize: "a4",
      defaultOrientation: "portrait",
      showGrid: false,
      showRulers: false,
      snapToGrid: true,
      gridSize: 10,
      autosave: true,
      reduceMotion: false,
      signatures: [],
      setTheme: (theme) => set({ theme }),
      setDefaultPageSize: (defaultPageSize) => set({ defaultPageSize }),
      setDefaultOrientation: (defaultOrientation) => set({ defaultOrientation }),
      setShowGrid: (showGrid) => set({ showGrid }),
      setShowRulers: (showRulers) => set({ showRulers }),
      setSnapToGrid: (snapToGrid) => set({ snapToGrid }),
      setGridSize: (gridSize) => set({ gridSize }),
      setAutosave: (autosave) => set({ autosave }),
      setReduceMotion: (reduceMotion) => set({ reduceMotion }),
      addSignature: (dataUrl) =>
        set((state) => {
          if (!dataUrl || state.signatures.includes(dataUrl)) return state;
          return { signatures: [dataUrl, ...state.signatures].slice(0, MAX_SIGNATURES) };
        }),
      removeSignature: (dataUrl) =>
        set((state) => ({
          signatures: state.signatures.filter((item) => item !== dataUrl),
        })),
    }),
    { name: "paperforge-preferences", version: 1 },
  ),
);

export function resolveTheme(mode: ThemeMode): "light" | "dark" {
  if (mode === "system") {
    return typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  return mode;
}

export function applyTheme(mode: ThemeMode): void {
  if (typeof document === "undefined") return;
  const resolved = resolveTheme(mode);
  document.documentElement.classList.toggle("dark", resolved === "dark");
  document.documentElement.classList.toggle("light", resolved === "light");
  document.documentElement.style.colorScheme = resolved;
}
