import type { MouseEvent, ReactNode } from 'react';
import styles from './pin-modal.module.scss';
import { ChevronLeftIcon, ChevronRightIcon } from 'pdf-pin-editor';
import type { EditorMode, Pin } from 'pdf-pin-editor';

export interface PinModalProps {
  pin: Pin;
  pins: Pin[];
  mode: EditorMode;
  render360?: (src: string) => ReactNode;
  onClose: () => void;
  onNavigate: (pin: Pin) => void;
  onDelete: (pin: Pin) => void;
}

export function PinModal({ pin, pins, mode, render360, onClose, onNavigate, onDelete }: PinModalProps) {
  const imageUrl = pin.imageUrl as string | undefined;
  const fileName = imageUrl ? imageUrl.replace(/.*\//, '') : `Pin ${pin.id.slice(0, 6)}`;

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

  const pinType = pin.type as string | undefined;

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
          style={{ paddingTop: pinType === '360' ? 0 : '75%' }}
        >
          {pins.length > 1 && (
            <button type="button" aria-label="Previous image"
              className={`${styles.arrow} ${styles['left-arrow']}`} onClick={() => navigate('prev')}>
              <ChevronLeftIcon />
            </button>
          )}
          {imageUrl && pinType === 'still' && <img src={imageUrl} alt={fileName} />}
          {imageUrl && pinType === '360' &&
            (render360 ? render360(imageUrl) : <img src={imageUrl} alt={fileName} />)}
          {pins.length > 1 && (
            <button type="button" aria-label="Next image"
              className={`${styles.arrow} ${styles['right-arrow']}`} onClick={() => navigate('next')}>
              <ChevronRightIcon />
            </button>
          )}
        </div>
        {mode === 'edit' && (
          <div className={styles['modal-footer']}>
            <button type="button" className={styles['delete-button']} onClick={() => onDelete(pin)}>
              Delete Marker
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
