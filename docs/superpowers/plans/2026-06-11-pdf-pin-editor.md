# PDF Pin Editor Library Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a standalone, publishable React library (`pdf-pin-editor`, working name) that renders PDFs and lets users place image pins on pages — extracted from fazzad-dev's PlanAndPicture, with all app-specific concerns removed.

**Architecture:** TypeScript + Vite library mode. A high-level `<PlanAndPictureEditor>` owns pin/tab/image state and emits change callbacks; low-level building blocks (`PdfViewer`, `TabbedCarousel`, `EditableHeading`, etc.) are exported individually. 360° viewing is delegated to a consumer-supplied `render360` render prop. Styles are SCSS modules compiled into a single `dist/style.css`.

**Tech Stack:** React 18+ (peer), pdfjs-dist (dependency), Vite 6 library mode, vite-plugin-dts, sass, Vitest + React Testing Library + jsdom.

**Spec:** `docs/superpowers/specs/2026-06-11-pdf-pin-editor-design.md`

**Source being ported (read-only reference):** `/Users/thomasslater/WebstormProjects/fazzad-dev/client/src/pages/libs/plan-and-picture/`

---

## File structure

```
pdf-pin-editor/
├── package.json
├── tsconfig.json
├── vite.config.ts            # lib build + vitest config
├── vitest.setup.ts
├── .gitignore
├── src/
│   ├── index.ts              # public API
│   ├── types.ts              # Pin, PageInfo, ImageItem, PinsByPage, EditorMode, TabType, PinFilter
│   ├── utils/debounce.ts
│   ├── icons/icons.tsx       # WatchIcon, MarkerPinIcon, ChevronLeftIcon, ChevronRightIcon
│   ├── loading-spinner/LoadingSpinner.tsx (+ .module.scss)
│   ├── editable-heading/EditableHeading.tsx (+ .module.scss)
│   ├── image-type-selector/ImageTypeSelector.tsx (+ .module.scss)
│   ├── pdf-page-select/PdfPageSelect.tsx (+ .module.scss)
│   ├── tabbed-carousel/TabbedCarousel.tsx (+ .module.scss)
│   ├── pin-modal/PinModal.tsx (+ .module.scss)
│   ├── pdf-viewer/usePdfDocument.ts
│   ├── pdf-viewer/PdfViewer.tsx (+ .module.scss)
│   └── editor/PlanAndPictureEditor.tsx (+ .module.scss)
│   (tests colocated as *.test.ts(x) next to each file)
└── playground/
    ├── index.html
    ├── vite.config.ts
    ├── main.tsx
    ├── App.tsx
    └── scripts/make-sample.mjs   # generates sample.pdf via pdf-lib (gitignored output)
```

**Data-model translation from fazzad (applies everywhere):**

| fazzad | library |
|---|---|
| `dataType: 'STILL_IMAGE' \| '360_IMAGE'` | `type: 'still' \| '360'` |
| `pin.img` (full S3 URL built from prefix + `.Key`) | `pin.imageUrl` (consumer provides full URL) |
| image objects with `.Key`/`.Size` (S3 shape) | `ImageItem { id, url, thumbnailUrl? }` |
| `viewType: 'edit' \| 'surveyor' \| ...` | `mode: 'edit' \| 'view'` |
| `activeType: 'IMAGE' \| 'STILL_IMAGE' \| '360_IMAGE'` (substring `.match()` filtering) | `PinFilter: 'all' \| 'still' \| '360'` (explicit equality) |
| `lodash.debounce` | local `debounce` util |
| CRA `ReactComponent` SVG imports / `getSvg()` | inline TSX icon components |

**Intentionally not ported:** the `editImage` prop branch in `PdfEditorComponent` (renders a raw image instead of a PDF — unused by the PlanAndPicture page), the dead `transform-component-module_*` CSS classes, the save/dirty-check logic, all axios hooks, breadcrumbs/header/auth.

---

### Task 1: Project scaffold

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.setup.ts`, `.gitignore`, `src/index.ts`, `src/smoke.test.ts`

- [ ] **Step 1: Create `.gitignore`**

```gitignore
node_modules/
dist/
playground/public/sample.pdf
.DS_Store
*.tgz
```

- [ ] **Step 2: Create `package.json`**

The package name is a working title — final name decided before publish.

```json
{
  "name": "pdf-pin-editor",
  "version": "0.1.0",
  "description": "React components for viewing PDFs and pinning images to locations on their pages",
  "license": "MIT",
  "type": "module",
  "files": ["dist"],
  "main": "./dist/index.cjs",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js",
      "require": "./dist/index.cjs"
    },
    "./style.css": "./dist/style.css"
  },
  "sideEffects": ["**/*.css"],
  "scripts": {
    "build": "vite build",
    "test": "vitest run",
    "test:watch": "vitest",
    "playground": "vite --config playground/vite.config.ts",
    "playground:sample": "node playground/scripts/make-sample.mjs",
    "prepublishOnly": "npm test && npm run build"
  },
  "peerDependencies": {
    "react": ">=18",
    "react-dom": ">=18"
  },
  "dependencies": {
    "pdfjs-dist": "^4.5.136"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^6.4.0",
    "@testing-library/react": "^16.0.0",
    "@testing-library/user-event": "^14.5.0",
    "@types/react": "^18.3.0",
    "@types/react-dom": "^18.3.0",
    "@vitejs/plugin-react": "^4.3.0",
    "jsdom": "^25.0.0",
    "pdf-lib": "^1.17.1",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "sass": "^1.77.0",
    "typescript": "^5.5.0",
    "vite": "^6.0.0",
    "vite-plugin-dts": "^4.0.0",
    "vitest": "^2.1.0"
  },
  "keywords": ["react", "pdf", "pins", "annotations", "pdfjs"]
}
```

- [ ] **Step 3: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "noEmit": true,
    "types": ["vite/client", "vitest/globals", "@testing-library/jest-dom"]
  },
  "include": ["src", "vitest.setup.ts"]
}
```

(`vite/client` provides the `*.module.scss` import typings.)

- [ ] **Step 4: Create `vite.config.ts`**

```ts
/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import dts from 'vite-plugin-dts';

export default defineConfig({
  plugins: [
    react(),
    dts({ rollupTypes: true, include: ['src'], exclude: ['src/**/*.test.*'] }),
  ],
  build: {
    lib: {
      entry: 'src/index.ts',
      formats: ['es', 'cjs'],
      fileName: (format) => (format === 'es' ? 'index.js' : 'index.cjs'),
      cssFileName: 'style',
    },
    rollupOptions: {
      external: [
        'react',
        'react-dom',
        'react/jsx-runtime',
        'pdfjs-dist',
        /^pdfjs-dist\//,
      ],
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './vitest.setup.ts',
    css: { modules: { classNameStrategy: 'non-scoped' } },
  },
});
```

- [ ] **Step 5: Create `vitest.setup.ts`**

```ts
import '@testing-library/jest-dom/vitest';
```

- [ ] **Step 6: Create placeholder entry `src/index.ts`**

```ts
export const VERSION = '0.1.0';
```

- [ ] **Step 7: Create smoke test `src/smoke.test.ts`**

```ts
import { VERSION } from './index';

describe('smoke', () => {
  it('runs the test toolchain', () => {
    expect(VERSION).toBe('0.1.0');
  });
});
```

- [ ] **Step 8: Install and verify**

Run: `cd /Users/thomasslater/WebstormProjects/pdf-pin-editor && npm install`
Expected: completes without errors (warnings OK).

Run: `npm test`
Expected: 1 test passes.

Run: `npm run build`
Expected: build succeeds; `dist/index.js`, `dist/index.cjs`, `dist/index.d.ts` exist (no CSS yet — none imported).

- [ ] **Step 9: Commit**

```bash
git add -A && git commit -m "chore: scaffold Vite library build with Vitest toolchain"
```

---

### Task 2: Types and debounce util

**Files:**
- Create: `src/types.ts`, `src/utils/debounce.ts`
- Test: `src/utils/debounce.test.ts`

- [ ] **Step 1: Create `src/types.ts`** (types only — no test file needed; consumed by every later task)

```ts
import type { ReactNode } from 'react';

export type PinType = 'still' | '360';
export type TabType = PinType;
export type PinFilter = 'all' | PinType;
export type EditorMode = 'edit' | 'view';

export interface Pin {
  id: string;
  /** Horizontal position, normalized 0–1 relative to page width */
  x: number;
  /** Vertical position, normalized 0–1 relative to page height */
  y: number;
  page: number;
  type: PinType;
  imageUrl: string;
}

export interface PageInfo {
  pageNumber: number;
  pageName?: string;
}

export interface ImageItem {
  id: string;
  url: string;
  thumbnailUrl?: string;
}

export type PinsByPage = Record<number, Pin[]>;

export type Render360 = (src: string) => ReactNode;
```

- [ ] **Step 2: Write failing test `src/utils/debounce.test.ts`**

```ts
import { debounce } from './debounce';

describe('debounce', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('only invokes the function once after the wait elapses', () => {
    const fn = vi.fn();
    const debounced = debounce(fn, 50);
    debounced();
    debounced();
    debounced();
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(50);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('passes through the latest arguments', () => {
    const fn = vi.fn();
    const debounced = debounce(fn, 50);
    debounced('a');
    debounced('b');
    vi.advanceTimersByTime(50);
    expect(fn).toHaveBeenCalledWith('b');
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test -- debounce`
Expected: FAIL — cannot resolve `./debounce`.

- [ ] **Step 4: Implement `src/utils/debounce.ts`**

```ts
export function debounce<Args extends unknown[]>(
  fn: (...args: Args) => void,
  wait: number,
): (...args: Args) => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: Args) => {
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- debounce`
Expected: PASS (2 tests).

- [ ] **Step 6: Commit**

```bash
git add src/types.ts src/utils/ && git commit -m "feat: add core types and debounce util"
```

---

### Task 3: Icons

**Files:**
- Create: `src/icons/icons.tsx`
- Test: `src/icons/icons.test.tsx`

These replace fazzad's CRA `ReactComponent` SVG imports and `getSvg()` chevrons.

- [ ] **Step 1: Write failing test `src/icons/icons.test.tsx`**

```tsx
import { render } from '@testing-library/react';
import { WatchIcon, MarkerPinIcon, ChevronLeftIcon, ChevronRightIcon } from './icons';

describe('icons', () => {
  it.each([
    ['WatchIcon', WatchIcon],
    ['MarkerPinIcon', MarkerPinIcon],
    ['ChevronLeftIcon', ChevronLeftIcon],
    ['ChevronRightIcon', ChevronRightIcon],
  ])('%s renders an svg and forwards props', (_name, Icon) => {
    const { container } = render(<Icon data-testid="icon" style={{ fill: 'red' }} />);
    const svg = container.querySelector('svg');
    expect(svg).toBeInTheDocument();
    expect(svg).toHaveAttribute('data-testid', 'icon');
    expect(svg).toHaveStyle({ fill: 'red' });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- icons`
Expected: FAIL — cannot resolve `./icons`.

- [ ] **Step 3: Implement `src/icons/icons.tsx`**

Chevrons and marker pin are complete below. For `WatchIcon`, copy the `d` attribute verbatim from the single `<path>` in `/Users/thomasslater/WebstormProjects/fazzad-dev/client/src/images/icon-watch.svg` (it is one very long path string starting `M182.292,0c22.362,...`) — do not retype it.

```tsx
import type { SVGProps } from 'react';

export function MarkerPinIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path
        d="M12 13C13.6569 13 15 11.6569 15 10C15 8.34315 13.6569 7 12 7C10.3431 7 9 8.34315 9 10C9 11.6569 10.3431 13 12 13Z"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      />
      <path
        d="M12 22C16 18 20 14.4183 20 10C20 5.58172 16.4183 2 12 2C7.58172 2 4 5.58172 4 10C4 14.4183 8 18 12 22Z"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      />
    </svg>
  );
}

export function WatchIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="28" height="16" viewBox="0 0 365 205" {...props}>
      <path d="<PASTE d FROM icon-watch.svg VERBATIM>" stroke="currentColor" />
    </svg>
  );
}

export function ChevronLeftIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M15 18L9 12L15 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ChevronRightIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M9 18L15 12L9 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- icons`
Expected: PASS (4 tests). Also verify no literal `<PASTE` string remains: `grep -c "PASTE" src/icons/icons.tsx` → `0`.

- [ ] **Step 5: Commit**

```bash
git add src/icons/ && git commit -m "feat: add inline SVG icon components"
```

---

### Task 4: LoadingSpinner

**Files:**
- Create: `src/loading-spinner/LoadingSpinner.tsx`, `src/loading-spinner/loading-spinner.module.scss`
- Test: `src/loading-spinner/LoadingSpinner.test.tsx`

Port of fazzad's `loading-spinner.jsx`, with the inline styles moved into the SCSS module (the original's inner `animation: 'spin'` inline style referenced a scoped keyframe and silently depended on app-global CSS — fixed here by keeping everything in one module).

- [ ] **Step 1: Write failing test `src/loading-spinner/LoadingSpinner.test.tsx`**

```tsx
import { render, screen } from '@testing-library/react';
import { LoadingSpinner } from './LoadingSpinner';

describe('LoadingSpinner', () => {
  it('renders a progressbar role for accessibility', () => {
    render(<LoadingSpinner />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- LoadingSpinner`
Expected: FAIL — cannot resolve `./LoadingSpinner`.

- [ ] **Step 3: Implement**

`src/loading-spinner/loading-spinner.module.scss`:

```scss
@keyframes spin {
  to { transform: rotate(360deg); }
}

.spinner {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100px;
  margin: auto;
}

.circle {
  border: 4px solid #f3f3f3;
  border-top: 4px solid #3498db;
  border-radius: 50%;
  width: 40px;
  height: 40px;
  animation: spin 1s linear infinite;
}
```

`src/loading-spinner/LoadingSpinner.tsx`:

```tsx
import styles from './loading-spinner.module.scss';

export function LoadingSpinner() {
  return (
    <div className={styles.spinner} role="progressbar" aria-label="Loading">
      <div className={styles.circle} />
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- LoadingSpinner`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/loading-spinner/ && git commit -m "feat: add LoadingSpinner component"
```

---

### Task 5: EditableHeading

**Files:**
- Create: `src/editable-heading/EditableHeading.tsx`, `src/editable-heading/editable-heading.module.scss`
- Test: `src/editable-heading/EditableHeading.test.tsx`

Port of fazzad's `editable-heading.jsx`. API change: `{planName, setPlanName, viewType}` → `{value, onChange, editable}`. The hardcoded fazzad instruction paragraph ("Click on image to begin tagging…") is app copy and is **not** ported — consumers render their own hint text.

- [ ] **Step 1: Write failing test `src/editable-heading/EditableHeading.test.tsx`**

```tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { EditableHeading } from './EditableHeading';

describe('EditableHeading', () => {
  it('renders the value as a heading', () => {
    render(<EditableHeading value="My Plan" onChange={() => {}} editable />);
    expect(screen.getByRole('heading')).toHaveTextContent('My Plan');
  });

  it('is contenteditable only when editable', () => {
    const { rerender } = render(<EditableHeading value="My Plan" onChange={() => {}} editable />);
    expect(screen.getByRole('heading')).toHaveAttribute('contenteditable', 'true');
    rerender(<EditableHeading value="My Plan" onChange={() => {}} />);
    expect(screen.getByRole('heading')).toHaveAttribute('contenteditable', 'false');
  });

  it('commits the new name on blur', () => {
    const onChange = vi.fn();
    render(<EditableHeading value="My Plan" onChange={onChange} editable />);
    const heading = screen.getByRole('heading');
    heading.textContent = 'Renamed Plan';
    fireEvent.blur(heading);
    expect(onChange).toHaveBeenCalledWith('Renamed Plan');
  });

  it('commits on Enter without inserting a newline', () => {
    const onChange = vi.fn();
    render(<EditableHeading value="My Plan" onChange={onChange} editable />);
    const heading = screen.getByRole('heading');
    heading.textContent = 'Enter Name';
    fireEvent.keyDown(heading, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('Enter Name');
  });

  it('restores the previous name when cleared empty', () => {
    const onChange = vi.fn();
    render(<EditableHeading value="My Plan" onChange={onChange} editable />);
    const heading = screen.getByRole('heading');
    heading.textContent = '';
    fireEvent.blur(heading);
    expect(onChange).not.toHaveBeenCalled();
    expect(heading).toHaveTextContent('My Plan');
  });

  it('hides the edit icon when not editable', () => {
    const { container, rerender } = render(<EditableHeading value="P" onChange={() => {}} editable />);
    expect(container.querySelector('svg')).toBeInTheDocument();
    rerender(<EditableHeading value="P" onChange={() => {}} />);
    expect(container.querySelector('svg')).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- EditableHeading`
Expected: FAIL — cannot resolve `./EditableHeading`.

- [ ] **Step 3: Implement**

`src/editable-heading/editable-heading.module.scss` (ported verbatim):

```scss
.editable-heading-icon {
  margin-left: 1rem;
}

.editable-heading {
  display: flex;
  align-items: start;
  flex-direction: column;

  h1 {
    &:focus {
      background-color: #f0f0f0;
      transition: all 0.3s ease;
      outline: 2px solid #8e44ad;
      outline-offset: 2px;
    }
    &:focus,
    &:hover {
      cursor: text;
    }
  }

  svg {
    width: 24px;
    height: 24px;
    color: #8e44ad;
    cursor: pointer;
  }
}
```

`src/editable-heading/EditableHeading.tsx`:

```tsx
import { useRef, useState } from 'react';
import type { FocusEvent, KeyboardEvent } from 'react';
import styles from './editable-heading.module.scss';

export interface EditableHeadingProps {
  value: string;
  onChange: (value: string) => void;
  editable?: boolean;
}

function selectElementContents(element: HTMLElement) {
  const range = document.createRange();
  range.selectNodeContents(element);
  const selection = window.getSelection();
  if (selection) {
    selection.removeAllRanges();
    selection.addRange(range);
  }
}

export function EditableHeading({ value, onChange, editable = false }: EditableHeadingProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [previousName, setPreviousName] = useState(value);

  const commit = (target: HTMLElement) => {
    const newTitle = target.textContent?.trim();
    if (newTitle) {
      onChange(newTitle);
      setPreviousName(newTitle);
    } else if (headingRef.current) {
      headingRef.current.textContent = previousName;
    }
  };

  const handleBlur = (e: FocusEvent<HTMLHeadingElement>) => commit(e.currentTarget);

  const handleKeyDown = (e: KeyboardEvent<HTMLHeadingElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      commit(e.currentTarget);
      headingRef.current?.blur();
    }
  };

  const handleIconClick = () => {
    if (headingRef.current) {
      headingRef.current.focus();
      selectElementContents(headingRef.current);
    }
  };

  return (
    <div className={styles['editable-heading']}>
      <h1
        ref={headingRef}
        contentEditable={editable}
        onFocus={() => headingRef.current && selectElementContents(headingRef.current)}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        suppressContentEditableWarning
      >
        {value}
        {editable && (
          <svg
            onClick={handleIconClick}
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            width="24"
            height="24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={styles['editable-heading-icon']}
          >
            <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
          </svg>
        )}
      </h1>
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- EditableHeading`
Expected: PASS (6 tests).

- [ ] **Step 5: Commit**

```bash
git add src/editable-heading/ && git commit -m "feat: add EditableHeading component"
```

---

### Task 6: ImageTypeSelector

**Files:**
- Create: `src/image-type-selector/ImageTypeSelector.tsx`, `src/image-type-selector/image-type-selector.module.scss`
- Test: `src/image-type-selector/ImageTypeSelector.test.tsx`

Port of `image-type-select.js`. API change: `{activeType, setActiveType}` with `'IMAGE'|'STILL_IMAGE'|'360_IMAGE'` → `{value, onChange}` with `PinFilter` (`'all'|'still'|'360'`).

- [ ] **Step 1: Write failing test `src/image-type-selector/ImageTypeSelector.test.tsx`**

```tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { ImageTypeSelector } from './ImageTypeSelector';

describe('ImageTypeSelector', () => {
  it('renders the three filter buttons', () => {
    render(<ImageTypeSelector value="all" onChange={() => {}} />);
    expect(screen.getByRole('button', { name: 'View all' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Still picture' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '360 picture' })).toBeInTheDocument();
  });

  it('marks the active filter with aria-pressed', () => {
    render(<ImageTypeSelector value="still" onChange={() => {}} />);
    expect(screen.getByRole('button', { name: 'Still picture' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'View all' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('calls onChange with the selected filter', () => {
    const onChange = vi.fn();
    render(<ImageTypeSelector value="all" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: '360 picture' }));
    expect(onChange).toHaveBeenCalledWith('360');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- ImageTypeSelector`
Expected: FAIL — cannot resolve `./ImageTypeSelector`.

- [ ] **Step 3: Implement**

`src/image-type-selector/image-type-selector.module.scss` (ported; `font-weight: var(--font-family--body)` was a typo in the original and is dropped):

```scss
.container {
  width: fit-content;
  bottom: 2rem;
  left: 12rem;
  padding: 2px 2px 2px 4px;
  z-index: 2;
  display: flex;
  @media (max-width: 1024px) {
    flex-direction: column;
    right: 0;
    top: 2rem;
    bottom: unset;
    left: unset;
  }
}

.button {
  background-color: white;
  border: none;
  color: #000;
  padding: 8px 10px;
  border-radius: 0;
  cursor: pointer;
  font-size: 14px;
  transition: background-color 0.3s ease;
  width: 96px;
  height: 2.25rem;
  &:hover {
    background-color: #e0e0e0;
  }
  &.active {
    background-color: #d5d5d5;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  }
  &:nth-child(1) {
    border-bottom-left-radius: 6px;
    border-top-left-radius: 6px;
  }
  &:nth-child(2) {
    border-left: 2px solid #b6b9bf;
    border-right: 2px solid #b6b9bf;
  }
  &:nth-child(3) {
    border-bottom-right-radius: 6px;
    border-top-right-radius: 6px;
  }
  @media (max-width: 1024px) {
    border: none !important;
    border-radius: 0 !important;
  }
}
```

`src/image-type-selector/ImageTypeSelector.tsx`:

```tsx
import styles from './image-type-selector.module.scss';
import type { PinFilter } from '../types';

const OPTIONS: { type: PinFilter; label: string }[] = [
  { type: 'all', label: 'View all' },
  { type: 'still', label: 'Still picture' },
  { type: '360', label: '360 picture' },
];

export interface ImageTypeSelectorProps {
  value: PinFilter;
  onChange: (value: PinFilter) => void;
}

export function ImageTypeSelector({ value, onChange }: ImageTypeSelectorProps) {
  return (
    <div className={styles.container}>
      {OPTIONS.map(({ type, label }) => (
        <button
          key={type}
          type="button"
          aria-pressed={value === type}
          className={`${styles.button} ${value === type ? styles.active : ''}`}
          onClick={() => onChange(type)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- ImageTypeSelector`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/image-type-selector/ && git commit -m "feat: add ImageTypeSelector component"
```

---

### Task 7: PdfPageSelect

**Files:**
- Create: `src/pdf-page-select/PdfPageSelect.tsx`, `src/pdf-page-select/pdf-page-select.module.scss`
- Test: `src/pdf-page-select/PdfPageSelect.test.tsx`

Port of `pdf-page-select.js`. API change: `{pageNumber, handlePageChange, selectedPages}` → `{pageNumber, onPageChange, pages}`. The app-global `form-field select` classes are dropped; the module styles are self-contained.

- [ ] **Step 1: Write failing test `src/pdf-page-select/PdfPageSelect.test.tsx`**

```tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { PdfPageSelect } from './PdfPageSelect';

const pages = [
  { pageNumber: 1, pageName: 'Floor Plan' },
  { pageNumber: 3, pageName: 'Elevations' },
];

describe('PdfPageSelect', () => {
  it('renders an option per page using pageName', () => {
    render(<PdfPageSelect pageNumber={1} pages={pages} onPageChange={() => {}} />);
    expect(screen.getByRole('option', { name: 'Floor Plan' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Elevations' })).toBeInTheDocument();
  });

  it('falls back to "Page N" when pageName is missing', () => {
    render(<PdfPageSelect pageNumber={2} pages={[{ pageNumber: 2 }]} onPageChange={() => {}} />);
    expect(screen.getByRole('option', { name: 'Page 2' })).toBeInTheDocument();
  });

  it('calls onPageChange with a number', () => {
    const onPageChange = vi.fn();
    render(<PdfPageSelect pageNumber={1} pages={pages} onPageChange={onPageChange} />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '3' } });
    expect(onPageChange).toHaveBeenCalledWith(3);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- PdfPageSelect`
Expected: FAIL — cannot resolve `./PdfPageSelect`.

- [ ] **Step 3: Implement**

`src/pdf-page-select/pdf-page-select.module.scss`:

```scss
.selectWrapper {
  display: inline-block;
  background-color: white;
  z-index: 2;
  margin-bottom: 0;
  border: 1px solid #ddd;
  border-radius: 6px;
}

.select {
  appearance: none;
  background: transparent;
  border: none;
  font-size: 16px;
  padding: 8px 24px 8px 12px;
  cursor: pointer;
}
```

`src/pdf-page-select/PdfPageSelect.tsx`:

```tsx
import styles from './pdf-page-select.module.scss';
import type { PageInfo } from '../types';

export interface PdfPageSelectProps {
  pageNumber: number;
  pages: PageInfo[];
  onPageChange: (page: number) => void;
}

export function PdfPageSelect({ pageNumber, pages, onPageChange }: PdfPageSelectProps) {
  return (
    <div className={styles.selectWrapper}>
      <select
        aria-label="PDF page"
        value={pageNumber}
        onChange={(e) => onPageChange(Number(e.currentTarget.value))}
        className={styles.select}
      >
        {pages.map((page) => (
          <option key={page.pageNumber} value={page.pageNumber}>
            {page.pageName ?? `Page ${page.pageNumber}`}
          </option>
        ))}
      </select>
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- PdfPageSelect`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/pdf-page-select/ && git commit -m "feat: add PdfPageSelect component"
```

---

### Task 8: TabbedCarousel

**Files:**
- Create: `src/tabbed-carousel/TabbedCarousel.tsx`, `src/tabbed-carousel/tabbed-carousel.module.scss`
- Test: `src/tabbed-carousel/TabbedCarousel.test.tsx`

Port of `tabbed-carousel.jsx`. Changes: image model is `ImageItem` (no S3 `bucketPrefix`/`.Key`); `setCurrentImg` → `onSelect`; `setActiveTab` → `onTabChange` with `'still' | '360'`; chevrons come from the icons module; thumbnail prefers `thumbnailUrl ?? url`.

- [ ] **Step 1: Write failing test `src/tabbed-carousel/TabbedCarousel.test.tsx`**

```tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { TabbedCarousel } from './TabbedCarousel';
import type { ImageItem } from '../types';

const stills: ImageItem[] = [
  { id: 's1', url: 'https://example.com/s1.jpg' },
  { id: 's2', url: 'https://example.com/s2.jpg', thumbnailUrl: 'https://example.com/s2-thumb.jpg' },
];
const threeSixties: ImageItem[] = [{ id: 't1', url: 'https://example.com/t1.jpg' }];

describe('TabbedCarousel', () => {
  it('selects the first image of the active tab on mount', () => {
    const onSelect = vi.fn();
    render(
      <TabbedCarousel stillImages={stills} images360={threeSixties} activeTab="still"
        onTabChange={() => {}} onSelect={onSelect} />,
    );
    expect(onSelect).toHaveBeenCalledWith(stills[0]);
    expect(screen.getByRole('img')).toHaveAttribute('src', stills[0].url);
  });

  it('requests a tab change when the other tab is clicked', () => {
    const onTabChange = vi.fn();
    render(
      <TabbedCarousel stillImages={stills} images360={threeSixties} activeTab="still"
        onTabChange={onTabChange} onSelect={() => {}} />,
    );
    fireEvent.click(screen.getByRole('button', { name: '360 pictures' }));
    expect(onTabChange).toHaveBeenCalledWith('360');
  });

  it('cycles with the arrows and prefers thumbnailUrl', () => {
    const onSelect = vi.fn();
    render(
      <TabbedCarousel stillImages={stills} images360={threeSixties} activeTab="still"
        onTabChange={() => {}} onSelect={onSelect} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Next image' }));
    expect(onSelect).toHaveBeenLastCalledWith(stills[1]);
    expect(screen.getByRole('img')).toHaveAttribute('src', stills[1].thumbnailUrl);
    fireEvent.click(screen.getByRole('button', { name: 'Next image' }));
    expect(onSelect).toHaveBeenLastCalledWith(stills[0]);
  });

  it('hides arrows for a single image', () => {
    render(
      <TabbedCarousel stillImages={stills} images360={threeSixties} activeTab="360"
        onTabChange={() => {}} onSelect={() => {}} />,
    );
    expect(screen.queryByRole('button', { name: 'Next image' })).not.toBeInTheDocument();
  });

  it('shows a message when the active tab has no images', () => {
    const onSelect = vi.fn();
    render(
      <TabbedCarousel stillImages={[]} images360={threeSixties} activeTab="still"
        onTabChange={() => {}} onSelect={onSelect} />,
    );
    expect(screen.getByText('No images available for this category.')).toBeInTheDocument();
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('shows the spinner while loading', () => {
    render(
      <TabbedCarousel stillImages={stills} images360={threeSixties} activeTab="still"
        onTabChange={() => {}} onSelect={() => {}} loading />,
    );
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- TabbedCarousel`
Expected: FAIL — cannot resolve `./TabbedCarousel`.

- [ ] **Step 3: Implement**

`src/tabbed-carousel/tabbed-carousel.module.scss` (ported verbatim minus commented-out lines and the app CSS variable):

```scss
.carousel-container {
  width: 100%;
  max-width: 382px;
  margin: 0 auto;
  background-color: white;
  border-radius: 10px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
  overflow: hidden;
  padding: 1rem;
  max-height: 360px;
}

.tabs {
  display: flex;
  border-bottom: 1px solid #e0e0e0;
  padding: 0 3rem 1rem 3rem;
}

.tabs button {
  flex: 1;
  padding: 1rem;
  background: none;
  border: none;
  color: #666;
  cursor: pointer;
  transition: color 0.3s;
  border-radius: 0;
  border-bottom: 2px solid #e0e0e0;

  &.active {
    color: #6200ee;
    border-bottom: 2px solid #6200ee;
  }
}

.image-container {
  position: relative;
  width: 100%;
  padding-top: 75%; // 4:3 aspect ratio
}

.image-container img {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  background-color: white;
  border: 2px solid #686868;
  border-radius: 50%;
  width: 36px;
  height: 36px;
  font-size: 18px;
  color: #666;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background-color 0.3s, color 0.3s;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);
  z-index: 1;
}

.left-arrow {
  left: 10px;
}

.right-arrow {
  right: 10px;
}

.no-images-message {
  text-align: center;
  padding: 20px;
  font-style: italic;
  color: #666;
}
```

`src/tabbed-carousel/TabbedCarousel.tsx`:

```tsx
import { useEffect, useState } from 'react';
import styles from './tabbed-carousel.module.scss';
import { LoadingSpinner } from '../loading-spinner/LoadingSpinner';
import { ChevronLeftIcon, ChevronRightIcon } from '../icons/icons';
import type { ImageItem, TabType } from '../types';

export interface TabbedCarouselProps {
  stillImages: ImageItem[];
  images360: ImageItem[];
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  onSelect: (image: ImageItem | null) => void;
  loading?: boolean;
}

export function TabbedCarousel({
  stillImages,
  images360,
  activeTab,
  onTabChange,
  onSelect,
  loading = false,
}: TabbedCarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const images = activeTab === 'still' ? stillImages : images360;
  const current = images[currentIndex] ?? null;

  useEffect(() => {
    onSelect(current);
  }, [current, onSelect]);

  const handleTab = (tab: TabType) => {
    onTabChange(tab);
    setCurrentIndex(0);
  };

  const handleNext = () => setCurrentIndex((i) => (i + 1) % images.length);
  const handlePrev = () => setCurrentIndex((i) => (i - 1 + images.length) % images.length);

  if (loading) {
    return (
      <div className={styles['carousel-container']}>
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className={styles['carousel-container']}>
      <div className={styles.tabs}>
        <button type="button" className={activeTab === 'still' ? styles.active : ''} onClick={() => handleTab('still')}>
          Still pictures
        </button>
        <button type="button" className={activeTab === '360' ? styles.active : ''} onClick={() => handleTab('360')}>
          360 pictures
        </button>
      </div>
      {current && (
        <div className={styles['image-container']}>
          <img src={current.thumbnailUrl ?? current.url} alt={`${activeTab} ${currentIndex + 1}`} />
          {images.length > 1 && (
            <>
              <button type="button" aria-label="Previous image"
                className={`${styles.arrow} ${styles['left-arrow']}`} onClick={handlePrev}>
                <ChevronLeftIcon />
              </button>
              <button type="button" aria-label="Next image"
                className={`${styles.arrow} ${styles['right-arrow']}`} onClick={handleNext}>
                <ChevronRightIcon />
              </button>
            </>
          )}
        </div>
      )}
      {images.length === 0 && (
        <p className={styles['no-images-message']}>No images available for this category.</p>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- TabbedCarousel`
Expected: PASS (6 tests).

- [ ] **Step 5: Commit**

```bash
git add src/tabbed-carousel/ && git commit -m "feat: add TabbedCarousel component"
```

---

### Task 9: usePdfDocument hook + worker configuration

**Files:**
- Create: `src/pdf-viewer/usePdfDocument.ts`
- Test: `src/pdf-viewer/usePdfDocument.test.tsx`

Replaces fazzad's `fetchPdfBlob` + the `loadPdf` effect in `PdfEditorComponent`. Accepts `Blob | string` — strings are passed to pdfjs as a URL (pdfjs fetches it itself, so no separate blob fetch is needed). Auto-configures the pdfjs worker via `new URL(..., import.meta.url)` with a `setPdfWorkerSrc` escape hatch for bundlers that can't resolve it.

- [ ] **Step 1: Write failing test `src/pdf-viewer/usePdfDocument.test.tsx`**

```tsx
import { renderHook, waitFor } from '@testing-library/react';

const destroy = vi.fn();
const mockDoc = { numPages: 2, getPage: vi.fn(), destroy };
const getDocument = vi.fn(() => ({ promise: Promise.resolve(mockDoc) }));

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: (...args: unknown[]) => getDocument(...args),
}));

import { usePdfDocument } from './usePdfDocument';

describe('usePdfDocument', () => {
  beforeEach(() => {
    getDocument.mockClear();
    destroy.mockClear();
  });

  it('loads from a URL string', async () => {
    const { result } = renderHook(() => usePdfDocument('https://example.com/a.pdf'));
    await waitFor(() => expect(result.current.document).toBe(mockDoc));
    expect(getDocument).toHaveBeenCalledWith({ url: 'https://example.com/a.pdf' });
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('loads from a Blob', async () => {
    const blob = new Blob([new Uint8Array([1, 2, 3])], { type: 'application/pdf' });
    const { result } = renderHook(() => usePdfDocument(blob));
    await waitFor(() => expect(result.current.document).toBe(mockDoc));
    expect(getDocument).toHaveBeenCalledWith({ data: expect.any(Uint8Array) });
  });

  it('destroys the document on unmount', async () => {
    const { result, unmount } = renderHook(() => usePdfDocument('https://example.com/a.pdf'));
    await waitFor(() => expect(result.current.document).toBe(mockDoc));
    unmount();
    expect(destroy).toHaveBeenCalled();
  });

  it('reports errors', async () => {
    getDocument.mockReturnValueOnce({ promise: Promise.reject(new Error('boom')) });
    const { result } = renderHook(() => usePdfDocument('https://example.com/bad.pdf'));
    await waitFor(() => expect(result.current.error).toBe('boom'));
    expect(result.current.document).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- usePdfDocument`
Expected: FAIL — cannot resolve `./usePdfDocument`.

- [ ] **Step 3: Implement `src/pdf-viewer/usePdfDocument.ts`**

```ts
import { useEffect, useState } from 'react';
import * as pdfjs from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';

let workerConfigured = false;

/**
 * Escape hatch for bundlers that cannot resolve the automatic
 * `new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url)` reference.
 * Call once at app startup before rendering any PDF component.
 */
export function setPdfWorkerSrc(src: string): void {
  pdfjs.GlobalWorkerOptions.workerSrc = src;
  workerConfigured = true;
}

function ensureWorker(): void {
  if (workerConfigured || pdfjs.GlobalWorkerOptions.workerSrc) return;
  try {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url,
    ).toString();
    workerConfigured = true;
  } catch {
    // Leave unset; pdfjs will throw a descriptive error and the consumer
    // can call setPdfWorkerSrc() instead.
  }
}

export interface UsePdfDocumentResult {
  document: PDFDocumentProxy | null;
  loading: boolean;
  error: string | null;
}

export function usePdfDocument(pdf: Blob | string | undefined): UsePdfDocumentResult {
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!pdf) return;
    let cancelled = false;
    let loaded: PDFDocumentProxy | null = null;

    const load = async () => {
      setLoading(true);
      setError(null);
      ensureWorker();
      try {
        const source =
          typeof pdf === 'string'
            ? { url: pdf }
            : { data: new Uint8Array(await pdf.arrayBuffer()) };
        loaded = await pdfjs.getDocument(source).promise;
        if (cancelled) {
          loaded.destroy();
          return;
        }
        setDocument(loaded);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
      loaded?.destroy();
      setDocument(null);
    };
  }, [pdf]);

  return { document, loading, error };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- usePdfDocument`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/pdf-viewer/usePdfDocument.ts src/pdf-viewer/usePdfDocument.test.tsx
git commit -m "feat: add usePdfDocument hook with worker auto-configuration"
```

---

### Task 10: PinModal

**Files:**
- Create: `src/pin-modal/PinModal.tsx`, `src/pin-modal/pin-modal.module.scss`
- Test: `src/pin-modal/PinModal.test.tsx`

Extracted from the inline modal in fazzad's `pdf-editor-component.jsx` (lines 254–272). The 360 viewer is the `render360` slot; `PannablePhoto`/pannellum stay in fazzad.

- [ ] **Step 1: Write failing test `src/pin-modal/PinModal.test.tsx`**

```tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { PinModal } from './PinModal';
import type { Pin } from '../types';

const stillPin: Pin = { id: 'p1', x: 0.5, y: 0.5, page: 1, type: 'still', imageUrl: 'https://x.com/photos/kitchen.jpg' };
const pin360: Pin = { id: 'p2', x: 0.2, y: 0.2, page: 1, type: '360', imageUrl: 'https://x.com/photos/pano.jpg' };

const noop = () => {};

describe('PinModal', () => {
  it('shows the image filename as the title and renders a still image', () => {
    render(<PinModal pin={stillPin} pins={[stillPin]} mode="view"
      onClose={noop} onNavigate={noop} onDelete={noop} />);
    expect(screen.getByText('kitchen.jpg')).toBeInTheDocument();
    expect(screen.getByRole('img')).toHaveAttribute('src', stillPin.imageUrl);
  });

  it('uses the render360 slot for 360 pins', () => {
    render(<PinModal pin={pin360} pins={[pin360]} mode="view"
      render360={(src) => <div data-testid="pano">{src}</div>}
      onClose={noop} onNavigate={noop} onDelete={noop} />);
    expect(screen.getByTestId('pano')).toHaveTextContent(pin360.imageUrl);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('falls back to a plain img for 360 pins without render360', () => {
    render(<PinModal pin={pin360} pins={[pin360]} mode="view"
      onClose={noop} onNavigate={noop} onDelete={noop} />);
    expect(screen.getByRole('img')).toHaveAttribute('src', pin360.imageUrl);
  });

  it('navigates between pins with the arrows, wrapping around', () => {
    const onNavigate = vi.fn();
    render(<PinModal pin={stillPin} pins={[stillPin, pin360]} mode="view"
      onClose={noop} onNavigate={onNavigate} onDelete={noop} />);
    fireEvent.click(screen.getByRole('button', { name: 'Next image' }));
    expect(onNavigate).toHaveBeenCalledWith(pin360);
    fireEvent.click(screen.getByRole('button', { name: 'Previous image' }));
    expect(onNavigate).toHaveBeenCalledWith(pin360);
  });

  it('hides arrows when there is a single pin', () => {
    render(<PinModal pin={stillPin} pins={[stillPin]} mode="view"
      onClose={noop} onNavigate={noop} onDelete={noop} />);
    expect(screen.queryByRole('button', { name: 'Next image' })).not.toBeInTheDocument();
  });

  it('shows Delete Marker only in edit mode and calls onDelete', () => {
    const onDelete = vi.fn();
    const { rerender } = render(<PinModal pin={stillPin} pins={[stillPin]} mode="view"
      onClose={noop} onNavigate={noop} onDelete={onDelete} />);
    expect(screen.queryByRole('button', { name: 'Delete Marker' })).not.toBeInTheDocument();
    rerender(<PinModal pin={stillPin} pins={[stillPin]} mode="edit"
      onClose={noop} onNavigate={noop} onDelete={onDelete} />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete Marker' }));
    expect(onDelete).toHaveBeenCalledWith(stillPin);
  });

  it('closes via the close button and via backdrop click', () => {
    const onClose = vi.fn();
    render(<PinModal pin={stillPin} pins={[stillPin]} mode="view"
      onClose={onClose} onNavigate={noop} onDelete={noop} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('dialog'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- PinModal`
Expected: FAIL — cannot resolve `./PinModal`.

- [ ] **Step 3: Implement**

`src/pin-modal/pin-modal.module.scss` (modal portion of `pdf-editor-component.module.scss`, ported):

```scss
.modal {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: rgba(0, 0, 0, 0.5);
  z-index: 2;

  &-content {
    position: relative;
    background-color: white;
    padding: 20px;
    border-radius: 10px;
    box-shadow: 0 0 10px rgba(0, 0, 0, 0.25);
    max-width: 100%;
    max-height: 90%;
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 550px;
    @media (max-width: 768px) {
      width: 100%;
      height: 100vh;
    }
  }
  &-header {
    display: flex;
    margin-bottom: 20px;
    align-items: center;
    width: 100%;
    justify-content: space-between;
  }
  &-title {
    margin: 0;
    padding: 0;
    display: flex;
  }

  .close-icon {
    background: none;
    border: none;
    font-size: 24px;
    cursor: pointer;
    color: #333;
    display: flex;
  }

  .modal-image-container {
    position: relative;
    width: 100%;
    padding-top: 75%; // 4:3 aspect ratio
    img {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  .arrow {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    background-color: white;
    border: 2px solid #686868;
    border-radius: 50%;
    width: 36px;
    height: 36px;
    font-size: 18px;
    color: #666;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background-color 0.3s, color 0.3s;
    box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);
    z-index: 1;

    &:hover {
      background-color: #f5f5f5;
    }
  }

  .left-arrow {
    left: 10px;
  }

  .right-arrow {
    right: 10px;
  }

  .delete-button {
    margin-top: 10px;
    background-color: #7c3aed;
    color: white;
    border: none;
    padding: 10px 20px;
    border-radius: 5px;
    cursor: pointer;
  }
}
```

`src/pin-modal/PinModal.tsx`:

```tsx
import type { MouseEvent } from 'react';
import styles from './pin-modal.module.scss';
import { ChevronLeftIcon, ChevronRightIcon } from '../icons/icons';
import type { EditorMode, Pin, Render360 } from '../types';

export interface PinModalProps {
  pin: Pin;
  /** Pins navigable from this modal (typically the visible pins on the current page) */
  pins: Pin[];
  mode: EditorMode;
  render360?: Render360;
  onClose: () => void;
  onNavigate: (pin: Pin) => void;
  onDelete: (pin: Pin) => void;
}

export function PinModal({ pin, pins, mode, render360, onClose, onNavigate, onDelete }: PinModalProps) {
  const fileName = pin.imageUrl.replace(/.*\//, '');

  const navigate = (direction: 'prev' | 'next') => {
    const currentIndex = pins.findIndex((p) => p.id === pin.id);
    const nextIndex =
      direction === 'next'
        ? (currentIndex + 1) % pins.length
        : (currentIndex - 1 + pins.length) % pins.length;
    onNavigate(pins[nextIndex]);
  };

  const handleBackdropClick = (e: MouseEvent) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <div className={styles.modal} role="dialog" aria-label={fileName} onClick={handleBackdropClick}>
      <div className={styles['modal-content']}>
        <section className={styles['modal-header']}>
          <h5 className={styles['modal-title']}>{fileName}</h5>
          <button type="button" aria-label="Close" onClick={onClose} className={styles['close-icon']}>
            ×
          </button>
        </section>
        <div
          className={styles['modal-image-container']}
          style={{ paddingTop: pin.type === '360' ? 0 : '75%' }}
        >
          {pins.length > 1 && (
            <button type="button" aria-label="Previous image"
              className={`${styles.arrow} ${styles['left-arrow']}`} onClick={() => navigate('prev')}>
              <ChevronLeftIcon />
            </button>
          )}
          {pin.type === 'still' && <img src={pin.imageUrl} alt={fileName} />}
          {pin.type === '360' &&
            (render360 ? render360(pin.imageUrl) : <img src={pin.imageUrl} alt={fileName} />)}
          {pins.length > 1 && (
            <button type="button" aria-label="Next image"
              className={`${styles.arrow} ${styles['right-arrow']}`} onClick={() => navigate('next')}>
              <ChevronRightIcon />
            </button>
          )}
        </div>
        {mode === 'edit' && (
          <button type="button" className={styles['delete-button']} onClick={() => onDelete(pin)}>
            Delete Marker
          </button>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- PinModal`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add src/pin-modal/ && git commit -m "feat: add PinModal with render360 slot"
```

---

### Task 11: PdfViewer

**Files:**
- Create: `src/pdf-viewer/PdfViewer.tsx`, `src/pdf-viewer/pdf-viewer.module.scss`
- Test: `src/pdf-viewer/PdfViewer.test.tsx`

Port of `pdf-editor-component.jsx` minus the modal (now `PinModal`) and the unused `editImage` branch. Double-click adds a pin at normalized (0–1) coordinates when `mode="edit"` and a `currentImage` is selected.

**jsdom notes baked into the tests:** canvas `getContext` returns null in jsdom (the implementation must guard); `getBoundingClientRect` returns zeros, so tests stub it on the canvas before dispatching clicks.

- [ ] **Step 1: Write failing test `src/pdf-viewer/PdfViewer.test.tsx`**

```tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const mockPage = {
  getViewport: vi.fn(() => ({ width: 800, height: 600 })),
  render: vi.fn(() => ({ promise: Promise.resolve() })),
};
const mockDoc = { numPages: 2, getPage: vi.fn(() => Promise.resolve(mockPage)), destroy: vi.fn() };

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: vi.fn(() => ({ promise: Promise.resolve(mockDoc) })),
}));

import { PdfViewer } from './PdfViewer';
import type { Pin, PinsByPage } from '../types';

const pages = [
  { pageNumber: 1, pageName: 'Floor Plan' },
  { pageNumber: 2, pageName: 'Elevations' },
];

const stillPin: Pin = { id: 'p1', x: 0.25, y: 0.25, page: 1, type: 'still', imageUrl: 'https://x.com/a.jpg' };
const pin360: Pin = { id: 'p2', x: 0.75, y: 0.75, page: 1, type: '360', imageUrl: 'https://x.com/b.jpg' };
const pins: PinsByPage = { 1: [stillPin, pin360] };

function stubRect(canvas: HTMLElement) {
  canvas.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
}

describe('PdfViewer', () => {
  it('renders pins for the current page', async () => {
    render(<PdfViewer pdf="https://x.com/doc.pdf" pages={pages} pins={pins} />);
    await waitFor(() => expect(screen.getAllByTestId('pdf-pin')).toHaveLength(2));
  });

  it('adds a normalized pin on double-click in edit mode', async () => {
    const onPinAdd = vi.fn();
    const { container } = render(
      <PdfViewer pdf="https://x.com/doc.pdf" pages={pages} pins={{}} mode="edit"
        currentImage={{ id: 'i1', url: 'https://x.com/i1.jpg' }} activeTab="still" onPinAdd={onPinAdd} />,
    );
    const canvas = container.querySelector('canvas')!;
    stubRect(canvas);
    fireEvent.doubleClick(canvas, { clientX: 400, clientY: 150 });
    expect(onPinAdd).toHaveBeenCalledWith(
      expect.objectContaining({ x: 0.5, y: 0.25, page: 1, type: 'still', imageUrl: 'https://x.com/i1.jpg' }),
    );
  });

  it('does not add pins in view mode or without a selected image', async () => {
    const onPinAdd = vi.fn();
    const { container, rerender } = render(
      <PdfViewer pdf="https://x.com/doc.pdf" pages={pages} pins={{}} mode="view"
        currentImage={{ id: 'i1', url: 'https://x.com/i1.jpg' }} onPinAdd={onPinAdd} />,
    );
    const canvas = container.querySelector('canvas')!;
    stubRect(canvas);
    fireEvent.doubleClick(canvas, { clientX: 400, clientY: 150 });
    rerender(
      <PdfViewer pdf="https://x.com/doc.pdf" pages={pages} pins={{}} mode="edit"
        currentImage={null} onPinAdd={onPinAdd} />,
    );
    fireEvent.doubleClick(canvas, { clientX: 400, clientY: 150 });
    expect(onPinAdd).not.toHaveBeenCalled();
  });

  it('filters pins with the ImageTypeSelector', async () => {
    render(<PdfViewer pdf="https://x.com/doc.pdf" pages={pages} pins={pins} />);
    await waitFor(() => expect(screen.getAllByTestId('pdf-pin')).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: 'Still picture' }));
    expect(screen.getAllByTestId('pdf-pin')).toHaveLength(1);
  });

  it('shows pins of the newly selected page only', async () => {
    render(<PdfViewer pdf="https://x.com/doc.pdf" pages={pages} pins={pins} />);
    await waitFor(() => expect(screen.getAllByTestId('pdf-pin')).toHaveLength(2));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '2' } });
    expect(screen.queryAllByTestId('pdf-pin')).toHaveLength(0);
  });

  it('opens the pin modal on pin click and removes via delete', async () => {
    const onPinRemove = vi.fn();
    render(
      <PdfViewer pdf="https://x.com/doc.pdf" pages={pages} pins={pins} mode="edit"
        onPinRemove={onPinRemove} />,
    );
    await waitFor(() => expect(screen.getAllByTestId('pdf-pin')).toHaveLength(2));
    fireEvent.click(screen.getAllByTestId('pdf-pin')[0]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Marker' }));
    expect(onPinRemove).toHaveBeenCalledWith(stillPin);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('zooms in and out within bounds', async () => {
    render(<PdfViewer pdf="https://x.com/doc.pdf" pages={pages} pins={{}} mode="edit" />);
    const inner = screen.getByTestId('canvas-inner');
    expect(inner).toHaveStyle({ transform: 'translate(0px, 0px) scale(1)' });
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    await waitFor(() =>
      expect(inner).toHaveStyle({ transform: 'translate(0px, 0px) scale(1.25)' }),
    );
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- PdfViewer.test`
Expected: FAIL — cannot resolve `./PdfViewer`.

- [ ] **Step 3: Implement**

`src/pdf-viewer/pdf-viewer.module.scss` (ported from `pdf-editor-component.module.scss`, minus modal styles — those moved to PinModal — and minus the dead `transform-component-module_*` classes):

```scss
.container {
  width: 100%;
}

.group-container {
  flex: 1;
  position: relative;
  overflow: hidden;
  background-color: #fff;
  height: auto;
  width: 100%;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
}

.left-controls-container {
  position: absolute;
  top: 2rem;
  left: 2rem;
  display: inline-flex;
  gap: 1rem;
  width: 100%;
  z-index: 2;
}

.canvas-outer-container {
  width: 100%;
  height: auto;
  overflow: hidden;
  position: relative;
}

.canvas-inner-container {
  transform-origin: 0 0;
  width: 75%;
  height: 100%;
  position: relative;
}

.zoom-controls {
  position: absolute;
  top: 2rem;
  right: 2rem;
  display: flex;
  flex-direction: column;
  background-color: white;
  border: 1px solid #ddd;
  border-radius: 10px;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.15);
  z-index: 1;

  button {
    background: none;
    border: none;
    padding: 10px;
    cursor: pointer;
    font-size: 24px;
    color: #333;

    &:hover {
      background-color: #f0f0f0;
    }
    &:first-child {
      border-bottom: 1px solid #ddd;
      border-top-left-radius: 10px;
      border-top-right-radius: 10px;
    }
    &:last-child {
      border-bottom-left-radius: 10px;
      border-bottom-right-radius: 10px;
    }
    &:disabled {
      color: grey;
      cursor: not-allowed;
    }
  }
}

.pin {
  position: absolute;
  border-radius: 50%;
  cursor: pointer;
  transition: box-shadow 0.3s ease;
}
```

`src/pdf-viewer/PdfViewer.tsx`:

```tsx
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import styles from './pdf-viewer.module.scss';
import { usePdfDocument } from './usePdfDocument';
import { PdfPageSelect } from '../pdf-page-select/PdfPageSelect';
import { ImageTypeSelector } from '../image-type-selector/ImageTypeSelector';
import { PinModal } from '../pin-modal/PinModal';
import { MarkerPinIcon, WatchIcon } from '../icons/icons';
import { debounce } from '../utils/debounce';
import type {
  EditorMode, ImageItem, PageInfo, Pin, PinFilter, PinsByPage, Render360, TabType,
} from '../types';

const ZOOM_INCREMENT = 0.25;
const MIN_ZOOM = 0.75;
const MAX_ZOOM = 5;
const ZOOM_DEBOUNCE_MS = 60;

function newPinId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Date.now().toString();
}

export interface PdfViewerProps {
  /** PDF source — a Blob, or a URL that pdfjs fetches directly */
  pdf: Blob | string;
  /** Pages available in the page selector */
  pages: PageInfo[];
  pins: PinsByPage;
  mode?: EditorMode;
  /** Image used for new pins on double-click (edit mode) */
  currentImage?: ImageItem | null;
  /** Type assigned to newly added pins */
  activeTab?: TabType;
  render360?: Render360;
  onPinAdd?: (pin: Pin) => void;
  onPinRemove?: (pin: Pin) => void;
}

export function PdfViewer({
  pdf,
  pages,
  pins,
  mode = 'view',
  currentImage = null,
  activeTab = 'still',
  render360,
  onPinAdd,
  onPinRemove,
}: PdfViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { document: pdfDocument } = usePdfDocument(pdf);
  const [pageNumber, setPageNumber] = useState(pages[0]?.pageNumber ?? 1);
  const [zoom, setZoom] = useState(mode === 'edit' ? 1 : 1.25);
  const [pinFilter, setPinFilter] = useState<PinFilter>('all');
  const [selectedPin, setSelectedPin] = useState<Pin | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [startPan, setStartPan] = useState({ x: 0, y: 0 });
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const renderPage = useCallback(async () => {
    if (!pdfDocument) return;
    const page = await pdfDocument.getPage(pageNumber);
    const viewport = page.getViewport({ scale: zoom });
    const canvas = canvasRef.current;
    if (!canvas) return;
    const canvasContext = canvas.getContext('2d');
    if (!canvasContext) return; // jsdom / unsupported environments
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext, viewport }).promise;
  }, [pdfDocument, pageNumber, zoom]);

  useEffect(() => {
    renderPage();
  }, [renderPage]);

  const handlePageChange = (page: number) => {
    setPageNumber(page);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const handleCanvasDoubleClick = (e: MouseEvent) => {
    if (mode !== 'edit' || !currentImage || !canvasRef.current || !onPinAdd) return;
    const rect = canvasRef.current.getBoundingClientRect();
    onPinAdd({
      id: newPinId(),
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
      page: pageNumber,
      type: activeTab,
      imageUrl: currentImage.url,
    });
  };

  const handleZoomIn = useMemo(
    () => debounce(() => setZoom((z) => Math.min(z + ZOOM_INCREMENT, MAX_ZOOM)), ZOOM_DEBOUNCE_MS),
    [],
  );
  const handleZoomOut = useMemo(
    () => debounce(() => setZoom((z) => Math.max(z - ZOOM_INCREMENT, MIN_ZOOM)), ZOOM_DEBOUNCE_MS),
    [],
  );

  const handleMouseDown = (e: MouseEvent) => {
    setIsPanning(true);
    setStartPan({ x: e.clientX, y: e.clientY });
  };
  const handleMouseMove = (e: MouseEvent) => {
    if (!isPanning) return;
    const dx = e.clientX - startPan.x;
    const dy = e.clientY - startPan.y;
    setStartPan({ x: e.clientX, y: e.clientY });
    setOffset((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
  };
  const handleMouseUp = () => setIsPanning(false);

  const handleDelete = (pin: Pin) => {
    onPinRemove?.(pin);
    setSelectedPin(null);
  };

  const visiblePins = (pins[pageNumber] ?? []).filter(
    (pin) => pinFilter === 'all' || pin.type === pinFilter,
  );

  return (
    <div className={styles.container}>
      <div className={styles['group-container']}>
        <div className={styles['left-controls-container']}>
          <PdfPageSelect pageNumber={pageNumber} pages={pages} onPageChange={handlePageChange} />
          <ImageTypeSelector value={pinFilter} onChange={setPinFilter} />
        </div>
        <div className={styles['zoom-controls']}>
          <button type="button" aria-label="Zoom out" onClick={handleZoomOut} disabled={zoom === MIN_ZOOM}>
            -
          </button>
          <button type="button" aria-label="Zoom in" onClick={handleZoomIn} disabled={zoom === MAX_ZOOM}>
            +
          </button>
        </div>
        <section
          style={{ cursor: isPanning ? 'grabbing' : 'grab' }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          className={styles['canvas-outer-container']}
        >
          <div
            data-testid="canvas-inner"
            style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})` }}
            className={styles['canvas-inner-container']}
          >
            <canvas
              ref={canvasRef}
              onDoubleClick={handleCanvasDoubleClick}
              style={{ width: '100%', height: '100%' }}
            />
            {visiblePins.map((pin) => {
              const Icon = pin.type === '360' ? WatchIcon : MarkerPinIcon;
              return (
                <Icon
                  data-testid="pdf-pin"
                  className={styles.pin}
                  key={pin.id}
                  style={{
                    position: 'absolute',
                    left: `${pin.x * 100}%`,
                    top: `${pin.y * 100}%`,
                    width: '12px',
                    height: '12px',
                    fill: pin.type === '360' ? 'blue' : 'red',
                    borderRadius: '50%',
                    transform: `translate(-50%, -50%) scale(${1 / zoom})`,
                    cursor: 'pointer',
                    boxShadow:
                      pin.id === selectedPin?.id ? '0 0 10px 5px rgba(255, 0, 0, 0.8)' : 'none',
                  }}
                  onClick={() => setSelectedPin(pin)}
                />
              );
            })}
          </div>
        </section>

        {selectedPin && (
          <PinModal
            pin={selectedPin}
            pins={visiblePins}
            mode={mode}
            render360={render360}
            onClose={() => setSelectedPin(null)}
            onNavigate={setSelectedPin}
            onDelete={handleDelete}
          />
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- PdfViewer.test`
Expected: PASS (7 tests). jsdom may log "Not implemented: HTMLCanvasElement.prototype.getContext" — harmless; the implementation guards on a null context.

- [ ] **Step 5: Run the full suite**

Run: `npm test`
Expected: all tests pass.

- [ ] **Step 6: Commit**

```bash
git add src/pdf-viewer/ && git commit -m "feat: add PdfViewer with pin placement, zoom, pan, and filtering"
```

---

### Task 12: PlanAndPictureEditor (high-level component)

**Files:**
- Create: `src/editor/PlanAndPictureEditor.tsx`, `src/editor/editor.module.scss`
- Test: `src/editor/PlanAndPictureEditor.test.tsx`

The batteries-included component: owns pin state (seeded from `initialPins` on mount — later changes to `initialPins` do not reset state), tab state, and current-image selection. Emits `onChange({ pins })` after every add/remove. Carousel renders only in edit mode.

- [ ] **Step 1: Write failing test `src/editor/PlanAndPictureEditor.test.tsx`**

```tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const mockPage = {
  getViewport: vi.fn(() => ({ width: 800, height: 600 })),
  render: vi.fn(() => ({ promise: Promise.resolve() })),
};
const mockDoc = { numPages: 2, getPage: vi.fn(() => Promise.resolve(mockPage)), destroy: vi.fn() };

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: vi.fn(() => ({ promise: Promise.resolve(mockDoc) })),
}));

import { PlanAndPictureEditor } from './PlanAndPictureEditor';
import type { Pin, PinsByPage } from '../types';

const pages = [{ pageNumber: 1, pageName: 'Floor Plan' }];
const stills = [{ id: 'i1', url: 'https://x.com/i1.jpg' }];
const existingPin: Pin = { id: 'p1', x: 0.1, y: 0.1, page: 1, type: 'still', imageUrl: 'https://x.com/old.jpg' };
const initialPins: PinsByPage = { 1: [existingPin] };

function stubRect(canvas: HTMLElement) {
  canvas.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
}

describe('PlanAndPictureEditor', () => {
  it('shows the carousel in edit mode and hides it in view mode', () => {
    const { rerender } = render(
      <PlanAndPictureEditor pdf="https://x.com/doc.pdf" pages={pages} stillImages={stills} mode="edit" />,
    );
    expect(screen.getByRole('button', { name: 'Still pictures' })).toBeInTheDocument();
    rerender(
      <PlanAndPictureEditor pdf="https://x.com/doc.pdf" pages={pages} stillImages={stills} mode="view" />,
    );
    expect(screen.queryByRole('button', { name: 'Still pictures' })).not.toBeInTheDocument();
  });

  it('renders initial pins', async () => {
    render(
      <PlanAndPictureEditor pdf="https://x.com/doc.pdf" pages={pages} initialPins={initialPins} />,
    );
    await waitFor(() => expect(screen.getAllByTestId('pdf-pin')).toHaveLength(1));
  });

  it('adds a pin on double-click and emits onChange and onPinAdd', async () => {
    const onChange = vi.fn();
    const onPinAdd = vi.fn();
    const { container } = render(
      <PlanAndPictureEditor pdf="https://x.com/doc.pdf" pages={pages} stillImages={stills}
        mode="edit" onChange={onChange} onPinAdd={onPinAdd} />,
    );
    const canvas = container.querySelector('canvas')!;
    stubRect(canvas);
    fireEvent.doubleClick(canvas, { clientX: 400, clientY: 300 });
    expect(onPinAdd).toHaveBeenCalledWith(expect.objectContaining({ x: 0.5, y: 0.5, type: 'still' }));
    expect(onChange).toHaveBeenCalledWith({
      pins: { 1: [expect.objectContaining({ x: 0.5, y: 0.5 })] },
    });
    await waitFor(() => expect(screen.getAllByTestId('pdf-pin')).toHaveLength(1));
  });

  it('removes a pin via the modal and emits onChange and onPinRemove', async () => {
    const onChange = vi.fn();
    const onPinRemove = vi.fn();
    render(
      <PlanAndPictureEditor pdf="https://x.com/doc.pdf" pages={pages} stillImages={stills}
        mode="edit" initialPins={initialPins} onChange={onChange} onPinRemove={onPinRemove} />,
    );
    await waitFor(() => expect(screen.getAllByTestId('pdf-pin')).toHaveLength(1));
    fireEvent.click(screen.getByTestId('pdf-pin'));
    fireEvent.click(screen.getByRole('button', { name: 'Delete Marker' }));
    expect(onPinRemove).toHaveBeenCalledWith(existingPin);
    expect(onChange).toHaveBeenCalledWith({ pins: { 1: [] } });
    await waitFor(() => expect(screen.queryAllByTestId('pdf-pin')).toHaveLength(0));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- PlanAndPictureEditor`
Expected: FAIL — cannot resolve `./PlanAndPictureEditor`.

- [ ] **Step 3: Implement**

`src/editor/editor.module.scss` (from `PlanAndPicture.module.scss`'s `.content-container`):

```scss
.editor {
  display: flex;
  gap: 1rem;
  @media (max-width: 1368px) {
    flex-direction: column;
  }
}
```

`src/editor/PlanAndPictureEditor.tsx`:

```tsx
import { useState } from 'react';
import styles from './editor.module.scss';
import { TabbedCarousel } from '../tabbed-carousel/TabbedCarousel';
import { PdfViewer } from '../pdf-viewer/PdfViewer';
import type {
  EditorMode, ImageItem, PageInfo, Pin, PinsByPage, Render360, TabType,
} from '../types';

export interface PlanAndPictureEditorProps {
  /** PDF source — a Blob, or a URL that pdfjs fetches directly */
  pdf: Blob | string;
  pages: PageInfo[];
  stillImages?: ImageItem[];
  images360?: ImageItem[];
  /** Seeds internal pin state on mount; later changes are ignored */
  initialPins?: PinsByPage;
  mode?: EditorMode;
  /** Renders 360° images in the pin modal; falls back to a plain <img> */
  render360?: Render360;
  /** Carousel loading indicator (e.g. while the consumer filters used images) */
  imagesLoading?: boolean;
  onChange?: (event: { pins: PinsByPage }) => void;
  onPinAdd?: (pin: Pin) => void;
  onPinRemove?: (pin: Pin) => void;
}

export function PlanAndPictureEditor({
  pdf,
  pages,
  stillImages = [],
  images360 = [],
  initialPins = {},
  mode = 'view',
  render360,
  imagesLoading = false,
  onChange,
  onPinAdd,
  onPinRemove,
}: PlanAndPictureEditorProps) {
  const [pins, setPins] = useState<PinsByPage>(initialPins);
  const [activeTab, setActiveTab] = useState<TabType>('still');
  const [currentImage, setCurrentImage] = useState<ImageItem | null>(null);

  const handlePinAdd = (pin: Pin) => {
    const next = { ...pins, [pin.page]: [...(pins[pin.page] ?? []), pin] };
    setPins(next);
    onPinAdd?.(pin);
    onChange?.({ pins: next });
  };

  const handlePinRemove = (pin: Pin) => {
    const next = { ...pins, [pin.page]: (pins[pin.page] ?? []).filter((p) => p.id !== pin.id) };
    setPins(next);
    onPinRemove?.(pin);
    onChange?.({ pins: next });
  };

  return (
    <div className={styles.editor}>
      {mode === 'edit' && (
        <TabbedCarousel
          stillImages={stillImages}
          images360={images360}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onSelect={setCurrentImage}
          loading={imagesLoading}
        />
      )}
      <PdfViewer
        pdf={pdf}
        pages={pages}
        pins={pins}
        mode={mode}
        currentImage={currentImage}
        activeTab={activeTab}
        render360={render360}
        onPinAdd={handlePinAdd}
        onPinRemove={handlePinRemove}
      />
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- PlanAndPictureEditor`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/editor/ && git commit -m "feat: add high-level PlanAndPictureEditor component"
```

---

### Task 13: Public API and build verification

**Files:**
- Modify: `src/index.ts` (replace placeholder)
- Modify: `src/smoke.test.ts` (replace VERSION test)

- [ ] **Step 1: Replace `src/index.ts`**

```ts
export { PlanAndPictureEditor } from './editor/PlanAndPictureEditor';
export type { PlanAndPictureEditorProps } from './editor/PlanAndPictureEditor';
export { PdfViewer } from './pdf-viewer/PdfViewer';
export type { PdfViewerProps } from './pdf-viewer/PdfViewer';
export { usePdfDocument, setPdfWorkerSrc } from './pdf-viewer/usePdfDocument';
export type { UsePdfDocumentResult } from './pdf-viewer/usePdfDocument';
export { TabbedCarousel } from './tabbed-carousel/TabbedCarousel';
export type { TabbedCarouselProps } from './tabbed-carousel/TabbedCarousel';
export { PinModal } from './pin-modal/PinModal';
export type { PinModalProps } from './pin-modal/PinModal';
export { EditableHeading } from './editable-heading/EditableHeading';
export type { EditableHeadingProps } from './editable-heading/EditableHeading';
export { ImageTypeSelector } from './image-type-selector/ImageTypeSelector';
export type { ImageTypeSelectorProps } from './image-type-selector/ImageTypeSelector';
export { PdfPageSelect } from './pdf-page-select/PdfPageSelect';
export type { PdfPageSelectProps } from './pdf-page-select/PdfPageSelect';
export { LoadingSpinner } from './loading-spinner/LoadingSpinner';
export type {
  Pin, PinType, PageInfo, ImageItem, PinsByPage, EditorMode, TabType, PinFilter, Render360,
} from './types';
```

- [ ] **Step 2: Replace `src/smoke.test.ts` with a public-API test**

```ts
import * as api from './index';

describe('public API', () => {
  it('exports all documented components and hooks', () => {
    expect(api.PlanAndPictureEditor).toBeTypeOf('function');
    expect(api.PdfViewer).toBeTypeOf('function');
    expect(api.TabbedCarousel).toBeTypeOf('function');
    expect(api.PinModal).toBeTypeOf('function');
    expect(api.EditableHeading).toBeTypeOf('function');
    expect(api.ImageTypeSelector).toBeTypeOf('function');
    expect(api.PdfPageSelect).toBeTypeOf('function');
    expect(api.LoadingSpinner).toBeTypeOf('function');
    expect(api.usePdfDocument).toBeTypeOf('function');
    expect(api.setPdfWorkerSrc).toBeTypeOf('function');
  });
});
```

- [ ] **Step 3: Run full suite**

Run: `npm test`
Expected: all tests pass.

- [ ] **Step 4: Build and verify artifacts**

Run: `npm run build && ls dist`
Expected files: `index.js`, `index.cjs`, `index.d.ts`, `style.css`. If the CSS file has a different name, fix `build.lib.cssFileName` in `vite.config.ts` / the `./style.css` export in `package.json` so they agree.

Run: `grep -c "pdf.worker" dist/index.js`
Expected: ≥1 — the worker URL reference survived the build (pdfjs-dist is external, so consumers' bundlers resolve it).

- [ ] **Step 5: Commit**

```bash
git add src/index.ts src/smoke.test.ts && git commit -m "feat: define public API surface"
```

---

### Task 14: Playground app

**Files:**
- Create: `playground/index.html`, `playground/vite.config.ts`, `playground/main.tsx`, `playground/App.tsx`, `playground/scripts/make-sample.mjs`

A local dev app that imports the library from source. The sample PDF is generated with pdf-lib (devDependency, already installed in Task 1) and gitignored. Sample images are inline SVG data URIs — no network needed.

- [ ] **Step 1: Create `playground/scripts/make-sample.mjs`**

```js
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'sample.pdf');

const doc = await PDFDocument.create();
const font = await doc.embedFont(StandardFonts.HelveticaBold);
for (const [i, title] of ['Floor Plan', 'Elevations'].entries()) {
  const page = doc.addPage([792, 612]);
  page.drawText(`${title} (page ${i + 1})`, { x: 60, y: 540, size: 36, font, color: rgb(0.2, 0.2, 0.4) });
  page.drawRectangle({ x: 60, y: 80, width: 672, height: 420, borderColor: rgb(0.6, 0.6, 0.6), borderWidth: 2 });
}
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, await doc.save());
console.log(`wrote ${out}`);
```

- [ ] **Step 2: Create `playground/vite.config.ts`**

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [react()],
  resolve: {
    alias: {
      'pdf-pin-editor': fileURLToPath(new URL('../src/index.ts', import.meta.url)),
    },
  },
});
```

- [ ] **Step 3: Create `playground/index.html`**

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>pdf-pin-editor playground</title>
    <style>
      body { font-family: system-ui, sans-serif; margin: 2rem; background: #f4f4f6; }
    </style>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 4: Create `playground/main.tsx`**

```tsx
import { createRoot } from 'react-dom/client';
import { App } from './App';

createRoot(document.getElementById('root')!).render(<App />);
```

- [ ] **Step 5: Create `playground/App.tsx`**

```tsx
import { useState } from 'react';
import {
  PlanAndPictureEditor, EditableHeading,
  type ImageItem, type PinsByPage,
} from 'pdf-pin-editor';

function svgImage(label: string, color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="${color}"/><text x="200" y="160" font-size="32" text-anchor="middle" fill="white">${label}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const stillImages: ImageItem[] = [
  { id: 's1', url: svgImage('Still 1', '#7c3aed') },
  { id: 's2', url: svgImage('Still 2', '#2563eb') },
];
const images360: ImageItem[] = [{ id: 't1', url: svgImage('360 Pano', '#059669') }];

const pages = [
  { pageNumber: 1, pageName: 'Floor Plan' },
  { pageNumber: 2, pageName: 'Elevations' },
];

export function App() {
  const [planName, setPlanName] = useState('Untitled Plan');
  const [lastChange, setLastChange] = useState<PinsByPage>({});

  return (
    <div>
      <EditableHeading value={planName} onChange={setPlanName} editable />
      <p>Double-click the PDF to drop a pin with the selected carousel image. Click a pin to view/delete it.</p>
      <PlanAndPictureEditor
        pdf="/sample.pdf"
        pages={pages}
        stillImages={stillImages}
        images360={images360}
        mode="edit"
        render360={(src) => (
          <img src={src} alt="360 placeholder" style={{ width: '100%', filter: 'saturate(2)' }} />
        )}
        onChange={({ pins }) => setLastChange(pins)}
      />
      <pre style={{ background: '#fff', padding: '1rem', overflow: 'auto' }}>
        {JSON.stringify({ planName, pins: lastChange }, null, 2)}
      </pre>
    </div>
  );
}
```

- [ ] **Step 6: Generate the sample PDF and run the playground**

Run: `npm run playground:sample`
Expected: `wrote .../playground/public/sample.pdf`.

Run: `npm run playground`
Expected: Vite dev server starts. Open the printed URL and manually verify:
1. The PDF renders (page 1 "Floor Plan").
2. Double-click drops a red pin; switching to "360 pictures" tab and double-clicking drops a blue pin.
3. Clicking a pin opens the modal; arrows navigate; Delete Marker removes it.
4. Page select switches to "Elevations"; zoom +/- and drag-to-pan work.
5. The JSON dump at the bottom updates with each change.
6. Renaming the heading works (click pencil, type, Enter).

- [ ] **Step 7: Commit**

```bash
git add playground/ && git commit -m "feat: add playground app with generated sample PDF"
```

---

### Task 15: README, packaging verification

**Files:**
- Create: `README.md`

- [ ] **Step 1: Create `README.md`**

```markdown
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

The pdfjs worker is configured automatically via
`new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url)`, which works
in Vite and webpack 5. If your bundler can't resolve it:

```ts
import { setPdfWorkerSrc } from 'pdf-pin-editor';
setPdfWorkerSrc('/path/to/pdf.worker.min.mjs');
```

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
```

- [ ] **Step 2: Verify the packed tarball**

Run: `npm pack --dry-run`
Expected: tarball contains only `package.json`, `README.md`, and `dist/*` (index.js, index.cjs, index.d.ts, style.css). No `src/`, no `playground/`.

- [ ] **Step 3: Full final verification**

Run: `npm test && npm run build`
Expected: all tests pass, build succeeds.

- [ ] **Step 4: Commit**

```bash
git add README.md && git commit -m "docs: add README with usage and worker setup"
```

---

## Follow-ups (explicitly out of scope for this plan)

1. **Decide the final npm package name**, update `package.json`/README, `npm publish`.
2. **Rewire fazzad-dev** to consume the package: install the tarball (`npm pack` output), replace `PlanAndPicture.js` internals with `<PlanAndPictureEditor>` + `<EditableHeading>`, mapping S3 keys → `ImageItem.url`s, fazzad pins ↔ library `Pin`s (`dataType` ↔ `type`, `img` ↔ `imageUrl`), and passing `PannablePhoto` as `render360`. Verify side-by-side with the current page.
