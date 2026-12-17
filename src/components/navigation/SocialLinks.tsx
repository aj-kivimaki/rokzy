import { useTranslation } from 'react-i18next';
import { socialLinks } from '../../data/socialLinks';
import styles from './SocialLinks.module.css';

export function SocialLinks() {
  const { t } = useTranslation();
  if (socialLinks.length === 0) return null;

  return (
    <ul className={styles.list} aria-label={t('social.label')}>
      {socialLinks.map((link) => (
        <li key={link.platform}>
          <a className={styles.link} href={link.url} target="_blank" rel="noopener noreferrer">
            {/* TODO: platform icon (SVG, currentColor) once platforms are confirmed. */}
            <span className="visually-hidden">{link.label}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
