# pdf-pin-editor

> Working title — final npm name TBD before first publish.

React components for viewing PDFs and pinning images (still and 360°) to locations on their pages.

## Install

```bash
npm install pdf-pin-editor react react-dom
```

## Quick start

```tsx
import { PlanAndPictureEditor } from 'pdf-pin-editor';
import 'pdf-pin-editor/style.css';

<PlanAndPictureEditor
  pdf="/plans/house.pdf"                       // Blob or URL
  pages={[{ pageNumber: 1, pageName: 'Floor Plan' }]}
  stillImages={[{ id: '1', url: '/photos/kitchen.jpg' }]}
  images360={[{ id: '2', url: '/photos/pano.jpg' }]}
  initialPins={{ 1: [] }}
  mode="edit"                                  // or "view"
  render360={(src) => <MyPanoViewer image={src} />} // optional; <img> fallback
  onChange={({ pins }) => save(pins)}
/>
```

## Building blocks

`PdfViewer`, `TabbedCarousel`, `PinModal`, `EditableHeading`, `ImageTypeSelector`,
`PdfPageSelect`, `LoadingSpinner`, and the `usePdfDocument` hook are exported
individually for custom layouts.

## PDF worker

The pdfjs worker must be configured before rendering any PDF component:

```ts
import { setPdfWorkerSrc } from 'pdf-pin-editor';
setPdfWorkerSrc(new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString());
```

Call this once at app startup (e.g. in `main.tsx`). The `new URL(...)` pattern
is resolved by your bundler (Vite, webpack 5) and keeps the worker out of the
library bundle.

## Types

`Pin { id, x, y, page, type: 'still' | '360', imageUrl }` — `x`/`y` are
normalized 0–1 relative to the page. See exported types for the rest.

## Development

```bash
npm install
npm test                 # vitest
npm run playground:sample && npm run playground   # local demo app
npm run build            # dist/
```
