import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { useCurrentLanguage } from '../../../i18n/useCurrentLanguage';
import {
  CONTACT_SUBJECT_PARAM,
  CONTACT_SUBJECTS,
  isContactSubjectId,
} from '../data/contactSubjects';
import styles from './ContactSubjectField.module.css';

/**
 * Subject select of the contact form. Preselected from `?subject=<id>` (e.g. by the
 * Live & Lauteet CTA); unknown values are ignored. The visitor can always change it.
 * The rest of the form (validation, submission) is built in the contact-form stage.
 */
export function ContactSubjectField() {
  const { t } = useTranslation();
  const language = useCurrentLanguage();
  const id = useId();
  const [searchParams] = useSearchParams();
  const param = searchParams.get(CONTACT_SUBJECT_PARAM);
  const preselected = isContactSubjectId(param) ? param : '';

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {t('contact.subjectLabel')}
      </label>
      {/* Keyed so a new ?subject= on the same page re-applies the preselection. */}
      <select
        key={preselected}
        id={id}
        name="subject"
        className={styles.select}
        defaultValue={preselected}
      >
        <option value="" disabled>
          {t('contact.subjectPrompt')}
        </option>
        {CONTACT_SUBJECTS.map((subject) => (
          <option key={subject.id} value={subject.id}>
            {subject.label[language]}
          </option>
        ))}
      </select>
    </div>
  );
}
