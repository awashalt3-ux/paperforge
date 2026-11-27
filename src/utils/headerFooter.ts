import type { DocumentHeaderFooter, HeaderFooterAlign, PaperDocument } from "@/types/document";

export interface HeaderFooterContext {
  document: Pick<PaperDocument, "title">;
  pageIndex: number;
  pageCount: number;
  date?: Date;
}

export interface HeaderFooterLine {
  text: string;
  align: HeaderFooterAlign;
  /** Top offset in points, in top-left page coordinates. */
  y: number;
  fontSize: number;
  color: string;
}

const TOKEN_PATTERN = /\{(page|pages|title|date)\}/g;

export function defaultHeaderFooter(): DocumentHeaderFooter {
  return {
    enabled: false,
    margin: 36,
    fontSize: 8.5,
    color: "#5f6b67",
    showOnFirstPage: false,
    header: { enabled: false, text: "{title}", align: "left" },
    footer: { enabled: true, text: "{page} / {pages}", align: "center" },
  };
}

export function minimalHeaderFooter(): DocumentHeaderFooter {
  return {
    ...defaultHeaderFooter(),
    enabled: true,
    header: { enabled: false, text: "{title}", align: "left" },
    footer: { enabled: true, text: "{page} / {pages}", align: "center" },
  };
}

export function formalHeaderFooter(): DocumentHeaderFooter {
  return {
    ...defaultHeaderFooter(),
    enabled: true,
    margin: 44,
    fontSize: 9,
    showOnFirstPage: true,
    header: { enabled: true, text: "{title}", align: "left" },
    footer: { enabled: true, text: "{date}  ·  {page} / {pages}", align: "right" },
  };
}

export function formatHeaderFooterDate(date = new Date()): string {
  return date.toLocaleDateString("en-GB", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/** Replace the supported tokens without touching unknown braces. */
export function resolveHeaderFooterText(text: string, context: HeaderFooterContext): string {
  return text.replace(TOKEN_PATTERN, (_match, token: string) => {
    if (token === "page") return String(context.pageIndex + 1);
    if (token === "pages") return String(context.pageCount);
    if (token === "title") return context.document.title;
    return formatHeaderFooterDate(context.date);
  });
}

export function visibleHeaderFooterLines(
  settings: DocumentHeaderFooter | undefined,
  context: HeaderFooterContext,
): HeaderFooterLine[] {
  if (!settings?.enabled) return [];
  if (!settings.showOnFirstPage && context.pageIndex === 0) return [];
  const lines: HeaderFooterLine[] = [];
  const headerText = resolveHeaderFooterText(settings.header.text, context).trim();
  if (settings.header.enabled && headerText) {
    lines.push({
      text: headerText,
      align: settings.header.align,
      y: settings.margin,
      fontSize: settings.fontSize,
      color: settings.color,
    });
  }
  const footerText = resolveHeaderFooterText(settings.footer.text, context).trim();
  if (settings.footer.enabled && footerText) {
    // The renderer adds the line height so the text sits above the bottom edge.
    lines.push({
      text: footerText,
      align: settings.footer.align,
      y: -settings.margin,
      fontSize: settings.fontSize,
      color: settings.color,
    });
  }
  return lines;
}

/** Horizontal baseline anchor for a line inside a page of `width` points. */
export function headerFooterX(
  align: HeaderFooterAlign,
  width: number,
  margin: number,
  textWidth: number,
): number {
  if (align === "center") return Math.max(margin, (width - textWidth) / 2);
  if (align === "right") return Math.max(margin, width - margin - textWidth);
  return margin;
}
