// The requests: anyone asks for a song, and everyone sees what was asked and how far it is.
//
// Only the page for now: there is no server behind it. The requests shown are stand-ins (many, to see a long list), and one sent from here lives
// in this page until it is closed. Signing in and leaving an address are stand-ins too.

import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ago } from './songs.ts';
import { language } from './words.ts';
import { GoogleMark, TelegramMark } from './Marks.tsx';

interface Request {
    song: string;
    link: string;
    name: string;
    state: 'queued' | 'working';
    asked: Date;
}

const hour = 3_600_000;

export const standIns: Request[] = [
    { song: 'Сплин — Романс', link: '', name: 'Аня', state: 'working', asked: new Date(Date.now() - 30 * hour) },
    { song: 'Steely Dan — Aja', link: '', name: 'Миша', state: 'working', asked: new Date(Date.now() - 34 * hour) },
    { song: 'Jacob Collier — Hideaway', link: '', name: '', state: 'working', asked: new Date(Date.now() - 40 * hour) },
    { song: 'Radiohead — Paranoid Android', link: '', name: '', state: 'queued', asked: new Date(Date.now() - 5 * hour) },
    { song: 'Земфира — Искала', link: '', name: 'Лёша', state: 'queued', asked: new Date(Date.now() - 7 * hour) },
    { song: 'Stevie Wonder — Sir Duke', link: '', name: 'Катя', state: 'queued', asked: new Date(Date.now() - 9 * hour) },
    { song: 'Мумий Тролль — Утекай', link: '', name: '', state: 'queued', asked: new Date(Date.now() - 12 * hour) },
    { song: 'Queen — Bohemian Rhapsody', link: '', name: 'Дима', state: 'queued', asked: new Date(Date.now() - 15 * hour) },
    { song: 'Аквариум — Город золотой', link: '', name: '', state: 'queued', asked: new Date(Date.now() - 19 * hour) },
    { song: 'Snarky Puppy — Lingus', link: '', name: 'Игорь', state: 'queued', asked: new Date(Date.now() - 22 * hour) },
    { song: 'Би-2 — Серебро', link: '', name: '', state: 'queued', asked: new Date(Date.now() - 26 * hour) },
    { song: 'The Beatles — Something', link: '', name: 'Оля', state: 'queued', asked: new Date(Date.now() - 29 * hour) },
    { song: 'Кино — Кукушка', link: '', name: '', state: 'queued', asked: new Date(Date.now() - 33 * hour) },
    { song: 'Pink Floyd — Us and Them', link: '', name: 'Саша', state: 'queued', asked: new Date(Date.now() - 38 * hour) },
    { song: 'Ночные Снайперы — 31-я весна', link: '', name: '', state: 'queued', asked: new Date(Date.now() - 44 * hour) },
    { song: 'Jamiroquai — Virtual Insanity', link: '', name: '', state: 'queued', asked: new Date(Date.now() - 50 * hour) },
    { song: 'ДДТ — Что такое осень', link: '', name: 'Вова', state: 'queued', asked: new Date(Date.now() - 57 * hour) },
    { song: 'Elton John — Rocket Man', link: '', name: '', state: 'queued', asked: new Date(Date.now() - 63 * hour) },
    { song: 'Tom Misch — Movie', link: '', name: 'Лена', state: 'queued', asked: new Date(Date.now() - 70 * hour) },
    { song: 'Сплин — Выхода нет', link: '', name: '', state: 'queued', asked: new Date(Date.now() - 78 * hour) },
    { song: 'Sting — Fragile', link: '', name: '', state: 'queued', asked: new Date(Date.now() - 85 * hour) },
    { song: 'Nirvana — Lithium', link: '', name: 'Паша', state: 'queued', asked: new Date(Date.now() - 92 * hour) },
    { song: 'Агата Кристи — Опиум для никого', link: '', name: '', state: 'queued', asked: new Date(Date.now() - 100 * hour) },
    { song: 'Vulfpeck — Dean Town', link: '', name: '', state: 'queued', asked: new Date(Date.now() - 109 * hour) },
    { song: 'Alicia Keys — If I Ain’t Got You', link: '', name: 'Маша', state: 'queued', asked: new Date(Date.now() - 118 * hour) },
    { song: 'Сурганова и оркестр — Мураками', link: '', name: '', state: 'queued', asked: new Date(Date.now() - 127 * hour) },
    { song: 'Coldplay — Clocks', link: '', name: '', state: 'queued', asked: new Date(Date.now() - 137 * hour) },
    { song: 'Earth, Wind & Fire — September', link: '', name: 'Гена', state: 'queued', asked: new Date(Date.now() - 148 * hour) },
    { song: 'Ленинград — WWW', link: '', name: '', state: 'queued', asked: new Date(Date.now() - 160 * hour) },
    { song: 'Bill Withers — Just the Two of Us', link: '', name: '', state: 'queued', asked: new Date(Date.now() - 172 * hour) },
    { song: 'Гражданская оборона — Всё идёт по плану', link: '', name: 'Юра', state: 'queued', asked: new Date(Date.now() - 185 * hour) },
    { song: 'Daft Punk — Get Lucky', link: '', name: '', state: 'queued', asked: new Date(Date.now() - 199 * hour) },
    { song: 'Чайф — Ой-йо', link: '', name: '', state: 'queued', asked: new Date(Date.now() - 214 * hour) },
    { song: 'Michael Jackson — Human Nature', link: '', name: 'Ира', state: 'queued', asked: new Date(Date.now() - 230 * hour) },
    { song: 'Nautilus Pompilius — Крылья', link: '', name: '', state: 'queued', asked: new Date(Date.now() - 247 * hour) },
    { song: 'John Mayer — Neon', link: '', name: '', state: 'queued', asked: new Date(Date.now() - 265 * hour) },
    { song: 'Океан Ельзи — Обійми', link: '', name: 'Таня', state: 'queued', asked: new Date(Date.now() - 284 * hour) },
];

/** How many requests the list shows at first, and how many more each press adds. */
const first = 12;

/** After a request is sent: how to learn that it is done — signing in, or leaving an address. One notice, no more. */
function Notify() {
    const { t } = useTranslation();
    const [chosen, setChosen] = useState(false);

    function leave(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setChosen(true);
    }

    if (chosen) return <p className="requests-notify" role="status">{t('notifyDone')}</p>;

    return (
        <div className="requests-notify">
            <h3>{t('notify')}</h3>
            <p>{t('notifyOnce')}</p>
            <div className="requests-enter">
                <button type="button" onClick={() => setChosen(true)}><TelegramMark />{t('notifyTelegram')}</button>
                <button type="button" onClick={() => setChosen(true)}><GoogleMark />{t('notifyGoogle')}</button>
            </div>
            <form onSubmit={leave}>
                <label htmlFor="notify-mail">{t('notifyMail')}</label>
                <div className="requests-mail">
                    <input id="notify-mail" name="mail" type="email" required maxLength={200} autoComplete="email" />
                    <button type="submit">{t('notifySend')}</button>
                </div>
            </form>
        </div>
    );
}

export function Requests() {
    const { t } = useTranslation();
    const [requests, setRequests] = useState(standIns);
    const [sent, setSent] = useState(false);
    const [shown, setShown] = useState(first);

    function send(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = event.currentTarget;
        const filled = new FormData(form);
        const text = (name: string) => String(filled.get(name) ?? '').trim();
        setRequests([{ song: text('song'), link: text('link'), name: text('name'), state: 'queued', asked: new Date() }, ...requests]);
        setSent(true);
        form.reset();
    }

    return (
        <section className="requests">
            <div className="requests-ask">
                <h2>{t('ask')}</h2>
                <p className="requests-text">{t('askText')}</p>
                {sent ? (
                    <>
                        <p className="requests-taken" role="status">
                            <svg viewBox="0 0 48 48" aria-hidden="true">
                                <circle cx="24" cy="24" r="21" />
                                <path d="M16 19v3M32 19v3M14.5 28c2.300 4.200 5.500 6.300 9.500 6.300s7.200-2.100 9.500-6.300" />
                            </svg>
                            {t('askSent')}
                        </p>
                        <Notify />
                    </>
                ) : (
                    <form onSubmit={send}>
                        <label htmlFor="request-song">{t('askSong')}</label>
                        <input id="request-song" name="song" required maxLength={200} autoComplete="off" />
                        <label htmlFor="request-link">{t('askLink')}</label>
                        <input id="request-link" name="link" maxLength={1000} autoComplete="off" />
                        <label htmlFor="request-name">{t('askName')}</label>
                        <input id="request-name" name="name" maxLength={60} autoComplete="nickname" />
                        <div className="requests-send">
                            <button type="submit">{t('askSend')}</button>
                        </div>
                    </form>
                )}
            </div>

            <div className="requests-list">
                <h3>{t('asked')} <i>{requests.length}</i></h3>
                <ul>
                    {requests.slice(0, shown).map(request => (
                        <li key={`${request.song} ${request.asked.getTime()}`}>
                            <span className="requests-song">{request.song}</span>
                            <span className={`requests-state requests-${request.state}`}>{t(request.state)}</span>
                            <span className="requests-who">
                                {request.name && `${request.name}, `}
                                <time dateTime={request.asked.toISOString()}>{ago(request.asked, language)}</time>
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
