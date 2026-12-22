// The marks of the services a reader signs in with or follows us in, and the hands of the one who asks.

export function TelegramMark() {
    return (
        <svg className="mark" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="12" fill="#2aabee" />
            <path fill="#ffffff" d="M5.4 11.8l11.2-4.6c.6-.2 1 .1.8.9l-1.9 8.9c-.1.6-.5.8-1 .5l-2.9-2.1-1.4 1.3c-.2.2-.3.3-.6.3l.2-3 5.4-4.9c.2-.2 0-.3-.3-.1l-6.7 4.2-2.9-.9c-.6-.2-.6-.6.1-.9z" />
        </svg>
    );
}

export function GoogleMark() {
    return (
        <svg className="mark" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="12" fill="#ffffff" />
            <path fill="#4285f4" d="M19.6 12.2c0-.6-.1-1.1-.2-1.6H12v3.1h4.3a3.700 3.700 0 0 1-1.600 2.400v2h2.600c1.500-1.400 2.300-3.400 2.300-5.900z" />
            <path fill="#34a853" d="M12 20c2.200 0 4-.7 5.300-1.900l-2.600-2c-.7.500-1.600.8-2.700.8-2.100 0-3.800-1.400-4.500-3.300H4.800v2.100A8 8 0 0 0 12 20z" />
            <path fill="#fbbc05" d="M7.500 13.600a4.800 4.800 0 0 1 0-3.100V8.400H4.800a8 8 0 0 0 0 7.200l2.700-2z" />
            <path fill="#ea4335" d="M12 7.200c1.200 0 2.200.4 3.100 1.200l2.300-2.300A8 8 0 0 0 4.800 8.400l2.700 2.100c.700-1.900 2.400-3.300 4.500-3.300z" />
        </svg>
    );
}

/** A letter, on a circle as the services' marks are. */
export function MailMark() {
    return (
        <svg className="mark" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="12" fill="var(--chord)" />
            <path d="M6.5 8.3h11v7.6h-11zM6.5 8.6l5.5 4.3 5.5-4.3" fill="none" stroke="var(--page)" strokeWidth="1.3" strokeLinejoin="round" />
        </svg>
    );
}

/** Two hands cupped together with a note in them. The hands are from "Dua" of Hugeicons (MIT licence). */
export function AskingHands() {
    return (
        <svg className="hands" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="m19 13l-.658-.658a2 2 0 0 0-2.752-.073l-2.597 2.337a3 3 0 0 0-.993 2.23V21h2.687a3 3 0 0 0 2.204-.965l4.313-4.673A3 3 0 0 0 22 13.327V6h-1a2 2 0 0 0-2 2zm0 0l-3 3" />
            <path d="m5 13l.658-.658a2 2 0 0 1 2.752-.073l2.597 2.337a3 3 0 0 1 .993 2.23V21H9.313a3 3 0 0 1-2.204-.965l-4.313-4.673A3 3 0 0 1 2 13.327V6h1a2 2 0 0 1 2 2zm0 0l3 3" />
            <ellipse cx="10.7" cy="9.2" rx="1.5" ry="1.15" transform="rotate(-20 10.7 9.2)" fill="currentColor" />
            <path d="M12.5 8.800V2c.3 1.7 2.7 2 2.500 4.4" />
        </svg>
    );
}
