import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { ContentImage } from '../../data/types';
import { ContentPage } from '../shared/ContentPage';
import { ImageFrame } from './ImageFrame';
import styles from './DetailPage.module.css';

interface DetailPageProps {
  title: string;
  /** Subtitle under the heading, e.g. a service tagline. */
  subtitle?: string;
  back: { to: string; label: string };
  image: ContentImage | undefined;
  /** Key facts shown under the title (date, location, …). */
  facts?: readonly { label: string; value: ReactNode }[];
  /** Paragraphs of body text. */
  paragraphs: readonly string[];
  gallery?: readonly ContentImage[];
  /** Extra sections after the body text: CTA, links, … */
  children?: ReactNode;
}

/** Shared template for event and service detail pages. */
export function DetailPage({
  title,
  subtitle,
  back,
  image,
  facts,
  paragraphs,
  gallery,
  children,
}: DetailPageProps) {
  const { t } = useTranslation();

  return (
    <ContentPage
      title={title}
      subtitle={subtitle}
      before={
        <Link className={styles.back} to={back.to}>
          <span aria-hidden="true">←</span> {back.label}
        </Link>
      }
    >
      <div className={styles.layout}>
        <ImageFrame image={image} priority className={styles.hero} />

        <div className={styles.content}>
          {facts && facts.length > 0 && (
            <dl className={styles.facts}>
              {facts.map((fact) => (
                <div key={fact.label} className={styles.fact}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
          )}

          <div className={styles.text}>
            {paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>

          {children}
        </div>
      </div>

      {gallery && gallery.length > 0 && (
        <section className={styles.gallery} aria-label={t('content.gallery')}>
          <ul className={styles.galleryList}>
            {gallery.map((galleryImage) => (
              <li key={galleryImage.src}>
                <ImageFrame image={galleryImage} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </ContentPage>
  );
}
