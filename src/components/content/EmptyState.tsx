import styles from './EmptyState.module.css';

/** Short message shown in place of an empty list. */
export function EmptyState({ children }: { children: string }) {
  return <p className={styles.empty}>{children}</p>;
}
