export type TabType = 'still' | '360';
export type EditorMode = 'edit' | 'view';

export interface Pin {
  id: string;
  /** Horizontal position, normalized 0–1 relative to page width */
  x: number;
  /** Vertical position, normalized 0–1 relative to page height */
  y: number;
  page: number;
  [key: string]: unknown;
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
