export interface DocumentChangeMessage {
  type: "document-changed";
  documentId: string;
  at: number;
}

const CHANNEL_NAME = "paperforge-sync";

type Listener = (message: DocumentChangeMessage) => void;

let channel: BroadcastChannel | null = null;
const listeners = new Set<Listener>();
const lastSent = new Map<string, number>();

function ensureChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") return null;
  if (channel) return channel;
  channel = new BroadcastChannel(CHANNEL_NAME);
  channel.onmessage = (event: MessageEvent<DocumentChangeMessage>) => {
    const message = event.data;
    if (message?.type !== "document-changed") return;
    for (const listener of listeners) listener(message);
  };
  return channel;
}

/**
 * Tell other tabs that a document was written, so their dashboards do not show
 * a stale preview. Saves are frequent during editing, so sends are rate
 * limited per document rather than per save.
 */
export function broadcastDocumentChange(documentId: string, throttleMs = 2000): void {
  const target = ensureChannel();
  if (!target) return;
  const now = Date.now();
  const last = lastSent.get(documentId) ?? 0;
  if (now - last < throttleMs) return;
  lastSent.set(documentId, now);
  target.postMessage({
    type: "document-changed",
    documentId,
    at: now,
  } satisfies DocumentChangeMessage);
}

/** Subscribe to writes from other tabs. Returns an unsubscribe function. */
export function subscribeToDocumentChanges(listener: Listener): () => void {
  ensureChannel();
  listeners.add(listener);
  return () => listeners.delete(listener);
}
