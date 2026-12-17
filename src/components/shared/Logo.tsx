import { useTranslation } from 'react-i18next';
import { EMBLEM } from '../../brand/logoAssets';
import styles from './Logo.module.css';

interface LogoProps {
  size: 'small' | 'large';
  /** Inside a link that already has an accessible name: hide the image from assistive tech. */
  decorative?: boolean;
}

/**
 * Rendered widths in CSS pixels, matching Logo.module.css, so the browser picks the
 * smallest sufficient srcset variant for the device pixel ratio.
 */
const SIZES = {
  // .small: 2.5rem tall (3rem from 768px) at the emblem's 974:578 aspect ratio.
  small: '(min-width: 768px) 81px, 68px',
  // .large: min(32rem, 85vw) wide.
  large: '(min-width: 603px) 512px, 85vw',
} as const;

/**
 * The client's ROKZY EVENTS emblem (without the tagline, which the home page shows as
 * translatable text). Generated from brand/source/ – see scripts/generate-brand-assets.mjs.
 */
export function Logo({ size, decorative = false }: LogoProps) {
  const { t } = useTranslation();
  return (
    <img
      className={`${styles.logo} ${styles[size]}`}
      src={EMBLEM.src}
      srcSet={EMBLEM.srcSet}
      sizes={SIZES[size]}
      width={EMBLEM.width}
      height={EMBLEM.height}
      alt={decorative ? '' : t('brand.name')}
      decoding="async"
      // The large logo is the home page's main (LCP) element.
      fetchPriority={size === 'large' ? 'high' : undefined}
    />
  );
}
