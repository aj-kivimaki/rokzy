import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ContentPage } from '../../../components/shared/ContentPage';
import { useCurrentLanguage } from '../../../i18n/useCurrentLanguage';
import { pathFor } from '../../../routes/routeTable';
import { PRIVACY_NOTICE, type PrivacyBlock } from '../data/privacyNotice';
import styles from './PrivacyPage.module.css';

export default function PrivacyPage() {
  const { t } = useTranslation();
  const language = useCurrentLanguage();
  const notice = PRIVACY_NOTICE[language];

  const renderBlock = (block: PrivacyBlock, index: number) => {
    switch (block.type) {
      case 'paragraph':
        return <p key={index}>{block.text}</p>;
      case 'list':
        return (
          <ul key={index} className={styles.list}>
            {block.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        );
      case 'link':
        return (
          <p key={index}>
            <Link className={styles.link} to={pathFor(language, block.page)}>
              {block.text}
            </Link>
          </p>
        );
      case 'email':
        return (
          <p key={index}>
            {block.label}{' '}
            <a className={styles.link} href={`mailto:${block.address}`}>
              {block.address}
            </a>
          </p>
        );
    }
  };

  return (
    <ContentPage title={t('nav.privacy')} subtitle={notice.subtitle}>
      <div className={styles.content}>
        <p>{notice.intro}</p>
        {notice.sections.map((section) => (
          <section key={section.id} aria-labelledby={`privacy-${section.id}`}>
            <h2 id={`privacy-${section.id}`} className={styles.heading}>
              {section.heading}
            </h2>
            {section.blocks.map(renderBlock)}
          </section>
        ))}
        <p className={styles.updated}>{notice.updated}</p>
      </div>
    </ContentPage>
  );
}
