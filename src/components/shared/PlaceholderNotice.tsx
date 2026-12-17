import { useTranslation } from 'react-i18next';
import styles from './PlaceholderNotice.module.css';

/** Clearly labelled stand-in for client-supplied copy. */
export function PlaceholderNotice() {
  const { t } = useTranslation();
  return (
    <p className={styles.notice}>
      <strong>[{t('placeholder.label')}]</strong> {t('placeholder.pendingContent')}
    </p>
  );
}
