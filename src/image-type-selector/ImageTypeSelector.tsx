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
