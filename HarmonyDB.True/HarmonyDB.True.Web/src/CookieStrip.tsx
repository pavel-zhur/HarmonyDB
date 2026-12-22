// The strip about cookies, at the bottom of the window until it is answered: the visit counters wait for its yes.

import { useTranslation } from 'react-i18next';
import { useAnswer } from './counters.ts';

export function CookieStrip() {
    const { t } = useTranslation();
    const [answer, give] = useAnswer();
    if (answer !== null) return null;

    return (
        <section className="cookies" aria-label={t('cookies')}>
            <p>{t('cookies')}</p>
            <div>
                <button type="button" onClick={() => { give('no'); }}>{t('cookiesNo')}</button>
                <button type="button" className="cookies-yes" onClick={() => { give('yes'); }}>{t('cookiesYes')}</button>
            </div>
        </section>
    );
}
