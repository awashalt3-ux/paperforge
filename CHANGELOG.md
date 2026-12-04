# Changelog

All notable changes to Paperforge are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses semantic versioning.

## [Unreleased]

### Added

- **Library backup and restore.** Settings → Backup & restore writes every active document, its PDF
  assets, and your collections into one `.paperforge-library.json`, and restores that file into an
  empty or existing workspace. Restores use fresh IDs and de-duplicate titles, so repeating one adds
  copies instead of overwriting work. Trashed documents are not included.
- **Text overflow feedback.** When a text box is shorter than its content, the canvas marks the
  frame with an amber badge and the inspector reports the hidden height with a **Grow box to fit**
  action. Measurement uses the same Konva layout as the canvas, so the warning matches the page and
  the exported PDF, which both clip at the frame.
- **Lint.** `npm run lint` runs ESLint with the classic React hook rules, `jsx-a11y`, and
  `typescript-eslint`; CI runs it before the build.
- **Offline installation.** The production build now emits a service worker that precaches the
  shell, fonts, icons, and the PDF.js worker, so Paperforge opens and works with no connection. The
  manifest ships real PNG and maskable icons, and CI verifies the offline flow against the built app.
- **Cross-tab protection.** Every content save writes a revision token and checks the stored one
  first. A second tab editing the same document now gets a conflict banner and chooses to reload the
  other copy or keep its own; overwriting keeps the other copy in version history. Other tabs refresh
  their dashboard lists through a `BroadcastChannel`.
- **Actionable storage failures.** A full browser storage now explains itself and offers an export
  shortcut, and PDF, project, and library imports check free space before starting.
- **Saved signatures.** Drawn signatures are kept on the device (up to six) and can be inserted
  again from the signature dialog.
- **Compressed version history.** Snapshots are gzip-compressed before storage; the history list
  reports the compressed size. Existing uncompressed snapshots still restore.
- **Tests.** Unit coverage for storage headroom, snapshot encoding, revision conflicts and quota
  errors, and saved signatures; Playwright coverage for offline launch and multi-tab conflicts.

### Changed

- **Interface redesign.** The warm stationery palette was replaced with a neutral precision
  interface: neutral paper/graphite surfaces, hairline borders, 8 px radii, one cobalt accent for
  selection and focus, near-black primary actions, and a single strong call to action per screen.
  Dashboard, templates, tools, settings, the editor chrome, and every dialog were rebuilt around it;
  micro-labels were raised to a legible 10–11 px, section titles switched from all-caps to sentence
  case, and duplicated headings, stats, and CTAs were removed.
- Project imports now de-duplicate titles against the whole workspace ("Invoice (2)") instead of
  checking a document id that had already been regenerated, which never matched.
- Form labels in the text inspector and header/footer settings are associated with their controls.
- Template creation helpers are no longer named `useTemplate`, which misled the hook rules.

### Fixed

- A conflict between two tabs could silently drop one author's changes; content saves now verify the
  stored revision and ask before overwriting.
- Saving with a full browser storage produced the raw DOM error instead of a recovery path.
- The offline shell did not load after installation because cache lookups did not ignore `Vary`,
  which module requests set via their `Origin` header.
- The sidebar storage summary said "1 documents · 1 pages"; counts now agree with their nouns.
- Command palette action icons were all the same document glyph; each action now has its own icon,
  and the palette search field no longer draws a full-width focus ring.
- Page-size and orientation choices in the create dialog showed empty boxes because their glyphs
  used an unsupported `border-current/<alpha>` utility.
- Template cards no longer sit category badges on top of the page preview.
- The welcome card no longer wraps its heading into a narrow column on phones.
- The layers panel empty state pointed at layers "below" it; the inspector now points at the
  layers list above.

### Planned

- Crop pages in bulk.
- Optional French interface alongside the existing English copy.

## [2.0.0] — 2026-11-27

Paperforge 2.0 is the Atelier release: a unified professional interface, a deeper local document
model, and two new PDF tools. It stays local-first, account-free, and compatible with existing
projects.

### Added

- **Favorites, collections, and tags.** Star documents from any card, create and manage collections
  in the sidebar, tag documents in the inspector, filter the library by either, and apply favorite,
  collection, or trash actions to a multi-selection.
- **Local version history.** Manual checkpoints and throttled automatic snapshots (at most one every
  three minutes, 25 per document), with a timeline dialog to restore or delete snapshots. A snapshot
  is taken before restoring or exporting, and version storage is included in the storage gauge.
- **Document header and footer.** Optional global header/footer with `{page}`, `{pages}`, `{title}`,
  and `{date}` tokens; margins, first-page suppression, alignment, size, colour, and None / Minimal /
  Formal presets. Rendered in the canvas, thumbnails, and exported PDFs.
- **Layers panel and selection toolbar.** Real layer list with drag reordering, rename, lock, hide,
  and multi-selection; floating toolbar with bold, italic, underline, alignment, size, colour,
  duplicate, lock, delete, and layer order. Focus mode, rules, and guides are toggleable.
- **Metadata editor and N-up imposition.** Read and write PDF title, author, subject, and keywords;
  place 2, 4, 6, or 9 pages per sheet with page size, orientation, margin, and cut guides. The bench
  now exposes eleven tools.
- **Command palette groups.** Editor actions, favorites, versions, recent documents, destinations,
  tools, and help are grouped in one searchable surface.
- **New workspace surfaces.** Sidebar favorites and collections, dashboard resume row, storage and
  statistics, templates category rail with multi-page preview, sectioned Settings, searchable Help,
  and an English 404 with document recovery.

### Changed

- **Atelier design system.** Graphite and porcelain chrome around a warm paper canvas, forge-teal
  accent, 1 px borders and three shadow levels, 4 px spacing grid, 28/32/36 px controls, 8/12 px
  radii, and 150–220 ms motion with reduced-motion support.
- **Typography.** Inter only for the interface, with JetBrains Mono for figures. Newsreader and its
  webfonts were removed; the base size is 13 px, with 28–40 px display headings.
- **Copy and hierarchy.** Poetic section names were replaced with explicit labels, the dashboard hero
  became a compact workspace header, and privacy messaging moved to Settings and the footer.
- **Navigation.** A 56 px top bar, 248 px collapsible sidebar, mobile drawer and bottom navigation,
  breadcrumbs, and a consistent create/import flow.
- **Editor chrome.** Document bar with editable title and save state, Pages / Layers sidebar,
  Style / Document inspector, status bar, and contextual selection toolbar.
- **Performance.** Routes are lazy-loaded behind a shared skeleton, the dashboard stays eager for a
  fast first paint, and unused webfonts were dropped from the bundle.
- **Persistence.** Dexie schema v2 → v3 adds `collections` and `documentVersions`, with a soft
  migration that preserves every existing document; older project files remain importable.

### Fixed

- Clearing all data now also removes collections.
- Document cards expose a stable accessible name instead of concatenating every child label.
- Version pruning removes the oldest snapshots first and keeps the per-document cap.

### Removed

- The Newsreader interface font, decorative gradients, and orphaned marketing animations.

## [1.1.0] — 2026-11-11

### Added

- **Help centre** at `/help` with a searchable guide, a complete shortcut reference, tips, and
  troubleshooting notes. Reachable with `G H` or from the command palette.
- **Welcome tour** that introduces the three ways to start a document. It is opt-in, never blocks
  the workspace, and can be replayed from Settings.
- **Contextual tips** in the dashboard, editor properties panel, template library, and tool bench.
  Dismissals persist locally.
- **Trash with recovery.** Deleting a document now moves it to the trash for 30 days. Documents can
  be restored, deleted permanently, or purged from the dashboard and Settings. Expired items are
  cleaned up on startup.
- **Export images (PNG / JPEG).** Each page is rendered through the PDF engine and rasterized at
  72–288 dpi, with optional ZIP bundling.
- **Print** from the editor (`Ctrl+P`). Pages are rendered and sent to the system print dialog.
- **ZIP download** for multi-file results on the PDF tool bench, instead of N separate downloads.
- **PWA manifest** and self-hosted interface fonts, so the app works fully offline.

### Changed

- Documents in the trash are excluded from the dashboard, palette, and recent list.
- Settings reports trashed documents separately and can empty the trash on its own.
- Shortcut documentation now comes from a single registry shared by the dialog, help page, and the
  command palette.
- The command palette also surfaces the help guide and the shortcuts panel.

### Fixed

- Deleting a document no longer destroys its imported PDF assets before the trash window expires.
- Duplicated documents no longer inherit the trash state or a stale thumbnail.
- **Collapsed sidebar.** Radix `TooltipTrigger` with `asChild` stringified the `NavLink`
  function-form `className`, giving every navigation link every class — including the active state
  and focus ring.
- **Dashboard card menu.** Choosing “Move to trash” also opened the document because the portaled
  menu clicks bubbled to the card's own handler.

## [1.0.0] — 2026-11-01

Initial public version: editor, eight templates, nine PDF tools, portable projects, local-first
persistence, command palette, and a styled 404.
