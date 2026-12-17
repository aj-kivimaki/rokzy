import { useTranslation } from 'react-i18next';
import type { ContentImage } from '../../data/types';
import { useCurrentLanguage } from '../../i18n/useCurrentLanguage';
import styles from './ImageFrame.module.css';

interface ImageFrameProps {
  image: ContentImage | undefined;
  /** Above-the-fold images load eagerly; everything else is lazy-loaded. */
  priority?: boolean;
  className?: string;
}

/**
 * 16:9 image frame with `object-fit: cover` and per-image `objectPosition`.
 * When the client image is still missing, renders a clearly marked placeholder
 * (decorative: the surrounding title already names the content).
 */
export function ImageFrame({ image, priority = false, className }: ImageFrameProps) {
  const { t } = useTranslation();
  const language = useCurrentLanguage();
  const frameClass = `${styles.frame} ${className ?? ''}`;

  if (!image) {
    return (
      <div className={`${frameClass} ${styles.placeholder}`} aria-hidden="true">
        [{t('placeholder.label')}] {t('content.imagePending')}
      </div>
    );
  }

  return (
    <div className={frameClass}>
      <img
        className={styles.image}
        src={image.src}
        alt={image.alt[language] ?? ''}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : undefined}
        style={image.objectPosition ? { objectPosition: image.objectPosition } : undefined}
      />
    </div>
  );
}
