// A press outside what is open over the page closes it and does nothing else: what stands under the finger is not
// pressed. The keys and the wheel go on as they are.
//
//   useEffect(() => (open ? onPressOutside(target => box.current!.contains(target), close) : undefined), [open]);

/** The rest of a press that has done its work already, up to its click, goes nowhere. */
export function swallowPress(): void {
    const rest = new AbortController();
    const stop = (event: Event) => {
        event.preventDefault();
        event.stopImmediatePropagation();
    };
    const heard = { capture: true, signal: rest.signal };
    addEventListener('mousedown', stop, heard);
    addEventListener('click', event => {
        stop(event);
        rest.abort();
    }, heard);
    // (a press that became a scroll has no click: the next one is a press of its own)
    addEventListener('pointerdown', () => rest.abort(), heard);
    addEventListener('keydown', () => rest.abort(), heard);
}

/** `inside`: whether the place pressed belongs to what is open. Returns what stops listening. */
export function onPressOutside(inside: (target: Node) => boolean, close: () => void): () => void {
    const press = (event: PointerEvent) => {
        if (inside(event.target as Node)) return;
        event.stopPropagation();
        swallowPress();
        close();
    };
    addEventListener('pointerdown', press, { capture: true });
    return () => removeEventListener('pointerdown', press, { capture: true });
}
