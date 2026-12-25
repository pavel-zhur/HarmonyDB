// The home page: how a song is worked out. What is taken from the recording and from the internet, who works it out,
// what comes out. On a wide screen three boxes one under another with arrows between; on a phone the sources are tiles,
// two in a row (home.css).

import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useHead } from './head.ts';
import { requestsAddress, songAddress, songsAddress } from './places.ts';
import { useRequests } from './requests.ts';
import { AskingHands } from './Marks.tsx';
import { mineFirst, useSongs } from './songs.ts';
import { language } from './words.ts';
import './home.css';

/** What is made and what is being made: five of those chosen for this page of each, and the ways on. */
function Now() {
    const { t } = useTranslation();
    const songs = useSongs();
    const made = Array.isArray(songs) ? songs : [];
    const chosen = mineFirst(made.filter(song => song.onHome), language).slice(0, 5);
    const requests = useRequests();
    const doing = Array.isArray(requests) ? requests : [];
    const asked = mineFirst(doing.filter(request => request.onHome), language).slice(0, 5);

    return (
        <div className="home-now">
            <section>
                <h2><Link to={songsAddress}>{t('menuDone')}{made.length > 0 && <> <i>{made.length}</i></>}</Link></h2>
                <p className="when">{t('menuDoneSince')}</p>
                <ul>
                    {chosen.map(song => (
                        <li key={song.id} className="row">
                            <b><Link className="row-link" to={songAddress(song)}>{song.title}</Link></b>
                            <span>{song.artists.join(', ')}</span>
                        </li>
                    ))}
                </ul>
                <Link to={songsAddress}>{t('more')}</Link>
            </section>
            <section>
                <h2><Link to={requestsAddress}>{t('menuDoing')} {doing.length > 0 && <i>{doing.length}</i>}</Link></h2>
                <p className="when">{t('menuDoingHow')}</p>
                <ul>
                    {asked.map(request => (
                        <li key={request.id} className="row">
                            <b><Link className="row-link" to={requestsAddress}>{request.song}</Link></b>
                        </li>
                    ))}
                </ul>
                <Link className="ask" to={requestsAddress}>
                    <AskingHands />
                    <span>
                        {t('menuAsk')}
                        <small>{t('menuAskHow')}</small>
                    </span>
                </Link>
            </section>
        </div>
    );
}

export function Home() {
    const { t } = useTranslation();
    useHead(t('homeHead'), { description: t('homeSays') });

    return (
        <main className="map">
            <h1>
                {t('lead')}
            </h1>
            <Now />
            <section className="box take">
                <div className="head">
                    <h2>
                        <span className="no">
                            1
                        </span>
                        {t('take')}
                    </h2>
                    <p className="say">
                        {t('takeText')}
                    </p>
                </div>
                <figure>
                    <div className="src">
                        <b>
                            {t('recording')}
                        </b>
                        <svg className="wave" viewBox="0 0 200 24" preserveAspectRatio="none" aria-hidden="true">
                            <path d="M3 10V14M8 7V17M13 9V15M18 4V20M23 8V16M28 6V18M33 10V14M38 3V21M43 7V17M48 9V15M53 5V19M58 8V16M63 10V14M68 6V18M73 2V22M78 7V17M83 9V15M88 5V19M93 8V16M98 10V14M103 4V20M108 7V17M113 9V15M118 6V18M123 3V21M128 8V16M133 10V14M138 5V19M143 7V17M148 9V15M153 4V20M158 8V16M163 6V18M168 10V14M173 7V17M178 5V19M183 9V15M188 8V16M193 10V14M198 11V13" />
                        </svg>
                    </div>
                    <ol className="lanes">
                        <li className="lane">
                            <svg className="pic" viewBox="0 0 104 44" aria-hidden="true">
                                <path className="l-r" d="M2 4.5H102M2 11.5H102M2 18.5H102M2 25.5H102M2 32.5H102M2 39.5H102" />
                                <path className="l-c" d="M14 4.5H40M52 4.5H88" />
                                <path className="l-k dots" d="M4 11.5H100" />
                                <path className="l-k" d="M4 18.5H30M36 18.5H62M68 18.5H98M22 25.5H58M70 25.5H96M4 32.5H18M44 32.5H74M60 39.5H100" />
                            </svg>
                            <div>
                                <b>
                                    {t('stems')}
                                    <em>
                                        {t('models2')}
                                    </em>
                                </b>
                                <span className="what">
                                    {t('stemsWhat')}
                                </span>
                            </div>
                        </li>
                        <li className="lane">
                            <svg className="pic" viewBox="0 0 104 44" aria-hidden="true">
                                <text className="t-q" x="8" y="9">
                                    4/4
                                </text>
                                <path className="l-q" d="M4 34H100M12 25V34M20 25V34M28 25V34M44 25V34M52 25V34M60 25V34M76 25V34M84 25V34M92 25V34" />
                                <path className="l-k2" d="M4 13V34M36 13V34M68 13V34M100 13V34" />
                            </svg>
                            <div>
                                <b>
                                    {t('beats')}
                                    <em>
                                        {t('models1')}
                                    </em>
                                </b>
                                <span className="what">
                                    {t('beatsWhat')}
                                </span>
                            </div>
                        </li>
                        <li className="lane">
                            <svg className="pic" viewBox="0 0 104 44" aria-hidden="true">
                                <rect className="bx" x="2" y="11" width="23.5" height="22" rx="3" />
                                <rect className="bx" x="27.5" y="11" width="23.5" height="22" rx="3" />
                                <rect className="bx" x="53" y="11" width="23.5" height="22" rx="3" />
                                <rect className="bx" x="78.5" y="11" width="23.5" height="22" rx="3" />
                                <text x="13.7" y="25.2" textAnchor="middle">
                                    Am7
                                </text>
                                <text x="39.2" y="25.2" textAnchor="middle">
                                    Dm7
                                </text>
                                <text x="64.7" y="25.2" textAnchor="middle">
                                    G7
                                </text>
                                <text x="90.2" y="25.2" textAnchor="middle">
                                    C
                                </text>
                            </svg>
                            <div>
                                <b>
                                    {t('chords')}
                                    <em>
                                        {t('models1')}
                                    </em>
                                </b>
                                <span className="what">
                                    {t('chordsWhat')}
                                </span>
                            </div>
                        </li>
                        <li className="lane">
                            <svg className="pic" viewBox="0 0 104 44" aria-hidden="true">
                                <rect className="bx-w" x="2" y="13" width="12" height="18" rx="3" />
                                <rect className="bx" x="16" y="13" width="26" height="18" rx="3" />
                                <rect className="bx-m" x="44" y="13" width="22" height="18" rx="3" />
                                <rect className="bx" x="68" y="13" width="20" height="18" rx="3" />
                                <rect className="bx-m" x="90" y="13" width="12" height="18" rx="3" />
                                <text className="t-q" x="8" y="25.2" textAnchor="middle">
                                    {t('partIntro')}
                                </text>
                                <text x="29" y="25.2" textAnchor="middle">
                                    {t('partVerse')}
                                </text>
                                <text className="t-m" x="55" y="25.2" textAnchor="middle">
                                    {t('partChorus')}
                                </text>
                                <text x="78" y="25.2" textAnchor="middle">
                                    {t('partVerse')}
                                </text>
                                <text className="t-m" x="96" y="25.2" textAnchor="middle">
                                    {t('partChorus')}
                                </text>
                            </svg>
                            <div>
                                <b>
                                    {t('parts')}
                                    <em>
                                        {t('models1')}
                                    </em>
                                </b>
                                <span className="what">
                                    {t('partsWhat')}
                                </span>
                            </div>
                        </li>
                        <li className="lane">
                            <svg className="pic" viewBox="0 0 104 44" aria-hidden="true">
                                <text className="t-s" x="4" y="17">
                                    Fly
                                </text>
                                <text className="t-s" x="25" y="17">
                                    me
                                </text>
                                <text className="t-s" x="45" y="17">
                                    to
                                </text>
                                <text className="t-s" x="59" y="17">
                                    the
                                </text>
                                <text className="t-s" x="78" y="17">
                                    moon
                                </text>
                                <path className="l-q" d="M2 35H102" />
                                <path className="l-c1" d="M5 22V35M26 22V35M46 22V35M60 22V35M79 22V35" />
                            </svg>
                            <div>
                                <b>
                                    {t('words')}
                                    <em>
                                        {t('models2')}
                                    </em>
                                </b>
                                <span className="what">
                                    {t('wordsWhat')}
                                </span>
                            </div>
                        </li>
                        <li className="lane">
                            <svg className="pic" viewBox="0 0 104 44" aria-hidden="true">
                                <g className="f-q">
                                    <circle cx="6" cy="5" r="1.3" />
                                    <circle cx="22" cy="5" r="1.3" />
                                    <circle cx="38" cy="5" r="1.3" />
                                    <circle cx="54" cy="5" r="1.3" />
                                    <circle cx="70" cy="5" r="1.3" />
                                    <circle cx="86" cy="5" r="1.3" />
                                </g>
                                <g className="f-k">
                                    <rect x="4" y="27" width="10" height="3" rx="1.5" />
                                    <rect x="16" y="23" width="8" height="3" rx="1.5" />
                                    <rect x="26" y="19" width="12" height="3" rx="1.5" />
                                    <rect x="40" y="23" width="8" height="3" rx="1.5" />
                                    <rect x="50" y="15" width="14" height="3" rx="1.5" />
                                    <rect x="66" y="19" width="8" height="3" rx="1.5" />
                                    <rect x="76" y="12" width="10" height="3" rx="1.5" />
                                    <rect x="88" y="15" width="12" height="3" rx="1.5" />
                                </g>
                                <g className="f-c">
                                    <rect x="4" y="38" width="22" height="3" rx="1.5" />
                                    <rect x="28" y="38" width="20" height="3" rx="1.5" />
                                    <rect x="50" y="35" width="24" height="3" rx="1.5" />
                                    <rect x="76" y="38" width="24" height="3" rx="1.5" />
                                </g>
                            </svg>
                            <div>
                                <b>
                                    {t('notes')}
                                    <em>
                                        {t('models3')}
                                    </em>
                                </b>
                                <span className="what">
                                    {t('notesWhat')}
                                </span>
                            </div>
                        </li>
                    </ol>
                    <div className="src net">
                        <b>
                            {t('internet')}
                        </b>
                        <span>
                            {t('internetWhat')}
                        </span>
                    </div>
                    <ol className="lanes">
                        <li className="lane">
                            <svg className="pic" viewBox="0 0 104 44" aria-hidden="true">
                                <path className="l-q" d="M6 3V41" />
                                <path className="l-c1" d="M6 9H12M6 22H12M6 35H12" />
                                <text className="t-s" x="16" y="12">
                                    Fly me to the moon
                                </text>
                                <text className="t-s" x="16" y="25">
                                    Let me play among
                                </text>
                                <text className="t-s" x="16" y="38">
                                    the stars
                                </text>
                            </svg>
                            <div>
                                <b>
                                    {t('timedLyrics')}
                                <em>
                                    {t('services2')}
                                </em>
                                </b>
                            </div>
                        </li>
                        <li className="lane">
                            <svg className="pic" viewBox="0 0 104 44" aria-hidden="true">
                                <text x="4" y="8">
                                    Am7
                                </text>
                                <text x="56" y="8">
                                    Dm7
                                </text>
                                <text className="t-s" x="4" y="18">
                                    Fly me to the moon
                                </text>
                                <text x="4" y="30">
                                    G7
                                </text>
                                <text x="56" y="30">
                                    C
                                </text>
                                <text className="t-s" x="4" y="40">
                                    Let me play among
                                </text>
                            </svg>
                            <div>
                                <b>
                                    {t('charts')}
                                <em>
                                    {t('sites6')}
                                </em>
                                </b>
                            </div>
                        </li>
                    </ol>
                </figure>
            </section>
            <div className="down" aria-hidden="true">
            </div>
            <section className="box claude">
                <h2>
                    <span className="no">
                        2
                    </span>
                    {t('claude')}
                </h2>
                <div className="groups">
                    <div className="group">
                        <h3>
                            {t('reads')}
                        </h3>
                        <ul>
                            <li>
                                <b>
                                    {t('reads1')}
                                </b>
                            </li>
                            <li>
                                <b>
                                    {t('reads2')}
                                </b>
                            </li>
                        </ul>
                    </div>
                    <div className="group">
                        <h3>
                            {t('knows')}
                        </h3>
                        <ul>
                            <li>
                                <b>
                                    {t('knows1')}
                                </b>
                                <dl className="errs">
                                    <dt>
                                        {t('errEngine')}
                                    </dt>
                                    <dd>
                                        {t('errEngineHow')}
                                    </dd>
                                    <dt>
                                        {t('errParts')}
                                    </dt>
                                    <dd>
                                        {t('errPartsHow')}
                                    </dd>
                                    <dt>
                                        {t('errPeople')}
                                    </dt>
                                    <dd>
                                        {t('errPeopleHow')}
                                    </dd>
                                </dl>
                            </li>
                            <li>
                                <b>
                                    {t('knows2')}
                                </b>
                                {' '}
                                {t('knows2More')}
                            </li>
                        </ul>
                    </div>
                    <div className="group">
                        <h3>
                            {t('decides')}
                        </h3>
                        <ul>
                            <li>
                                <b>
                                    {t('checks')}
                                </b>
                                {' '}
                                {t('checksMore')}
                            </li>
                            <li>
                                <b>
                                    {t('settles')}
                                </b>
                                {' '}
                                {t('settlesMore')}
                            </li>
                            <li>
                                <b>
                                    {t('inspects')}
                                </b>
                                {' '}
                                {t('inspectsMore')}
                            </li>
                        </ul>
                    </div>
                </div>
            </section>
            <div className="down" aria-hidden="true">
            </div>
            <section className="box out">
                <h2>
                    <span className="no">
                        3
                    </span>
                    {t('result')}
                </h2>
                <p className="say">
                    {t('resultText')}
                </p>
                <ol className="seven">
                    <li>
                        <svg className="pic" viewBox="0 0 120 64" aria-hidden="true">
                            <path className="l-k1" d="M3 5V29" />
                            <path className="l-q1" d="M11.75 26V29M25.25 26V29M38.75 26V29M52.25 26V29" />
                            <rect className="bx" x="5.0" y="8" width="52.5" height="15" rx="3" />
                            <text className="t-7" x="7.5" y="18.6">
                                Am7
                            </text>
                            <path className="l-k1" d="M61 5V29" />
                            <path className="l-q1" d="M69.75 26V29M83.25 26V29M96.75 26V29M110.25 26V29" />
                            <rect className="bx" x="63.0" y="8" width="52.5" height="15" rx="3" />
                            <text className="t-7" x="65.5" y="18.6">
                                Dm7
                            </text>
                            <path className="l-k1" d="M3 35V59" />
                            <path className="l-q1" d="M11.75 56V59M25.25 56V59M38.75 56V59M52.25 56V59" />
                            <rect className="bx" x="5.0" y="38" width="25.5" height="15" rx="3" />
                            <text className="t-7" x="7.5" y="48.6">
                                Bm7b5
                            </text>
                            <rect className="f-c" x="32.0" y="38" width="25.5" height="15" rx="3" />
                            <text className="t-7 t-p" x="34.5" y="48.6">
                                F7
                            </text>
                            <path className="l-k1" d="M61 35V59" />
                            <path className="l-q1" d="M69.75 56V59M83.25 56V59M96.75 56V59M110.25 56V59" />
                            <rect className="bx" x="63.0" y="38" width="52.5" height="15" rx="3" />
                            <text className="t-7" x="65.5" y="48.6">
                                E7
                            </text>
                            <path className="l-k1" d="M117.5 5V29M117.5 35V59" />
                        </svg>
                        <b>
                            {t('chords')}
                        </b>
                        <span>
                            {t('chordsHow')}
                        </span>
                    </li>
                    <li>
                        <svg className="pic" viewBox="0 0 120 64" aria-hidden="true">
                            <path className="l-q" d="M4 15V21M8 11V25M12 14V22M16 7V29M20 12V24M24 9V27M28 15V21M32 6V30M36 11V25M40 14V22M44 8V28M48 12V24M52 15V21M56 9V27M60 5V31M64 11V25M68 14V22M72 8V28M76 12V24M80 15V21M84 7V29M88 11V25M92 14V22M96 9V27M100 6V30M104 12V24M108 15V21M112 10V26M116 14V22" />
                            <rect className="bx" x="2" y="40" width="30" height="16" rx="3" />
                            <rect className="f-c" x="34" y="40" width="26" height="16" rx="3" />
                            <rect className="bx" x="62" y="40" width="34" height="16" rx="3" />
                            <rect className="bx" x="98" y="40" width="20" height="16" rx="3" />
                            <text className="t-7" x="6" y="51">
                                Am7
                            </text>
                            <text className="t-7 t-p" x="38" y="51">
                                Dm7
                            </text>
                            <text className="t-7" x="66" y="51">
                                G7
                            </text>
                            <text className="t-7" x="102" y="51">
                                C
                            </text>
                            <path className="l-k2" d="M44 2V60" />
                        </svg>
                        <b>
                            {t('timeline')}
                        </b>
                        <span>
                            {t('timelineHow')}
                        </span>
                    </li>
                    <li>
                        <svg className="pic" viewBox="0 0 120 64" aria-hidden="true">
                            <rect className="f-c" x="63" y="5" width="25" height="12" rx="3" />
                            <rect className="bx" x="63" y="18" width="30" height="12" rx="3" />
                            <text x="5" y="14">
                                Am7
                            </text>
                            <text className="t-p" x="66" y="14">
                                Dm7
                            </text>
                            <text className="t-s" x="5" y="27">
                                Fly me to the
                            </text>
                            <text className="t-s" x="66" y="27">
                                moon
                            </text>
                            <text x="5" y="44">
                                G7
                            </text>
                            <text x="66" y="44">
                                C
                            </text>
                            <text className="t-s" x="5" y="56">
                                Let me play
                            </text>
                            <text className="t-s" x="66" y="56">
                                among
                            </text>
                        </svg>
                        <b>
                            {t('lyricsChords')}
                        </b>
                        <span>
                            {t('lyricsChordsHow')}
                        </span>
                    </li>
                    <li>
                        <svg className="pic" viewBox="0 0 120 64" aria-hidden="true">
                            <rect className="bx" x="33" y="6" width="26" height="42" rx="3" />
                            <text className="t-7" x="9" y="16">
                                Bm7b5
                            </text>
                            <text className="t-7" x="37" y="16">
                                F7
                            </text>
                            <text className="t-7" x="67" y="16">
                                E7
                            </text>
                            <path className="l-q1" d="M4 28H116M4 32H116M4 36H116M4 40H116M4 44H116" />
                            <path className="l-k1" d="M4 28V44M60 28V44M116 28V44" />
                            <path className="bx-o" strokeWidth="1.4" d="M9 36l4-4 4 4-4 4zM37 36l4-4 4 4-4 4zM67 36l4-4 4 4-4 4z" />
                            <path className="l-k1" d="M17 36V22M45 36V22" />
                        </svg>
                        <b>
                            {t('leadSheet')}
                        </b>
                        <span>
                            {t('leadSheetHow')}
                        </span>
                    </li>
                    <li>
                        <svg className="pic" viewBox="0 0 120 64" aria-hidden="true">
                            <rect className="bx" x="62" y="3" width="54" height="58" rx="2" />
                            <path className="l-q1" d="M8 6H116M8 8.4H116M8 10.8H116M8 13.2H116M8 15.6H116M8 27H116M8 29.4H116M8 31.8H116M8 34.2H116M8 36.6H116M8 48H116M8 50.4H116M8 52.8H116M8 55.2H116M8 57.6H116" />
                            <path className="l-k1" d="M8 6V57.6M62 6V15.6M62 27V36.6M62 48V57.6M116 6V15.6M116 27V36.6M116 48V57.6" />
                            <g className="f-k">
                                <ellipse cx="20" cy="10.8" rx="2.4" ry="1.8" />
                                <ellipse cx="33" cy="8.4" rx="2.4" ry="1.8" />
                                <ellipse cx="46" cy="13.2" rx="2.4" ry="1.8" />
                                <ellipse cx="74" cy="10.8" rx="2.4" ry="1.8" />
                                <ellipse cx="88" cy="13.2" rx="2.4" ry="1.8" />
                                <ellipse cx="102" cy="8.4" rx="2.4" ry="1.8" />
                                <ellipse cx="20" cy="34.2" rx="2.4" ry="1.8" />
                                <ellipse cx="46" cy="31.8" rx="2.4" ry="1.8" />
                                <ellipse cx="74" cy="36.6" rx="2.4" ry="1.8" />
                                <ellipse cx="102" cy="34.2" rx="2.4" ry="1.8" />
                                <ellipse cx="20" cy="55.2" rx="2.4" ry="1.8" />
                                <ellipse cx="46" cy="52.8" rx="2.4" ry="1.8" />
                                <ellipse cx="74" cy="55.2" rx="2.4" ry="1.8" />
                                <ellipse cx="102" cy="52.8" rx="2.4" ry="1.8" />
                            </g>
                            <path className="l-k1" d="M22.2 10.6V3.2M35.2 8.2V1.4M48.2 13V5.6M76.2 10.6V3.2M90.2 13V5.6M104.2 8.2V1.4M22.2 34V26.4M48.2 31.6V24M76.2 36.4V28.8M104.2 34V26.4" />
                            <path className="l-k1" d="M18.6 46.6l2.8 2.8M21.4 46.6l-2.8 2.8M31.6 46.6l2.8 2.8M34.4 46.6l-2.8 2.8M44.6 46.6l2.8 2.8M47.4 46.6l-2.8 2.8M72.6 46.6l2.8 2.8M75.4 46.6l-2.8 2.8M86.6 46.6l2.8 2.8M89.4 46.6l-2.8 2.8M100.6 46.6l2.8 2.8M103.4 46.6l-2.8 2.8" />
                            <path className="l-c1" d="M74 3V61" />
                        </svg>
                        <b>
                            {t('score')}
                        </b>
                        <span>
                            {t('scoreHow')}
                        </span>
                    </li>
                    <li>
                        <svg className="pic" viewBox="0 0 120 64" aria-hidden="true">
                            <rect className="bx" x="63" y="3" width="54" height="52" rx="3" />
                            <text className="t-7" x="20" y="10.5">
                                Am7
                            </text>
                            <text className="t-7" x="67" y="10.5">
                                Dm7
                            </text>
                            <path className="l-q1" d="M3 17H102M110 17H117M3 24H50M58 24H90M98 24H117M3 31H40M48 31H79M87 31H117M3 38H30M38 38H68M76 38H117M3 45H20M28 45H117M3 52H117" />
                            <path className="l-k1" d="M3 17V52M63 17V52M117 17V52" />
                            <text className="t-7 t-k" x="10" y="28.6" textAnchor="middle">
                                T
                            </text>
                            <text className="t-7 t-k" x="10" y="37.1" textAnchor="middle">
                                A
                            </text>
                            <text className="t-7 t-k" x="10" y="45.6" textAnchor="middle">
                                B
                            </text>
                            <text className="t-7 t-k" x="24" y="47.6" textAnchor="middle">
                                0
                            </text>
                            <text className="t-7 t-k" x="34" y="40.6" textAnchor="middle">
                                2
                            </text>
                            <text className="t-7 t-k" x="44" y="33.6" textAnchor="middle">
                                0
                            </text>
                            <text className="t-7 t-k" x="54" y="26.6" textAnchor="middle">
                                1
                            </text>
                            <text className="t-7 t-k" x="72" y="40.6" textAnchor="middle">
                                0
                            </text>
                            <text className="t-7 t-k" x="83" y="33.6" textAnchor="middle">
                                2
                            </text>
                            <text className="t-7 t-k" x="94" y="26.6" textAnchor="middle">
                                1
                            </text>
                            <text className="t-7 t-k" x="106" y="19.6" textAnchor="middle">
                                1
                            </text>
                        </svg>
                        <b>
                            {t('tabs')}
                        </b>
                        <span>
                            {t('tabsHow')}
                        </span>
                    </li>
                    <li>
                        <svg className="pic" viewBox="0 0 120 64" aria-hidden="true">
                            <rect className="bx" x="21" y="34" width="48.5" height="22" rx="2" />
                            <rect className="bx-o" x="2.5" y="6.5" width="13" height="13" rx="2" />
                            <text className="t-k" x="9" y="16.3" textAnchor="middle">
                                A
                            </text>
                            <path className="l-k1" d="M21 4V26M69.5 4V26M118 4V26" />
                            <text className="t-7" x="24.0" y="11.5">
                                Am7
                            </text>
                            <text className="t-7" x="72.5" y="11.5">
                                Dm7
                            </text>
                            <path className="l-q" d="M26.0 24l3-7M37.5 24l3-7M49.0 24l3-7M60.5 24l3-7M74.5 24l3-7M86.0 24l3-7M97.5 24l3-7M109.0 24l3-7" />
                            <rect className="bx-o" x="2.5" y="36.5" width="13" height="13" rx="2" />
                            <text className="t-k" x="9" y="46.3" textAnchor="middle">
                                B
                            </text>
                            <path className="l-k1" d="M21 34V56M69.5 34V56M118 34V56" />
                            <text className="t-7" x="24.0" y="41.5">
                                Bm7b5
                            </text>
                            <text className="t-7" x="51" y="41.5">
                                F7
                            </text>
                            <text className="t-7" x="72.5" y="41.5">
                                E7
                            </text>
                            <path className="l-q" d="M26.0 54l3-7M37.5 54l3-7M49.0 54l3-7M60.5 54l3-7M74.5 54l3-7M86.0 54l3-7M97.5 54l3-7M109.0 54l3-7" />
                        </svg>
                        <b>
                            {t('bandChart')}
                        </b>
                        <span>
                            {t('bandChartHow')}
                        </span>
                    </li>
                    <li>
                        <svg className="pic" viewBox="0 0 120 64" aria-hidden="true">
                            <rect className="bx-o" x="2.5" y="4.5" width="115" height="55" rx="6" />
                            <rect className="bx" x="31" y="32" width="29" height="27" />
                            <path className="l-r" d="M31 5V59M60 5V59M89 5V59M3 32H117" />
                            <text className="t-k" x="16.7" y="22" textAnchor="middle">
                                A-7
                            </text>
                            <text className="t-k" x="45.5" y="22" textAnchor="middle">
                                D-7
                            </text>
                            <text className="t-k" x="74.5" y="22" textAnchor="middle">
                                G7
                            </text>
                            <text className="t-k" x="103" y="22" textAnchor="middle">
                                C6
                            </text>
                            <text className="t-k" x="16.7" y="49" textAnchor="middle">
                                F
                            </text>
                            <text className="t-k t-7" x="33.5" y="49">
                                Bø7
                            </text>
                            <text className="t-k t-7" x="48" y="49">
                                F7
                            </text>
                            <text className="t-k" x="74.5" y="49" textAnchor="middle">
                                E7
                            </text>
                            <text className="t-k" x="103" y="49" textAnchor="middle">
                                A-7
                            </text>
                        </svg>
                        <b>
                            {t('ireal')}
                        </b>
                    </li>
                    <li>
                        <svg className="pic" viewBox="0 0 120 64" aria-hidden="true">
                            <path className="l-r3" d="M6 10H98M6 20H112M62 31H110M6 42H104M6 52H70" />
                            <text className="t-k" x="5" y="34">
                                {t('noteLine')}
                            </text>
                        </svg>
                        <b>
                            {t('note')}
                        </b>
                        <span>
                            {t('noteHow')}
                        </span>
                    </li>
                    <li>
                        <svg className="pic" viewBox="0 0 120 64" aria-hidden="true">
                            <path className="l-q" d="M4 9V11M8 8V12M12 6V14M16 5V15M20 7V13M24 5V15M28 6V14M32 8V12M36 9V11M40 9.4V10.6M44 9.4V10.6M48 8V12M52 6V14M56 5V15M60 6V14M64 7V13M68 8V12M72 9V11" />
                            <path className="l-r3" d="M84 10H115" />
                            <path className="l-c" d="M84 10H114" />
                            <circle className="f-k" cx="114" cy="10" r="3.4" />
                            <path className="l-q" d="M4 20V30M8 23.5V26.5M12 22V28M16 23.5V26.5M20 20V30M24 23.5V26.5M28 22V28M32 23.5V26.5M36 20V30M40 23.5V26.5M44 22V28M48 23.5V26.5M52 20V30M56 23.5V26.5M60 22V28M64 23.5V26.5M68 20V30M72 23.5V26.5" />
                            <path className="l-r3" d="M84 25H115" />
                            <path className="l-c" d="M84 25H104" />
                            <circle className="f-k" cx="104" cy="25" r="3.4" />
                            <path className="l-q" d="M4 37V43M8 37V43M12 37V43M16 37.5V42.5M20 38V42M24 37V43M28 37V43M32 37V43M36 37.5V42.5M40 38V42M44 37V43M48 37V43M52 37V43M56 37.5V42.5M60 38V42M64 37V43M68 37V43M72 38V42" />
                            <path className="l-r3" d="M84 40H115" />
                            <path className="l-c" d="M84 40H110" />
                            <circle className="f-k" cx="110" cy="40" r="3.4" />
                            <path className="l-q1" d="M4 53V57M8 52V58M12 53V57M16 51V59M20 52V58M24 53V57M28 52V58M32 51V59M36 53V57M40 52V58M44 53V57M48 51V59M52 52V58M56 53V57M60 52V58M64 51V59M68 52V58M72 53V57" />
                            <path className="l-r3" d="M84 55H115" />
                            <circle className="f-q" cx="84" cy="55" r="3.4" />
                        </svg>
                        <b>
                            {t('tracksApart')}
                        </b>
                        <span>
                            {t('tracksApartHow')}
                        </span>
                    </li>
                </ol>
                <div className="groups">
                    <div className="group">
                        <h3>
                            {t('asRecorded')}
                        </h3>
                        <ul>
                            <li>
                                <b>
                                    {t('onBeat')}
                                </b>
                                {' '}
                                {t('onBeatMore')}
                                <div className="beats" role="img" aria-label={t('onBeatPicture')}>
                                    <span>
                                    </span>
                                    <div className="bar">
                                        <i>
                                            1
                                        </i>
                                        <i>
                                            2
                                        </i>
                                        <i>
                                            3
                                        </i>
                                        <i>
                                            4
                                        </i>
                                    </div>
                                    <div className="bar">
                                        <i>
                                            1
                                        </i>
                                        <i>
                                            2
                                        </i>
                                        <i>
                                            3
                                        </i>
                                        <i>
                                            4
                                        </i>
                                    </div>
                                    <span>
                                        {t('inSheet')}
                                    </span>
                                    <div className="bar">
                                        <b className="n4">
                                            Bm7b5
                                        </b>
                                    </div>
                                    <div className="bar">
                                        <b className="n4">
                                            E7
                                        </b>
                                    </div>
                                    <span>
                                        {t('onRecording')}
                                    </span>
                                    <div className="bar">
                                        <b className="n2">
                                            Bm7b5
                                        </b>
                                        <b className="x n2">
                                            F7
                                        </b>
                                    </div>
                                    <div className="bar">
                                        <b className="n4">
                                            E7
                                        </b>
                                    </div>
                                </div>
                                <small>
                                    {t('onBeatSong')}
                                </small>
                            </li>
                            <li>
                                <b>
                                    {t('groove')}
                                </b>
                            </li>
                            <li>
                                <b>
                                    {t('same')}
                                </b>
                            </li>
                            <li>
                                <b>
                                    {t('chordNotes')}
                                </b>
                                {' '}
                                {t('chordNotesMore')}
                            </li>
                        </ul>
                    </div>
                    <div className="group">
                        <h3>
                            {t('literate')}
                        </h3>
                        <ul>
                            <li>
                                <b>
                                    {t('literate1')}
                                </b>
                            </li>
                            <li>
                                <b>
                                    {t('literate2')}
                                </b>
                                {' '}
                                {t('literate2More')}
                            </li>
                            <li>
                                <b>
                                    {t('literate3')}
                                </b>
                            </li>
                            <li>
                                <b>
                                    {t('literate4')}
                                </b>
                            </li>
                            <li>
                                <b>
                                    {t('spelling')}
                                </b>
                                {' '}
                                {t('spellingMore')}
                            </li>
                            <li>
                                <b>
                                    {t('anyChords')}
                                </b>
                                <div className="kinds">
                                    <span>
                                        G13(#11)
                                    </span>
                                    <span>
                                        C7(b9)
                                    </span>
                                    <span>
                                        Gm(add11)
                                    </span>
                                    <span>
                                        G69
                                    </span>
                                </div>
                            </li>
                        </ul>
                    </div>
                    <div className="group">
                        <h3>
                            {t('listen')}
                        </h3>
                        <ul>
                            <li>
                                <b>
                                    {t('listenText')}
                                </b>
                                <figure className="player">
                                    <svg className="pic" viewBox="0 0 340 268" role="img" aria-label={t('playerPicture')}>
                                        <path className="f-k" d="M8 12l15 9-15 9z" />
                                        <path className="l-r4" d="M40 21H272" />
                                        <path className="l-c4" d="M40 21H158" />
                                        <circle className="f-k" cx="158" cy="21" r="5.5" />
                                        <text x="332" y="25" textAnchor="end">
                                            85 %
                                        </text>
                                        <text x="8" y="66">
                                            {t('chords')}
                                        </text>
                                        <rect className="sw-on" x="112" y="55.5" width="24" height="13" rx="6.5" />
                                        <circle className="kn" cx="129.5" cy="62" r="4.5" />
                                        <path className="l-r4" d="M156 62H332" />
                                        <path className="l-c4" d="M156 62H300" />
                                        <text x="8" y="88">
                                            {t('stemVoice')}
                                        </text>
                                        <rect className="sw-on" x="112" y="77.5" width="24" height="13" rx="6.5" />
                                        <circle className="kn" cx="129.5" cy="84" r="4.5" />
                                        <path className="l-r4" d="M156 84H332" />
                                        <path className="l-k4" d="M156 84H284" />
                                        <text x="8" y="110">
                                            {t('stemDrums')}
                                        </text>
                                        <rect className="sw-on" x="112" y="99.5" width="24" height="13" rx="6.5" />
                                        <circle className="kn" cx="129.5" cy="106" r="4.5" />
                                        <path className="l-r4" d="M156 106H332" />
                                        <path className="l-k4" d="M156 106H262" />
                                        <text x="8" y="132">
                                            {t('stemBass')}
                                        </text>
                                        <rect className="sw-on" x="112" y="121.5" width="24" height="13" rx="6.5" />
                                        <circle className="kn" cx="129.5" cy="128" r="4.5" />
                                        <path className="l-r4" d="M156 128H332" />
                                        <path className="l-k4" d="M156 128H306" />
                                        <text className="off" x="8" y="154">
                                            {t('stemGuitar')}
                                        </text>
                                        <rect className="sw-off" x="112" y="143.5" width="24" height="13" rx="6.5" />
                                        <circle className="kn" cx="118.5" cy="150" r="4.5" />
                                        <path className="l-r4" d="M156 150H332" />
                                        <text x="8" y="176">
                                            {t('stemPiano')}
                                        </text>
                                        <rect className="sw-on" x="112" y="165.5" width="24" height="13" rx="6.5" />
                                        <circle className="kn" cx="129.5" cy="172" r="4.5" />
                                        <path className="l-r4" d="M156 172H332" />
                                        <path className="l-k4" d="M156 172H250" />
                                        <text x="8" y="198">
                                            {t('stemOther')}
                                        </text>
                                        <rect className="sw-on" x="112" y="187.5" width="24" height="13" rx="6.5" />
                                        <circle className="kn" cx="129.5" cy="194" r="4.5" />
                                        <path className="l-r4" d="M156 194H332" />
                                        <path className="l-k4" d="M156 194H228" />
                                        <text x="8" y="230">
                                            {t('metronome')}
                                        </text>
                                        <rect className="sw-on" x="112" y="219.5" width="24" height="13" rx="6.5" />
                                        <circle className="kn" cx="129.5" cy="226" r="4.5" />
                                        <path className="l-r4" d="M156 226H332" />
                                        <path className="l-k4" d="M156 226H240" />
                                        <text x="8" y="254">
                                            {t('key')}
                                        </text>
                                        <text className="off" x="112" y="254">
                                            −
                                        </text>
                                        <text className="p-v" x="128" y="254">
                                            Am
                                        </text>
                                        <text className="off" x="156" y="254">
                                            +
                                        </text>
                                        <text x="236" y="254">
                                            {t('capo')}
                                        </text>
                                        <text className="p-v" x="272" y="254">
                                            2
                                        </text>
                                    </svg>
                                </figure>
                            </li>
                        </ul>
                    </div>
                </div>
            </section>
        </main>
    );
}
