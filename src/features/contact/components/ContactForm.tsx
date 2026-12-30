import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { useCurrentLanguage } from '../../../i18n/useCurrentLanguage';
import { useIsClient } from '../../../utils/useIsClient';
import { pathFor } from '../../../routes/routeTable';
import {
  CONTACT_FIELD_LIMITS,
  CONTACT_FORM_NAME,
  contactFormSchema,
  fieldErrors,
  HONEYPOT_FIELD,
  type ContactErrorCode,
  type ContactField,
  type ContactFieldErrors,
} from '../contactSchema';
import {
  CONTACT_SUBJECT_PARAM,
  CONTACT_SUBJECTS,
  isContactSubjectId,
} from '../data/contactSubjects';
import { submitContactForm } from '../submitContactForm';
import styles from './ContactForm.module.css';

type TextField = Exclude<ContactField, 'subject'>;
type Status = 'idle' | 'submitting' | 'success' | 'error';

const FIELD_ORDER: readonly ContactField[] = ['name', 'email', 'phone', 'subject', 'message'];
const EMPTY_VALUES: Record<TextField, string> = { name: '', email: '', phone: '', message: '' };
const REQUIRED_MESSAGES = {
  name: 'contact.errors.nameRequired',
  email: 'contact.errors.emailRequired',
  subject: 'contact.errors.subjectRequired',
  message: 'contact.errors.messageRequired',
} as const;

/**
 * Contact form, submitted to Netlify Forms. Validation uses the Zod schema shared with
 * the `submission-created` function.
 *
 * The subject lives in the URL (`?subject=<id>`): the Live & Lauteet CTA preselects it,
 * the visitor can change it, and the language switcher carries it to the other
 * language. Unknown values are ignored.
 */
export function ContactForm() {
  const { t } = useTranslation();
  const language = useCurrentLanguage();
  const formId = useId();
  const [searchParams, setSearchParams] = useSearchParams();
  const param = searchParams.get(CONTACT_SUBJECT_PARAM);
  // Prerendered with no subject; `?subject=` is applied right after hydration.
  const isClient = useIsClient();
  const subject = isClient && isContactSubjectId(param) ? param : '';

  const [values, setValues] = useState(EMPTY_VALUES);
  const [errors, setErrors] = useState<ContactFieldErrors>({});
  const [attempted, setAttempted] = useState(false);
  const [status, setStatus] = useState<Status>('idle');
  // Synchronous guard: state updates are async, a fast double click must not post twice.
  const submittingRef = useRef(false);
  const honeypotRef = useRef<HTMLInputElement>(null);
  const successRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (status === 'success') successRef.current?.focus();
  }, [status]);

  const ids = (field: ContactField) => ({
    input: `${formId}-${field}`,
    error: `${formId}-${field}-error`,
    hint: `${formId}-${field}-hint`,
  });

  const validate = (next: Record<TextField, string>, nextSubject: string) =>
    contactFormSchema.safeParse({ ...next, subject: nextSubject });

  const updateValue = (field: TextField, value: string) => {
    const next = { ...values, [field]: value };
    setValues(next);
    if (attempted) {
      const result = validate(next, subject);
      setErrors(result.success ? {} : fieldErrors(result.error));
    }
  };

  const updateSubject = (value: string) => {
    setSearchParams(
      (params) => {
        params.set(CONTACT_SUBJECT_PARAM, value);
        return params;
      },
      { replace: true, preventScrollReset: true },
    );
    if (attempted) {
      const result = validate(values, value);
      setErrors(result.success ? {} : fieldErrors(result.error));
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) return;

    setAttempted(true);
    const result = validate(values, subject);
    if (!result.success) {
      const nextErrors = fieldErrors(result.error);
      setErrors(nextErrors);
      setStatus('idle');
      const first = FIELD_ORDER.find((field) => nextErrors[field]);
      if (first) document.getElementById(ids(first).input)?.focus();
      return;
    }
    setErrors({});

    // A filled honeypot means a bot: show success without sending anything.
    if (honeypotRef.current?.value) {
      setStatus('success');
      return;
    }

    submittingRef.current = true;
    setStatus('submitting');
    try {
      await submitContactForm(result.data, language);
      setStatus('success');
    } catch {
      // Technical details are not shown to visitors; entered values are kept.
      setStatus('error');
    } finally {
      submittingRef.current = false;
    }
  };

  if (status === 'success') {
    return (
      <div className={styles.success} role="status">
        <h2 ref={successRef} tabIndex={-1} className={styles.successTitle}>
          {t('contact.successTitle')}
        </h2>
        <p>{t('contact.successBody')}</p>
      </div>
    );
  }

  const errorText = (field: ContactField, code: ContactErrorCode): string => {
    switch (code) {
      case 'required':
        // Phone is optional, so it never reports `required`.
        return t(REQUIRED_MESSAGES[field === 'phone' ? 'name' : field]);
      case 'tooLong':
        return t('contact.errors.tooLong', {
          max: CONTACT_FIELD_LIMITS[field as keyof typeof CONTACT_FIELD_LIMITS],
        });
      case 'invalidEmail':
        return t('contact.errors.emailInvalid');
      case 'invalidPhone':
        return t('contact.errors.phoneInvalid');
      case 'invalidCharacters':
        // The name has its own character rules (no <, > or @), so its own message.
        return t(
          field === 'name'
            ? 'contact.errors.nameInvalidCharacters'
            : 'contact.errors.invalidCharacters',
        );
    }
  };

  const fieldProps = (field: ContactField, hint = false) => {
    const error = errors[field];
    const describedBy = [hint && ids(field).hint, error && ids(field).error].filter(Boolean);
    return {
      id: ids(field).input,
      name: field,
      'aria-invalid': error ? true : undefined,
      'aria-describedby': describedBy.length ? describedBy.join(' ') : undefined,
    } as const;
  };

  const renderField = (
    field: ContactField,
    control: ReactNode,
    { required = true, hint }: { required?: boolean; hint?: ReactNode } = {},
  ) => {
    const error = errors[field];
    const label = field === 'subject' ? t('contact.fields.subject') : t(`contact.fields.${field}`);
    return (
      <div className={styles.field}>
        <label htmlFor={ids(field).input} className={styles.label}>
          {label}
          {required ? (
            <span className={styles.requiredMark} aria-hidden="true">
              {' *'}
            </span>
          ) : (
            <>
              {' '}
              <span className={styles.optional}>{`(${t('contact.optional')})`}</span>
            </>
          )}
        </label>
        {control}
        {hint && (
          <p id={ids(field).hint} className={styles.hint}>
            {hint}
          </p>
        )}
        {error && (
          <p id={ids(field).error} className={styles.error}>
            {errorText(field, error)}
          </p>
        )}
      </div>
    );
  };

  const submitting = status === 'submitting';
  const hasErrors = Object.keys(errors).length > 0;

  return (
    <form
      className={styles.form}
      name={CONTACT_FORM_NAME}
      method="post"
      noValidate
      aria-busy={submitting || undefined}
      onSubmit={handleSubmit}
    >
      <p className={styles.requiredHint}>{t('contact.requiredHint')}</p>

      {/* Honeypot: hidden from people and assistive technology, filled only by bots. */}
      <div className={styles.honeypot} aria-hidden="true">
        <label>
          {t('contact.honeypotLabel')}
          <input
            ref={honeypotRef}
            type="text"
            name={HONEYPOT_FIELD}
            tabIndex={-1}
            autoComplete="off"
          />
        </label>
      </div>

      {renderField(
        'name',
        <input
          {...fieldProps('name')}
          className={styles.input}
          type="text"
          autoComplete="name"
          required
          maxLength={CONTACT_FIELD_LIMITS.name}
          value={values.name}
          onChange={(event) => updateValue('name', event.target.value)}
        />,
      )}

      {renderField(
        'email',
        <input
          {...fieldProps('email')}
          className={styles.input}
          type="email"
          autoComplete="email"
          inputMode="email"
          spellCheck={false}
          required
          maxLength={CONTACT_FIELD_LIMITS.email}
          value={values.email}
          onChange={(event) => updateValue('email', event.target.value)}
        />,
      )}

      {renderField(
        'phone',
        <input
          {...fieldProps('phone')}
          className={styles.input}
          type="tel"
          autoComplete="tel"
          maxLength={CONTACT_FIELD_LIMITS.phone}
          value={values.phone}
          onChange={(event) => updateValue('phone', event.target.value)}
        />,
        { required: false },
      )}

      {renderField(
        'subject',
        <select
          {...fieldProps('subject')}
          className={styles.input}
          required
          value={subject}
          onChange={(event) => updateSubject(event.target.value)}
        >
          <option value="" disabled>
            {t('contact.fields.subjectPrompt')}
          </option>
          {CONTACT_SUBJECTS.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label[language]}
            </option>
          ))}
        </select>,
      )}

      {renderField(
        'message',
        <textarea
          {...fieldProps('message', true)}
          className={`${styles.input} ${styles.textarea}`}
          rows={8}
          required
          maxLength={CONTACT_FIELD_LIMITS.message}
          value={values.message}
          onChange={(event) => updateValue('message', event.target.value)}
        />,
        {
          hint: t('contact.characterCount', {
            count: values.message.length,
            max: CONTACT_FIELD_LIMITS.message,
          }),
        },
      )}

      {hasErrors && (
        <p className={styles.error} role="alert">
          {t('contact.errors.summary')}
        </p>
      )}
      {status === 'error' && (
        <p className={styles.failure} role="alert">
          {t('contact.failure')}
        </p>
      )}

      <button type="submit" className={styles.submit} disabled={submitting}>
        {submitting ? t('contact.submitting') : t('contact.submit')}
      </button>

      <p className={styles.privacy}>
        <Trans
          i18nKey="contact.privacyNote"
          components={{ noticeLink: <Link to={pathFor(language, 'privacy')} /> }}
        />
      </p>
    </form>
  );
}
