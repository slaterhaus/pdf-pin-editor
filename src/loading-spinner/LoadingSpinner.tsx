import styles from './loading-spinner.module.scss';

export function LoadingSpinner() {
  return (
    <div className={styles.spinner} role="progressbar" aria-label="Loading">
      <div className={styles.circle} />
    </div>
  );
}
