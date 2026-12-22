// The marks of the services a reader signs in with or follows us in.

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
