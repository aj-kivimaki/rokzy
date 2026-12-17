import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { SUPPORTED_LANGUAGES } from '../../i18n/languages';
import { useCurrentLanguage } from '../../i18n/useCurrentLanguage';
import { getLanguageSwitchPath } from '../../routes/routeTable';
import { translateSlug } from '../../routes/slugTranslation';
import { saveLanguage } from '../../utils/languagePreference';
import styles from './LanguageSwitcher.module.css';

interface LanguageSwitcherProps {
  onSwitch?: () => void;
}

/**
 * Links to the equivalent page in each language (or that language's home page
 * when no equivalent exists). Rendered as links, not buttons, so the target is
 * crawlable and works with modifier-clicks.
 */
export function LanguageSwitcher({ onSwitch }: LanguageSwitcherProps) {
  const { t } = useTranslation();
  const current = useCurrentLanguage();
  const { pathname } = useLocation();

  return (
    <ul className={styles.list} aria-label={t('language.label')}>
      {SUPPORTED_LANGUAGES.map((language) => (
        <li key={language}>
          <Link
            className={styles.link}
            to={getLanguageSwitchPath(pathname, language, translateSlug)}
            hrefLang={language}
            lang={language}
            aria-current={language === current ? 'true' : undefined}
            onClick={() => {
              saveLanguage(language);
              onSwitch?.();
            }}
          >
            {/* Accessible name contains the visible code (WCAG 2.5.3 Label in Name). */}
            <span aria-hidden="true">{language.toUpperCase()}</span>
            <span className="visually-hidden">
              {`${language.toUpperCase()} – ${t(`language.${language}`)}`}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
