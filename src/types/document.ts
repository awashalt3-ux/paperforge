export type FontFamily = "Inter" | "Helvetica" | "Times New Roman" | "Courier New";

export type TextAlign = "left" | "center" | "right";
export type TextRole = "heading" | "subheading" | "body" | "caption";
export type ImageRole = "image" | "logo" | "signature";
export type ShapeKind = "rectangle" | "ellipse" | "line";
export type ShapePurpose = "shape" | "highlight";

export interface ElementBase {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  locked: boolean;
  visible: boolean;
  name?: string;
}

export interface TextElement extends ElementBase {
  type: "text";
  text: string;
  role: TextRole;
  fontFamily: FontFamily;
  fontSize: number;
  fontWeight: number;
  italic: boolean;
  underline: boolean;
  color: string;
  align: TextAlign;
  lineHeight: number;
  letterSpacing: number;
  backgroundColor?: string;
  padding: number;
}

export interface ImageElement extends ElementBase {
  type: "image";
  role: ImageRole;
  src: string;
  fit: "contain" | "cover" | "fill";
  cornerRadius: number;
  alt?: string;
}

export interface ShapeElement extends ElementBase {
  type: "shape";
  shape: ShapeKind;
  purpose: ShapePurpose;
  fill: string;
  stroke: string;
  strokeWidth: number;
  cornerRadius: number;
  dash?: number[];
}

export interface TableElement extends ElementBase {
  type: "table";
  rows: string[][];
  headerRow: boolean;
  fontFamily: FontFamily;
  fontSize: number;
  color: string;
  headerColor: string;
  headerBackground: string;
  borderColor: string;
  borderWidth: number;
  cellPadding: number;
  rowHeights?: number[];
  columnWeights?: number[];
}

export type PaperElement = TextElement | ImageElement | ShapeElement | TableElement;
export type ElementType = PaperElement["type"];

export interface PageSourceRef {
  assetId: string;
  pageIndex: number;
  /** Additional rotation applied on top of the source page rotation. */
  rotationOffset?: number;
  originalName?: string;
}

export interface PaperPage {
  id: string;
  width: number;
  height: number;
  background: string;
  elements: PaperElement[];
  source?: PageSourceRef;
}

export interface PdfMetadata {
  title: string;
  author: string;
  subject: string;
  keywords: string[];
  creator: string;
}

export type HeaderFooterAlign = "left" | "center" | "right";

export interface HeaderFooterSlot {
  enabled: boolean;
  text: string;
  align: HeaderFooterAlign;
}

export interface DocumentHeaderFooter {
  enabled: boolean;
  /** Distance from the page edge, in points. */
  margin: number;
  fontSize: number;
  color: string;
  showOnFirstPage: boolean;
  header: HeaderFooterSlot;
  footer: HeaderFooterSlot;
}

export interface DocumentCollection {
  id: string;
  name: string;
  color: string;
  createdAt: number;
  updatedAt: number;
}

export type VersionReason = "manual" | "autosave" | "export" | "import" | "restore";

export interface DocumentVersion {
  id: string;
  documentId: string;
  createdAt: number;
  reason: VersionReason;
  label?: string;
  pageCount: number;
  /** Document JSON, present only on versions written before compression. */
  snapshot?: PaperDocument;
  /** gzip-compressed, base64-encoded document JSON. */
  payload?: string;
  /** Size of the stored payload in bytes, for the history list. */
  sizeBytes?: number;
}

export interface PaperDocument {
  id: string;
  title: string;
  pages: PaperPage[];
  createdAt: number;
  updatedAt: number;
  /**
   * Token rewritten on every content save. Two tabs compare it before writing
   * so a newer revision is never silently overwritten.
   */
  revision?: string;
  thumbnail?: string;
  templateId?: string;
  /** Set when the document is in the trash. Missing on active documents. */
  deletedAt?: number;
  /** Workspace organisation. Optional for documents created before v2. */
  favorite?: boolean;
  collectionId?: string | null;
  tags?: string[];
  headerFooter?: DocumentHeaderFooter;
  metadata: PdfMetadata;
}

export interface DocumentSummary {
  id: string;
  title: string;
  pageCount: number;
  createdAt: number;
  updatedAt: number;
  thumbnail?: string;
  templateId?: string;
  /** Set when the document sits in the trash. Documents in the trash are not listed by default. */
  deletedAt?: number;
  favorite?: boolean;
  collectionId?: string | null;
  tags?: string[];
}

export type EditorTool =
  | "select"
  | "text"
  | "image"
  | "shape"
  | "table"
  | "highlight"
  | "signature";

export interface StoredPdfAsset {
  id: string;
  documentId: string;
  name: string;
  mimeType: string;
  bytes: ArrayBuffer;
  pageCount: number;
  createdAt: number;
}

export interface ProjectAsset {
  id: string;
  name: string;
  mimeType: string;
  pageCount: number;
  data: string; // base64
}

export interface ProjectFile {
  format: "paperforge-project";
  version: 1;
  exportedAt: number;
  document: PaperDocument;
  assets: ProjectAsset[];
}

/** One document plus the PDF assets it references, as stored in a library backup. */
export interface LibraryDocumentEntry {
  document: PaperDocument;
  assets: ProjectAsset[];
}

/**
 * A whole-workspace backup: every active document, its assets, and the
 * collections that file them. Trashed documents are left out deliberately.
 */
export interface LibraryFile {
  format: "paperforge-library";
  version: 1;
  exportedAt: number;
  collections: DocumentCollection[];
  documents: LibraryDocumentEntry[];
}
