// Our name on what is printed or saved (Download.tsx): in the head of the first page, with the song's address here and
// its QR code; at the foot of the pages after it, in a line (pictures.ts). The page itself does not show it.

import { Fragment, useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { Natural } from '../Header.tsx';
import { Qr } from '../shelf.ts';

export function PaperName() {
    const { pathname } = useLocation();
    // (the page comes from the server as text: it does not know the address it is opened at)
    const [link, setLink] = useState<string | null>(null);
    useEffect(() => setLink(location.origin + pathname), [pathname]);
    return link && (
        <div className="paper-name">
            <span className="header-name"><Natural />True Chords<small>by HarmonyDB</small></span>
            <span className="paper-address">{decodeURI(link.replace(/^https?:\/\//, '')).match(/[^/]+\/?/g)!.map((part, i) => <Fragment key={i}>{part}<wbr /></Fragment>)}</span>
            <Qr text={link} size={84} />
        </div>
    );
}
