import type { ReactNode } from 'react';
import styles from './ContentPage.module.css';

interface ContentPageProps {
  title: string;
  /** Rendered above the heading, e.g. a back link. */
  before?: ReactNode;
  children?: ReactNode;
}

/** Standard page body: centred column and uppercase H1. Head metadata: see SiteLayout. */
export function ContentPage({ title, before, children }: ContentPageProps) {
  return (
    <div className={styles.page}>
      {before}
      <h1 className={styles.title}>{title}</h1>
      {children}
    </div>
  );
}
