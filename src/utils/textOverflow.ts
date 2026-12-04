import Konva from "konva";
import type { TextElement } from "@/types/document";
import { cssFontFamily } from "@/utils/elementDefaults";

/** The parts of a text element that decide how tall its wrapped text is. */
export type MeasurableText = Pick<
  TextElement,
  | "text"
  | "width"
  | "padding"
  | "fontFamily"
  | "fontSize"
  | "fontWeight"
  | "italic"
  | "lineHeight"
  | "letterSpacing"
>;

const CACHE_LIMIT = 400;
const cache = new Map<string, number>();

function layoutKey(element: MeasurableText): string {
  return [
    element.text,
    element.width,
    element.padding,
    element.fontFamily,
    element.fontSize,
    element.fontWeight,
    element.italic ? "italic" : "roman",
    element.lineHeight,
    element.letterSpacing,
  ].join("\u0000");
}

/**
 * Height the text needs when wrapped inside its frame, in points.
 *
 * Measured with a throwaway Konva text node so the answer comes from the same
 * engine that draws the page: a box that fits here is a box that fits on the
 * canvas and in the exported PDF, which clips at the same frame.
 */
export function measureTextHeight(element: MeasurableText): number {
  const key = layoutKey(element);
  const cached = cache.get(key);
  if (cached !== undefined) return cached;

  const node = new Konva.Text({
    text: element.text,
    width: Math.max(1, element.width),
    padding: Math.max(0, element.padding),
    fontFamily: cssFontFamily(element.fontFamily),
    fontSize: element.fontSize,
    fontStyle: `${element.italic ? "italic " : ""}${element.fontWeight}`,
    lineHeight: element.lineHeight,
    letterSpacing: element.letterSpacing,
    wrap: "word",
  });
  const needed = node.height();

  if (cache.size >= CACHE_LIMIT) cache.clear();
  cache.set(key, needed);
  return needed;
}

/** Points of text hidden below the frame; 0 when everything fits. */
export function textOverflow(element: TextElement): number {
  return Math.max(0, measureTextHeight(element) - element.height);
}
