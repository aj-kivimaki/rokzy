import { useTranslation } from 'react-i18next';
import styles from './Logo.module.css';

interface LogoProps {
  size: 'small' | 'large';
}

/**
 * PLACEHOLDER – replace with the client's logo asset (public/logos/) when supplied.
 * Do not redraw or approximate the real logo here.
 */
export function Logo({ size }: LogoProps) {
  const { t } = useTranslation();
  return (
    <span className={`${styles.logo} ${styles[size]}`} role="img" aria-label={t('brand.name')}>
      <span aria-hidden="true" className={styles.name}>
        {t('brand.name')}
      </span>
      <span aria-hidden="true" className={styles.tag}>
        {t('brand.logoPlaceholder')}
      </span>
    </span>
  );
}
