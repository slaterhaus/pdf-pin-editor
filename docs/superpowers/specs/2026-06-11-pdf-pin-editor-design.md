# Design: PDF Pin Editor Library

**Date:** 2026-06-11
**Status:** Approved (pending final package name)
**Working name:** `pdf-pin-editor` — the final npm package name will be decided before first publish. The directory and package.json name are easy to change; nothing else in this design depends on it.

## Goal

Extract the PlanAndPicture component set from `fazzad-dev/client/src/pages/libs/plan-and-picture` into a standalone, publishable React library: a PDF viewer/editor where users place image "pins" (still and 360° photos) onto locations on PDF pages, with zoom/pan, page selection, a tabbed image carousel, and an image-viewer modal.

All Fazzad-specific concerns stay in the app: routing (react-router-dom), axios endpoints (`REACT_APP_LOCALHOST`), hardcoded S3 URLs, auth helpers, BreadCrumbs, Header, and the save/load data layer.

## Decisions made

| Decision | Choice |
|---|---|
| Library scope | UI core only — no data fetching, no routing |
| Location | New standalone repo at `~/WebstormProjects/pdf-pin-editor` |
| Language | TypeScript (ported during extraction) |
| 360° viewing | Consumer-provided `render360` render prop; no pannellum dependency. Omitted → plain `<img>` fallback |
| Components included | PDF pin editor, tabbed carousel, pin modal, editable heading, page select, image-type selector, loading spinner |
| Components excluded | Page-select modal, PDF list view (stay in fazzad-dev) |
| API shape | High-level `<PlanAndPictureEditor>` plus low-level named exports |

## Public API

```tsx
// High-level (batteries included)
<PlanAndPictureEditor
  pdf={blobOrUrl}              // Blob | string URL — lib fetches if URL
  pages={[{ pageNumber, pageName }]}   // which pages are active
  stillImages={[{ id, url }]}  // generic image model — no S3 .Key shapes
  images360={[{ id, url }]}
  initialPins={pinsByPage}     // { [pageNumber]: Pin[] }
  mode="edit"                  // 'edit' | 'view'
  render360={(src) => <YourPannellum image={src} />}
  onChange={({ pins }) => ...} // fires on any pin add/remove
  onPinAdd={(pin) => ...}
  onPinRemove={(pin) => ...}
/>

// Low-level building blocks
export { PdfViewer, TabbedCarousel, EditableHeading, LoadingSpinner }
export type { Pin, PageInfo, ImageItem /* ... */ }
```

### Types

```ts
interface Pin {
  id: string;
  x: number;            // 0–1 normalized
  y: number;            // 0–1 normalized
  page: number;
  type: 'still' | '360';   // replaces 'STILL_IMAGE' / '360_IMAGE'
  imageUrl: string;         // replaces .img + hardcoded S3 prefix
}

interface PageInfo {
  pageNumber: number;
  pageName?: string;
}

interface ImageItem {
  id: string;
  url: string;
  thumbnailUrl?: string;   // optional; falls back to url
}

type PinsByPage = Record<number, Pin[]>;
```

### State ownership

- The editor owns transient UI state: zoom, pan offset, active tab, selected pin, modal visibility, current page.
- Pin state lives internally, seeded by `initialPins`, surfaced through `onChange` / `onPinAdd` / `onPinRemove`.
- Save/dirty-check logic stays in the consumer. Fazzad feeds `onChange` output to its existing `convertForSaving` / axios hooks.
- Used-image filtering is the consumer's job: the library renders exactly the image lists it is given.

## Extraction map

| Goes into the library | Stays in fazzad-dev |
|---|---|
| `PdfEditorComponent` → `PdfViewer` | `PlanAndPicture.js` page (becomes thin wrapper) |
| `TabbedCarousel`, `EditableHeading`, `ImageTypeSelector`, `PdfPageSelect`, `LoadingSpinner`, pin modal | `usePlanAndPicture`, `useImageFetch`, routing, BreadCrumbs, Header, auth helpers |
| Watch / marker-pin / chevron SVGs, inlined as TSX components | `getSvg`, CRA `ReactComponent` imports |
| Tiny local `debounce` (drops lodash) | `PannablePhoto` / `ThreeSixtyComponent` (passed via `render360`) |
| Lib-local SCSS-module button styles matching the app's look | Global app classes (`button-primary`, `button-m`), S3 URL construction, `usedImages` Set logic |

`viewType` (`'edit' | 'surveyor' | 'pro'`) collapses to `mode: 'edit' | 'view'` inside the library; anything not `'edit'` is read-only rendering.

## Project setup

- **Build:** Vite library mode. Emits ESM + CJS, type declarations via `vite-plugin-dts`, and a single `dist/style.css` compiled from SCSS modules; consumers import it once.
- **Dependencies:** `pdfjs-dist` (regular dependency). Worker configured via `new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url)` so it works in Vite/webpack 5 consumers without CRA-specific handling.
- **Peer dependencies:** `react`, `react-dom` (>=18).
- **Playground:** small Vite app in `playground/` with a sample PDF and images for local development without booting fazzad-dev.

## Testing & verification

- **Vitest + React Testing Library:** pin add/remove and normalized-coordinate logic, tab switching, callback firing, `render360` slot behavior (slot used for 360 pins, `<img>` fallback when omitted), read-only behavior in `view` mode. `pdfjs-dist` mocked in jsdom.
- **Manual verification:** playground against a real PDF.
- **Integration success criterion:** `npm pack` the library, install the tarball into fazzad-dev, rewire `PlanAndPicture.js` to consume it, and confirm the app behaves identically.

## Publishing

- `package.json` with `exports` map (ESM/CJS/types + `./style.css`), `files: ["dist"]`, `prepublishOnly` running build + tests.
- First release `0.1.0`. Scoped vs. unscoped name decided together with the final package name; user runs `npm publish`.

## Out of scope

- Rewiring fazzad-dev to consume the published package (follow-up task after the library is built and verified).
- Page-select modal and PDF list view.
- Any backend/data-layer abstractions.
