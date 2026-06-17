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
