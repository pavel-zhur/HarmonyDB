// The size of the whole site by two fingers, as an app's: everything is drawn larger or smaller and flows to the screen's
// width anew, so nothing leaves it. What is under the fingers stays there. An open view of a song has a size of its own
// (song/zoom.ts). Kept in this browser, and put on the page before it is drawn (public/boot.js).

const LEAST = 0.8, MOST = 1.7;

const spread = ({ touches: [one, other] }: TouchEvent) => Math.max(1, Math.hypot(one!.clientX - other!.clientX, one!.clientY - other!.clientY));

export function startScale(): void {
    const root = document.documentElement;
    let drawing = 0;
    let pinch: { spread: number; from: number; value: number; held: Element | null; top: number } | null = null;

    const draw = () => {
        drawing = 0;
        if (!pinch) return;
        root.style.setProperty('--ui-scale', pinch.value.toFixed(2));
        if (pinch.held) scrollBy({ top: pinch.held.getBoundingClientRect().top - pinch.top, behavior: 'instant' });
    };

    document.addEventListener('touchstart', event => {
        const [one, other] = event.touches;
        if (event.touches.length !== 2 || (event.target as Element).closest('.song-view')) return;
        const from = Number(root.style.getPropertyValue('--ui-scale') || 1);
        const held = document.elementFromPoint((one!.clientX + other!.clientX) / 2, (one!.clientY + other!.clientY) / 2);
        pinch = { spread: spread(event), from, value: from, held, top: held?.getBoundingClientRect().top ?? 0 };
    }, { passive: true });
    document.addEventListener('touchmove', event => {
        if (!pinch || event.touches.length !== 2) return;
        event.preventDefault();
        pinch.value = Math.min(MOST, Math.max(LEAST, pinch.from * spread(event) / pinch.spread));
        // (the fingers move oftener than the page is drawn)
        drawing ||= requestAnimationFrame(draw);
    }, { passive: false });
    const end = () => {
        if (!pinch) return;
        cancelAnimationFrame(drawing);
        draw();
        localStorage.setItem('scale', pinch.value.toFixed(2));
        pinch = null;
    };
    document.addEventListener('touchend', end);
    document.addEventListener('touchcancel', end);
}
