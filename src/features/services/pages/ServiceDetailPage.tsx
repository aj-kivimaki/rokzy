import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import buttonStyles from '../../../components/content/ButtonLink.module.css';
import { DetailPage } from '../../../components/content/DetailPage';
import { findBySlug } from '../../../data/content';
import { useCurrentLanguage } from '../../../i18n/useCurrentLanguage';
import { pathFor } from '../../../routes/routeTable';
import { contactPathWithSubject } from '../../contact/data/contactSubjects';
import NotFoundPage from '../../notFound/pages/NotFoundPage';
import { services } from '../data/services';

/** Data-driven service page. Unknown or untranslated slugs render the 404 page. */
export default function ServiceDetailPage() {
  const { t } = useTranslation();
  const language = useCurrentLanguage();
  const entry = findBySlug(services, language, useParams().slug);
  if (!entry) return <NotFoundPage />;

  const { item, text } = entry;
  const ctaLabel = item.cta?.label[language];

  return (
    <DetailPage
      title={text.name}
      subtitle={text.tagline}
      back={{ to: pathFor(language, 'services'), label: t('services.backToList') }}
      image={item.image}
      facts={text.facts}
      paragraphs={text.description?.length ? text.description : [text.summary]}
      gallery={item.gallery}
    >
      {item.cta && ctaLabel && (
        <Link
          className={buttonStyles.button}
          to={contactPathWithSubject(language, item.cta.contactSubject)}
        >
          {ctaLabel}
        </Link>
      )}
    </DetailPage>
  );
}
