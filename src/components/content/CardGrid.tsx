import type { ReactNode } from 'react';
import styles from './CardGrid.module.css';

interface CardGridProps<T> {
  items: readonly T[];
  getKey: (item: T) => string;
  renderItem: (item: T) => ReactNode;
}

/** Responsive list of cards: one column on mobile, two on tablet, three on desktop. */
export function CardGrid<T>({ items, getKey, renderItem }: CardGridProps<T>) {
  return (
    <ul className={styles.grid}>
      {items.map((item) => (
        <li key={getKey(item)}>{renderItem(item)}</li>
      ))}
    </ul>
  );
}
