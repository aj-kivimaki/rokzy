import type { ReactNode } from 'react';
import styles from './ContentPage.module.css';

interface ContentPageProps {
  title: string;
  /** Subtitle under the heading, e.g. a service tagline; groups both in an `<hgroup>`. */
  subtitle?: string;
  /** Rendered above the heading, e.g. a back link. */
  before?: ReactNode;
  children?: ReactNode;
}

/** Standard page body: centred column and uppercase H1. Head metadata: see SiteLayout. */
export function ContentPage({ title, subtitle, before, children }: ContentPageProps) {
  return (
    <div className={styles.page}>
      {before}
      {subtitle ? (
        <hgroup className={styles.heading}>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.subtitle}>{subtitle}</p>
        </hgroup>
      ) : (
        <h1 className={styles.title}>{title}</h1>
      )}
      {children}
    </div>
  );
}
