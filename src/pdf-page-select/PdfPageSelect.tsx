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
