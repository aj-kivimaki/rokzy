import { useDocumentTitle } from '../../utils/useDocumentTitle';
import { PlaceholderNotice } from './PlaceholderNotice';
import styles from './PlaceholderPage.module.css';

interface PlaceholderPageProps {
  title: string;
}

/** Temporary page body used until each page's real content stage. */
export function PlaceholderPage({ title }: PlaceholderPageProps) {
  useDocumentTitle(title);
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{title}</h1>
      <PlaceholderNotice />
    </div>
  );
}
