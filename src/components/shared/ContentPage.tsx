import type { ReactNode } from 'react';
import { useDocumentTitle } from '../../utils/useDocumentTitle';
import styles from './ContentPage.module.css';

interface ContentPageProps {
  title: string;
  /** Rendered above the heading, e.g. a back link. */
  before?: ReactNode;
  children?: ReactNode;
}

/** Standard page body: centred column, uppercase H1 and document title. */
export function ContentPage({ title, before, children }: ContentPageProps) {
  useDocumentTitle(title);
  return (
    <div className={styles.page}>
      {before}
      <h1 className={styles.title}>{title}</h1>
      {children}
    </div>
  );
}
