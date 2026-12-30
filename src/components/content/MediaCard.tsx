import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { ContentImage } from '../../data/types';
import { ImageFrame } from './ImageFrame';
import styles from './MediaCard.module.css';

interface MediaCardProps {
  to: string;
  title: string;
  /** Subtitle under the title, e.g. a service tagline. Not part of the link name. */
  subtitle?: string;
  image: ContentImage | undefined;
  /** Small line above the summary, e.g. the event date. */
  meta?: ReactNode;
  summary?: string;
  /** Heading level inside the page outline. */
  headingLevel?: 2 | 3;
}

/**
 * Image card whose whole surface is one link. The link sits on the title (so its
 * accessible name is just the title) and a pseudo-element stretches it over the card.
 * The focus ring is drawn on that pseudo-element, around the whole card.
 */
export function MediaCard({
  to,
  title,
  subtitle,
  image,
  meta,
  summary,
  headingLevel = 2,
}: MediaCardProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <article className={styles.card}>
      <ImageFrame image={image} className={styles.media} />
      <div className={styles.body}>
        <Heading className={styles.title}>
          <Link className={styles.link} to={to}>
            {title}
          </Link>
        </Heading>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        {meta && <p className={styles.meta}>{meta}</p>}
        {summary && <p className={styles.summary}>{summary}</p>}
      </div>
    </article>
  );
}
