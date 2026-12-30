import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderRoute } from '../../test/renderRoute';

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Resolves the pending fetch on demand, to observe the loading state. */
function deferredResponse(init: ResponseInit = { status: 200 }) {
  let resolve!: (response: Response) => void;
  fetchMock.mockImplementation(() => new Promise<Response>((done) => (resolve = done)));
  return () => resolve(new Response(null, init));
}

async function renderContact(path = '/en/contact') {
  const user = userEvent.setup();
  const view = renderRoute(path);
  await screen.findByRole('heading', { level: 1 });
  return { user, ...view };
}

async function fillValidForm(user: ReturnType<typeof userEvent.setup>, lang: 'fi' | 'en' = 'en') {
  const labels =
    lang === 'en'
      ? {
          name: 'Name',
          email: 'Email',
          subject: 'Subject',
          message: 'Message',
          option: 'General enquiry',
        }
      : {
          name: 'Nimi',
          email: 'Sähköposti',
          subject: 'Aihe',
          message: 'Viesti',
          option: 'Yleinen tiedustelu',
        };
  await user.type(screen.getByRole('textbox', { name: labels.name }), 'Maija Meikäläinen');
  await user.type(screen.getByRole('textbox', { name: labels.email }), 'maija@example.com');
  await user.selectOptions(screen.getByRole('combobox', { name: labels.subject }), labels.option);
  await user.type(screen.getByRole('textbox', { name: labels.message }), 'Hello{Enter}there');
}

const submitButton = (name: string | RegExp = 'Send message') =>
  screen.getByRole('button', { name });

describe('contact form fields', () => {
  it('marks required fields and labels the optional phone field', async () => {
    await renderContact();
    expect(screen.getByText('Fields marked with an asterisk (*) are required.')).toBeVisible();
    for (const name of ['Name', 'Email', 'Message']) {
      expect(screen.getByRole('textbox', { name })).toBeRequired();
    }
    expect(screen.getByRole('combobox', { name: 'Subject' })).toBeRequired();
    expect(screen.getByRole('textbox', { name: 'Phone (optional)' })).not.toBeRequired();
  });

  it('shows the Finnish privacy note with a link to the Finnish privacy notice', async () => {
    await renderContact('/fi/yhteydenotto');
    const note = screen.getByText(/^Lomakkeella antamiasi henkilötietoja/);
    expect(note).toHaveTextContent(
      'Lomakkeella antamiasi henkilötietoja käytetään yhteydenottosi käsittelyyn ja sinulle vastaamiseen. Tietoja käsitellään tietosuojaselosteen mukaisesti.',
    );
    expect(within(note).getByRole('link', { name: 'tietosuojaselosteen' })).toHaveAttribute(
      'href',
      '/fi/tietosuoja',
    );
    expect(screen.queryByText(/PLACEHOLDER/)).not.toBeInTheDocument();
  });

  it('shows the English privacy note with a link to the English privacy notice', async () => {
    await renderContact('/en/contact');
    const note = screen.getByText(/^Personal data submitted through this form/);
    expect(note).toHaveTextContent(
      'Personal data submitted through this form is used to handle your enquiry and respond to you. Your data is processed as described in our Privacy Notice.',
    );
    expect(within(note).getByRole('link', { name: 'Privacy Notice' })).toHaveAttribute(
      'href',
      '/en/privacy',
    );
    expect(screen.queryByText(/PLACEHOLDER/)).not.toBeInTheDocument();
  });
});

describe('contact form validation', () => {
  it('shows English errors, keeps values and focuses the first invalid field', async () => {
    const { user } = await renderContact();
    await user.type(screen.getByRole('textbox', { name: 'Email' }), 'not-an-email');
    await user.click(submitButton());

    const name = screen.getByRole('textbox', { name: 'Name' });
    expect(name).toHaveFocus();
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name).toHaveAccessibleDescription('Enter your name.');
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveAccessibleDescription(
      'Enter a valid email address, for example name@example.com.',
    );
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveValue('not-an-email');
    expect(screen.getByRole('combobox', { name: 'Subject' })).toHaveAccessibleDescription(
      'Choose a subject.',
    );
    expect(screen.getByRole('textbox', { name: 'Phone (optional)' })).not.toHaveAttribute(
      'aria-invalid',
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Please check the highlighted fields.');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows Finnish errors', async () => {
    const { user } = await renderContact('/fi/yhteydenotto');
    await user.click(submitButton('Lähetä viesti'));
    expect(screen.getByRole('textbox', { name: 'Nimi' })).toHaveAccessibleDescription(
      'Kirjoita nimesi.',
    );
    expect(screen.getByRole('textbox', { name: 'Sähköposti' })).toHaveAccessibleDescription(
      'Kirjoita sähköpostiosoitteesi.',
    );
    expect(screen.getByRole('combobox', { name: 'Aihe' })).toHaveAccessibleDescription(
      'Valitse aihe.',
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Tarkista merkityt kentät.');
  });

  it('validates the optional phone number only when given', async () => {
    const { user } = await renderContact();
    await fillValidForm(user);
    await user.type(screen.getByRole('textbox', { name: 'Phone (optional)' }), 'call me');
    await user.click(submitButton());
    expect(screen.getByRole('textbox', { name: 'Phone (optional)' })).toHaveAccessibleDescription(
      /Enter a valid phone number/,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('accepts a pasted phone number with no-break spaces and direction marks, and posts it normalised', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    const { user } = await renderContact();
    await fillValidForm(user);
    await user.click(screen.getByRole('textbox', { name: 'Phone (optional)' }));
    await user.paste('\u202a+358\u00a040\u202f123\u20074567\u202c');
    await user.click(submitButton());

    expect(await screen.findByRole('heading', { name: 'Message sent' })).toBeVisible();
    expect(new URLSearchParams(String(fetchMock.mock.calls[0]![1]?.body)).get('phone')).toBe(
      '+358 40 123 4567',
    );
  });

  it('rejects a pasted phone number containing a tab', async () => {
    const { user } = await renderContact();
    await fillValidForm(user);
    const phone = screen.getByRole('textbox', { name: 'Phone (optional)' });
    await user.click(phone);
    await user.paste('040\t123 4567');
    await user.click(submitButton());

    expect(phone).toHaveAccessibleDescription(/Enter a valid phone number/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('explains which characters a name cannot contain', async () => {
    const { user } = await renderContact();
    await fillValidForm(user);
    const name = screen.getByRole('textbox', { name: 'Name' });
    await user.clear(name);
    await user.type(name, 'CEO <ceo@example.fi>');
    await user.click(submitButton());

    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(name).toHaveAccessibleDescription(
      "Names can't contain <, > or @, or invisible control characters. If you pasted your name, try typing it instead.",
    );
    expect(name).toHaveFocus();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows the Finnish name-character error on Finnish pages', async () => {
    const { user } = await renderContact('/fi/yhteydenotto');
    await fillValidForm(user, 'fi');
    const name = screen.getByRole('textbox', { name: 'Nimi' });
    await user.clear(name);
    await user.click(name);
    await user.paste('Maija\u202eMeikäläinen');
    await user.click(submitButton('Lähetä viesti'));

    expect(name).toHaveAccessibleDescription(
      'Nimessä ei voi käyttää merkkejä <, > tai @ eikä näkymättömiä ohjausmerkkejä. Jos liitit nimen, kirjoita se uudelleen.',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps the message field rules and error text unchanged', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    const { user } = await renderContact();
    await fillValidForm(user);
    const message = screen.getByRole('textbox', { name: 'Message' });
    await user.clear(message);
    await user.click(message);
    await user.paste('bad \u0001 byte');
    await user.click(submitButton());

    expect(message).toHaveAccessibleDescription(
      /Remove line breaks and special control characters\./,
    );
    expect(fetchMock).not.toHaveBeenCalled();

    // Tabs, line breaks and <, >, @ remain allowed in the message.
    await user.clear(message);
    await user.paste('Line 1\nLine 2\twith a tab, <tags> & mail@example.com');
    await user.click(submitButton());
    expect(await screen.findByRole('heading', { name: 'Message sent' })).toBeVisible();
    expect(new URLSearchParams(String(fetchMock.mock.calls[0]![1]?.body)).get('message')).toBe(
      'Line 1\nLine 2\twith a tab, <tags> & mail@example.com',
    );
  });

  it('clears an error once the field is corrected', async () => {
    const { user } = await renderContact();
    await user.click(submitButton());
    const name = screen.getByRole('textbox', { name: 'Name' });
    await user.type(name, 'Maija');
    expect(name).not.toHaveAttribute('aria-invalid');
  });

  it('limits field lengths in the browser', async () => {
    await renderContact();
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute('maxlength', '100');
    expect(screen.getByRole('textbox', { name: 'Message' })).toHaveAttribute('maxlength', '5000');
  });
});

describe('contact form submission', () => {
  it('posts URL-encoded data to Netlify Forms and shows the success message', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    const { user } = await renderContact();
    await fillValidForm(user);
    await user.click(submitButton());

    expect(await screen.findByRole('heading', { name: 'Message sent' })).toHaveFocus();
    expect(
      screen.getByText(
        'Thank you for contacting us. We have received your message and will get back to you as soon as possible.',
      ),
    ).toBeVisible();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/fi');
    expect(init?.method).toBe('POST');
    expect(init?.headers).toEqual({ 'Content-Type': 'application/x-www-form-urlencoded' });
    expect(Object.fromEntries(new URLSearchParams(String(init?.body)))).toEqual({
      'form-name': 'contact',
      name: 'Maija Meikäläinen',
      email: 'maija@example.com',
      phone: '',
      subject: 'general',
      message: 'Hello\nthere',
      language: 'en',
      'bot-field': '',
    });
  });

  it('sends the page language for the confirmation email', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    const { user } = await renderContact('/fi/yhteydenotto');
    await fillValidForm(user, 'fi');
    await user.click(submitButton('Lähetä viesti'));
    await screen.findByRole('heading', { name: 'Viesti lähetetty' });
    expect(new URLSearchParams(String(fetchMock.mock.calls[0]![1]?.body)).get('language')).toBe(
      'fi',
    );
  });

  it('shows a loading state and ignores repeated clicks', async () => {
    const respond = deferredResponse();
    const { user } = await renderContact();
    await fillValidForm(user);
    await user.click(submitButton());

    const button = submitButton('Sending…');
    expect(button).toBeDisabled();
    await user.click(button);
    await user.click(button);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    respond();
    expect(await screen.findByRole('heading', { name: 'Message sent' })).toBeVisible();
  });

  it('shows a generic error, keeps the values and allows retrying', async () => {
    fetchMock.mockResolvedValueOnce(new Response('Internal details', { status: 500 }));
    const { user } = await renderContact();
    await fillValidForm(user);
    await user.click(submitButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Sorry, your message could not be sent. Please check your connection and try again in a moment.',
    );
    expect(screen.queryByText(/Internal details/)).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Maija Meikäläinen');
    expect(screen.getByRole('textbox', { name: 'Message' })).toHaveValue('Hello\nthere');
    expect(submitButton()).toBeEnabled();

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 200 }));
    await user.click(submitButton());
    expect(await screen.findByRole('heading', { name: 'Message sent' })).toBeVisible();
  });

  it('handles network failures', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    const { user } = await renderContact('/fi/yhteydenotto');
    await fillValidForm(user, 'fi');
    await user.click(submitButton('Lähetä viesti'));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Valitettavasti viestin lähettäminen epäonnistui/,
    );
  });

  it('times out a stalled request after 15 seconds and shows the generic error', async () => {
    // Stand in for the timeout signal so the abort can be triggered deterministically.
    const controller = new AbortController();
    const timeoutSpy = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal);
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        }),
    );
    try {
      const { user } = await renderContact();
      await fillValidForm(user);
      await user.click(submitButton());

      expect(timeoutSpy).toHaveBeenCalledWith(15_000);
      expect(fetchMock.mock.calls[0]![1]?.signal).toBe(controller.signal);
      expect(submitButton('Sending…')).toBeDisabled();

      controller.abort(new DOMException('The operation timed out.', 'TimeoutError'));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Sorry, your message could not be sent. Please check your connection and try again in a moment.',
      );
      expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Maija Meikäläinen');
      expect(submitButton()).toBeEnabled();
    } finally {
      timeoutSpy.mockRestore();
    }
  });

  it('does not send anything when the honeypot is filled', async () => {
    const { user, container } = await renderContact();
    await fillValidForm(user);
    const honeypot = container.querySelector<HTMLInputElement>('input[name="bot-field"]')!;
    expect(honeypot).toHaveAttribute('tabindex', '-1');
    expect(honeypot.closest('[aria-hidden="true"]')).not.toBeNull();
    honeypot.value = 'spam';
    await user.click(submitButton());
    expect(await screen.findByRole('heading', { name: 'Message sent' })).toBeVisible();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('contact subject', () => {
  it('preselects the subject from the URL and lets the visitor change it', async () => {
    const { user, router } = await renderContact('/en/contact?subject=live-lauteet');
    const subject = screen.getByRole('combobox', { name: 'Subject' });
    expect(subject).toHaveValue('live-lauteet');

    await user.selectOptions(subject, 'Other service enquiry');
    expect(subject).toHaveValue('other-service');
    expect(router.state.location.search).toBe('?subject=other-service');
  });

  it('ignores an unknown subject in the URL', async () => {
    await renderContact('/en/contact?subject=hacked');
    expect(screen.getByRole('combobox', { name: 'Subject' })).toHaveValue('');
  });

  it('keeps the selected subject when switching language', async () => {
    const { user, router } = await renderContact('/fi/yhteydenotto?subject=live-lauteet');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Aihe' }), 'Yleinen tiedustelu');

    const footer = within(screen.getByTestId('desktop-footer'));
    const english = footer.getByRole('link', { name: /^EN/ });
    expect(english).toHaveAttribute('href', '/en/contact?subject=general');
    await user.click(english);

    await screen.findByRole('heading', { level: 1, name: 'Contact' });
    expect(router.state.location.pathname).toBe('/en/contact');
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Subject' })).toHaveValue('general'),
    );
    expect(screen.getByRole('option', { name: 'General enquiry', selected: true })).toBeVisible();
  });

  it('drops an invalid subject when switching language', async () => {
    await renderContact('/fi/yhteydenotto?subject=nope');
    const footer = within(screen.getByTestId('desktop-footer'));
    expect(footer.getByRole('link', { name: /^EN/ })).toHaveAttribute('href', '/en/contact');
  });
});
