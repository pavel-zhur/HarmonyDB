// The page as pictures, a sheet of A4 each: what stands on it now is drawn by the browser itself, into an SVG with the
// page's own styles and the faces it shows, and from there onto a canvas. And a PDF of such pictures.

const PAPER = { width: 700, height: 1027, margin: 45 };       // px; the page is laid out as wide (song.css, data-paper)
const DOTS = 2.5;
/** The line with our name in the lower margin, px high. */
const FOOT = 20;
/** Lines of the text stand into each other by less than this, px: the chords of one over the room under the other. */
const OVERLAP = 8;
/** A page ends as much above what the next begins with, px: a frame's line stands half over its edge. */
const EDGE = 1;
/** What a page does not end in the middle of. */
const WHOLE = '.page-head, .an-grow, .an-irr, .an-bpart, .an-trow, .ar-row, .ls-sys, .an-scorehost svg, .sheet .chords-line, .told :is(h2, h3, h4, p, li:not(:has(li)), .told-line, tr, pre, .frets)';
/** What has all of its own within its box: rows that do not stand into each other. */
const ROWS = '.ar-row';
/** What stands over another and does not end a page: a part's name, a change of the key. */
const HEADS = '.an-grow.head, .ar-row:has(.ar-heading), .sheet .chords-line:not(:has(.chord)):has(b), .told :is(h2, h3, h4)';

const dataUrl = (blob: Blob) => new Promise<string>((done, failed) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result as string);
    reader.onerror = () => failed(reader.error);
    reader.readAsDataURL(blob);
});

/**
 * The page's styles as one text; of the faces, those it shows, in it whole: a picture asks for no files. The rest is
 * the styles as they are written: said back by the browser rule by rule (cssText), a `font` with a var() in it is lost.
 */
async function styles(): Promise<string> {
    const shown = new Set([...document.fonts].filter(face => face.status === 'loaded').map(face => `${face.family.replace(/["']/g, '')} ${face.style} ${face.unicodeRange}`));
    const faces = [...document.styleSheets].flatMap(sheet => [...sheet.cssRules].filter(rule => rule instanceof CSSFontFaceRule).map(async rule => {
        const said = (name: string) => rule.style.getPropertyValue(name).trim();
        if (!shown.has(`${said('font-family').replace(/["']/g, '')} ${said('font-style') || 'normal'} ${said('unicode-range') || 'U+0-10FFFF'}`)) return '';
        const [address, url] = /url\("?([^")]+)"?\)/.exec(said('src'))!;
        const file = await fetch(new URL(url!, sheet.href ?? location.href));
        if (!file.ok) throw new Error(`${url}: ${file.status}`);
        return rule.cssText.replace(address, `url(${await dataUrl(await file.blob())})`);
    }));
    const written = [...document.styleSheets].map(async sheet => {
        if (!sheet.href) return sheet.ownerNode!.textContent!;
        const file = await fetch(sheet.href);
        if (!file.ok) throw new Error(`${sheet.href}: ${file.status}`);
        return file.text();
    });
    return [...await Promise.all(faces), ...(await Promise.all(written)).map(text => text.replace(/@font-face\s*\{[^}]*\}/g, ''))].join('\n');
}

/** Where the pages begin, px from the top; the last is where all ends. */
function cuts(page: HTMLElement): number[] {
    const { top, height } = page.getBoundingClientRect();
    // a block with all that is in it, which may stand over its own box: the chords over their line (a drawing is as
    // high as what is drawn in it; the boxes of its music signs are far higher than the signs)
    const blocks = [...page.querySelectorAll(WHOLE)].map(block => {
        const boxes = [block, ...block instanceof SVGElement || block.matches(ROWS) ? [] : block.querySelectorAll('*')].map(one => one.getBoundingClientRect()).filter(box => box.height > 0);
        return { head: block.matches(HEADS), over: block.matches(ROWS) ? 2 * EDGE : OVERLAP, top: Math.min(...boxes.map(box => box.top)) - top, bottom: Math.max(...boxes.map(box => box.bottom)) - top };
    }).filter(block => block.bottom > block.top);
    const at = [0];
    while (height - at.at(-1)! > PAPER.height) {
        const from = at.at(-1)!;
        let cut = from + PAPER.height;
        for (let again = true; again;) {
            const split = blocks.find(block => block.top > from + 2 * EDGE && block.top < cut - EDGE && block.bottom > cut + block.over);
            if (split) cut = split.top - EDGE;
            again = !!split;
            const above = blocks.filter(block => block.bottom <= cut + block.over && block.top > from + 2 * EDGE).at(-1);
            if (!split && above?.head) {
                cut = above.top - EDGE;
                again = true;
            }
        }
        at.push(cut);
    }
    return [...at, height];
}

/** A picture of what is laid out as the page is, `tall` px of it from `top`. */
async function drawing(inside: Element, height: number, top: number, tall: number): Promise<HTMLImageElement> {
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" data-theme="light" data-paper="" width="${PAPER.width * DOTS}" height="${tall * DOTS}" viewBox="0 ${top} ${PAPER.width} ${tall}">`
        + `<foreignObject width="${PAPER.width}" height="${Math.ceil(height)}">${new XMLSerializer().serializeToString(inside)}</foreignObject></svg>`)}`;
    await image.decode();
    return image;
}

export async function pictures(page: HTMLElement): Promise<HTMLCanvasElement[]> {
    const copy = page.cloneNode(true) as HTMLElement;
    // (what is drawn on a canvas is not in its copy)
    const canvases = [...page.querySelectorAll('canvas')];
    copy.querySelectorAll('canvas').forEach((canvas, i) => {
        const image = document.createElement('img');
        image.src = canvases[i]!.toDataURL();
        image.className = canvas.className;
        image.style.cssText = canvas.style.cssText;
        canvas.replaceWith(image);
    });
    const at = cuts(page), height = at.at(-1)!, body = document.createElement('body'), style = document.createElement('style');
    style.textContent = await styles();
    body.append(style, copy);
    // our name at the foot of the pages after the first, in their margin
    const under = document.createElement('body'), line = document.createElement('div');
    line.className = 'paper-foot';
    line.append(page.querySelector('.paper-name')!.cloneNode(true));
    under.append(style.cloneNode(true), line);
    const foot = at.length > 2 ? await drawing(under, FOOT, 0, FOOT) : null;

    const drawn: HTMLCanvasElement[] = [];
    for (const [i, top] of at.slice(0, -1).entries()) {
        const image = await drawing(body, height, top, Math.min(PAPER.height, at[i + 1]! - top));
        const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!;
        canvas.width = (PAPER.width + 2 * PAPER.margin) * DOTS;
        canvas.height = (PAPER.height + 2 * PAPER.margin) * DOTS;
        pen.fillStyle = 'white';
        pen.fillRect(0, 0, canvas.width, canvas.height);
        pen.drawImage(image, PAPER.margin * DOTS, PAPER.margin * DOTS);
        if (i > 0) pen.drawImage(foot!, PAPER.margin * DOTS, (PAPER.margin + PAPER.height + (PAPER.margin - FOOT) / 2) * DOTS);
        drawn.push(canvas);
    }
    return drawn;
}

export async function bytesOf(canvas: HTMLCanvasElement, type: 'image/png' | 'image/jpeg'): Promise<Uint8Array<ArrayBuffer>> {
    const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, type, 0.92));
    if (!blob) throw new Error('The picture is not drawn');
    return new Uint8Array(await blob.arrayBuffer());
}

/** A PDF of A4 pages, a picture on each. */
export async function pdf(pages: readonly HTMLCanvasElement[]): Promise<Uint8Array<ArrayBuffer>> {
    const text = new TextEncoder(), parts: Uint8Array<ArrayBuffer>[] = [], places: number[] = [];
    let at = 0;
    const put = (...pieces: (string | Uint8Array<ArrayBuffer>)[]) => {
        for (const piece of pieces) {
            const bytes = typeof piece === 'string' ? text.encode(piece) : piece;
            parts.push(bytes);
            at += bytes.length;
        }
    };
    const object = (...pieces: (string | Uint8Array<ArrayBuffer>)[]) => {
        places.push(at);
        put(`${places.length} 0 obj\n`, ...pieces, '\nendobj\n');
    };
    put('%PDF-1.4\n');
    object('<< /Type /Catalog /Pages 2 0 R >>');
    // each page is three objects: itself, what is on it, its picture
    object(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + 3 * i} 0 R`).join(' ')}] >>`);
    for (const page of pages) {
        const own = places.length + 1, on = 'q 595.28 0 0 841.89 0 0 cm /P Do Q', picture = await bytesOf(page, 'image/jpeg');
        object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Contents ${own + 1} 0 R /Resources << /XObject << /P ${own + 2} 0 R >> >> >>`);
        object(`<< /Length ${on.length} >>\nstream\n${on}\nendstream`);
        object(`<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${picture.length} >>\nstream\n`, picture, '\nendstream');
    }
    const list = at;
    put(`xref\n0 ${places.length + 1}\n0000000000 65535 f \n`, ...places.map(place => `${String(place).padStart(10, '0')} 00000 n \n`),
        `trailer\n<< /Size ${places.length + 1} /Root 1 0 R >>\nstartxref\n${list}\n%%EOF\n`);
    return new Uint8Array(await new Blob(parts).arrayBuffer());
}
