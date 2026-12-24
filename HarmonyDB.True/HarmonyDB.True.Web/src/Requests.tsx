// The requests: anyone asks for a song, and everyone sees what is asked for and how far it is, by the song's name. One
// just sent is not in the list: it is shown once it has been looked at.

import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Refused } from './api.ts';
import { AskingHands, GoogleMark, TelegramMark } from './Marks.tsx';
import { ask, lastSent, signIn, tellByEmail, useRequests, type Sent } from './requests.ts';
import { ago } from './songs.ts';
import { language } from './words.ts';

/** How many requests the list shows at first, and how many more each press adds. */
const first = 12;

const inOrder = new Intl.Collator(language, { numeric: true });

function field(form: HTMLFormElement, name: string): string {
    return String(new FormData(form).get(name) ?? '').trim();
}

/** After a request is sent: how to learn that it is done — signing in, or leaving an address. One notice, no more. */
function Notify({ sent, outcome }: { sent: Sent; outcome: string | null }) {
    const { t } = useTranslation();
    const [state, setState] = useState<'asking' | 'busy' | 'told' | 'failed'>(outcome === null ? 'asking' : outcome === 'ok' ? 'told' : 'failed');

    function run(step: () => Promise<void>, then: 'busy' | 'told') {
        setState('busy');
        step().then(() => setState(then), (error: unknown) => {
            console.error(error);
            setState('failed');
        });
    }

    function leave(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const mail = field(event.currentTarget, 'mail');
        run(() => tellByEmail(sent, mail), 'told');
    }

    if (state === 'told') return <p className="requests-notify" role="status">{t('notifyDone')}</p>;

    return (
        <div className="requests-notify">
            <h2>{t('notify')}</h2>
            <p>{t('notifyOnce')}</p>
            {sent.signInProviders.length > 0 && (
                <div className="requests-enter">
                    {sent.signInProviders.includes('telegram') && (
                        <button type="button" disabled={state === 'busy'} onClick={() => run(() => signIn(sent, 'telegram'), 'busy')}><TelegramMark />{t('notifyTelegram')}</button>
                    )}
                    {sent.signInProviders.includes('google') && (
                        <button type="button" disabled={state === 'busy'} onClick={() => run(() => signIn(sent, 'google'), 'busy')}><GoogleMark />{t('notifyGoogle')}</button>
                    )}
                </div>
            )}
            <form onSubmit={leave}>
                <label htmlFor="notify-mail">{t(sent.signInProviders.length > 0 ? 'notifyMail' : 'notifyMailOnly')}</label>
                <div className="requests-mail">
                    <input id="notify-mail" name="mail" type="email" required maxLength={1000} autoComplete="email" />
                    <button type="submit" disabled={state === 'busy'}>{t('notifySend')}</button>
                </div>
            </form>
            {state === 'failed' && <p className="requests-failed" role="alert">{t('notifyFailed')}</p>}
        </div>
    );
}

function Ask() {
    const { t } = useTranslation();
    // back from a sign-in at a provider: its outcome is in the address, the request it was for is kept in the tab
    const [parameters, setParameters] = useSearchParams();
    const outcome = parameters.get('notice');
    const [sent, setSent] = useState<Sent | null>(null);
    const [state, setState] = useState<'asking' | 'busy' | 'tooMany' | 'failed'>('asking');

    useEffect(() => {
        if (outcome !== null) setSent(lastSent());
    }, [outcome]);

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = event.currentTarget;
        setState('busy');
        ask({ song: field(form, 'song'), link: field(form, 'link'), name: field(form, 'name') }).then(setSent, (error: unknown) => {
            console.error(error);
            setState(error instanceof Refused && error.status === 429 ? 'tooMany' : 'failed');
        });
    }

    function again() {
        setSent(null);
        setState('asking');
        // the outcome was the request's before
        setParameters({}, { replace: true, preventScrollReset: true });
    }

    if (sent) {
        return (
            <>
                <p className="requests-taken" role="status">
                    <svg viewBox="0 0 48 48" aria-hidden="true">
                        <circle cx="24" cy="24" r="21" />
                        <path d="M16 19v3M32 19v3M14.5 28c2.300 4.200 5.500 6.300 9.500 6.300s7.200-2.100 9.500-6.300" />
                    </svg>
                    {t('askSent')}
                </p>
                <p className="requests-text">{t('askSentHow')}</p>
                <Notify sent={sent} outcome={outcome} />
                <button type="button" className="requests-more" onClick={again}>{t('askAgain')}</button>
            </>
        );
    }

    return (
        <form onSubmit={submit}>
            <label htmlFor="request-song">{t('askSong')}</label>
            <input id="request-song" name="song" required maxLength={1000} autoComplete="off" />
            <label htmlFor="request-link">{t('askLink')}</label>
            <input id="request-link" name="link" maxLength={1000} autoComplete="off" />
            <label htmlFor="request-name">{t('askName')}</label>
            <input id="request-name" name="name" maxLength={1000} autoComplete="nickname" />
            <div className="requests-send">
                <button type="submit" disabled={state === 'busy'}><AskingHands />{t('askSend')}</button>
                {state === 'tooMany' && <p className="requests-failed" role="alert">{t('askTooMany')}</p>}
                {state === 'failed' && <p className="requests-failed" role="alert">{t('askFailed')}</p>}
            </div>
        </form>
    );
}

export function Requests() {
    const { t } = useTranslation();
    const read = useRequests();
    const [shown, setShown] = useState(first);
    const requests = Array.isArray(read) ? [...read].sort((one, other) => inOrder.compare(one.song, other.song)) : [];

    return (
        <section className="requests">
            <div className="requests-ask">
                <h1>{t('ask')}</h1>
                <p className="requests-text">{t('askText')}</p>
                <Ask />
            </div>

            <div className="requests-list">
                <h2>{t('asked')} {requests.length > 0 && <i>{requests.length}</i>}</h2>
                {read === 'failed' && <p className="requests-failed">{t('requestsFailed')}</p>}
                <ul>
                    {requests.slice(0, shown).map(request => (
                        // (the spaces are for those who read the text alone, a search engine: on the page each stands in its place)
                        <li key={request.id}>
                            <span className="requests-song">{request.song}</span>{' '}
                            <span className={`requests-state requests-${request.state}`}>{t(request.state)}</span>{' '}
                            <span className="requests-who">
                                {request.name && `${request.name}, `}
                                <time dateTime={request.asked} suppressHydrationWarning>{ago(request.asked, language)}</time>
                            </span>
                        </li>
                    ))}
                </ul>
                {requests.length > shown && (
                    <button type="button" className="requests-more" onClick={() => setShown(shown + first)}>
                        {t('askedMore', { number: requests.length - shown })}
                    </button>
                )}
            </div>
        </section>
    );
}
