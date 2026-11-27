import { describe, expect, it } from "vitest";
import {
  defaultHeaderFooter,
  formatHeaderFooterDate,
  resolveHeaderFooterText,
  visibleHeaderFooterLines,
} from "@/utils/headerFooter";

const context = {
  document: { title: "Quarterly report" },
  pageIndex: 1,
  pageCount: 4,
  date: new Date("2026-03-09T12:00:00Z"),
};

describe("header/footer tokens", () => {
  it("resolves page, total, title and date", () => {
    expect(resolveHeaderFooterText("{page}/{pages} — {title} — {date}", context)).toBe(
      `2/4 — Quarterly report — ${formatHeaderFooterDate(context.date)}`,
    );
  });

  it("leaves unknown braces alone", () => {
    expect(resolveHeaderFooterText("{company} {page}", context)).toBe("{company} 2");
  });
});

describe("header/footer visibility", () => {
  it("hides the first page when requested", () => {
    const settings = {
      ...defaultHeaderFooter(),
      enabled: true,
      showOnFirstPage: false,
    };
    expect(visibleHeaderFooterLines(settings, { ...context, pageIndex: 0 })).toHaveLength(0);
    expect(visibleHeaderFooterLines(settings, context).length).toBeGreaterThan(0);
  });

  it("returns one line per enabled slot", () => {
    const settings = {
      ...defaultHeaderFooter(),
      enabled: true,
      showOnFirstPage: true,
      header: { enabled: true, text: "{title}", align: "left" as const },
      footer: { enabled: true, text: "{page}", align: "right" as const },
    };
    const lines = visibleHeaderFooterLines(settings, context);
    expect(lines).toHaveLength(2);
    expect(lines[1]?.align).toBe("right");
    expect(lines[1]?.y).toBeLessThan(0);
  });
});
