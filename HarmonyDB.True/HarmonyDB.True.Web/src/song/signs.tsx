// The pictures of a song page's views and tools, in the text's colour, by the shelf's measure (svg.ic).

import type { View } from './views.ts';

type Tool = 'easier' | 'notes' | 'parts' | 'degrees' | 'circle' | 'share' | 'download';

const drawings: Record<View | Tool, string> = {
    arrangement: '<path d="M4 9h16M4 19h16M5 5h3M13 5h4M5 15h4M15 15h3" />',
    time: '<path d="M3 7h9M8 12h10M13 17h8M5.5 3v18" />',
    grid: '<rect x="3.5" y="4.5" width="17" height="15" rx="2" /><path d="M12 4.5v15M3.5 12h17" />',
    lead: '<path d="M3 7h18M3 12h18M3 17h18M9 19.5l6-15" />',
    ireal: '<path d="M4 5v14M7 5v14M20 5v14M10.5 15.5l6-7" /><circle cx="11" cy="9" r=".8" /><circle cx="16" cy="15" r=".8" />',
    band: '<path d="M3 6h3M3 12h3M3 18h3" /><rect x="9" y="4" width="12" height="4" rx="1" /><rect x="9" y="10" width="7" height="4" rx="1" /><rect x="12" y="16" width="9" height="4" rx="1" />',
    score: '<path d="M9 17.5V5l10-2v12.5M9 9l10-2" /><ellipse cx="6.5" cy="17.5" rx="2.5" ry="2" /><ellipse cx="16.5" cy="15.5" rx="2.5" ry="2" />',
    // (the letters a tab begins with, one under another, beside its strings: they stand out of the box)
    tabs: '<g transform="translate(1.6 -.4) scale(.86)"><path stroke-width="1.5" d="M1.5-1.5h7.5M5.25-1.5V5M1.8 15.3l3.45-7 3.45 7M3 13h4.5M2.2 18.6V25.5h3.9a1.85 1.85 0 0 0 0-3.7H2.2M5.7 21.8a1.6 1.6 0 0 0 0-3.2H2.2" /><path d="M13.5 2h8.5M13.5 12h8.5M13.5 22h8.5" /></g>',
    commentary: '<path d="M5 4h14v16H5zM8.5 8.5h7M8.5 12h7M8.5 15.5h4" />',
    easier: '<path d="M4 6h16M4 12h11M4 18h6M18 11v8M15 16l3 3 3-3" />',
    // (a chord as it is engraved, by its proportions: it stands out of the box)
    notes: '<g fill="currentColor" stroke="none"><ellipse cx="10" cy="21.8" rx="3.05" ry="1.95" transform="rotate(-24 10 21.8)" /><ellipse cx="10" cy="17.2" rx="3.05" ry="1.95" transform="rotate(-24 10 17.2)" /><ellipse cx="10" cy="12.6" rx="3.05" ry="1.95" transform="rotate(-24 10 12.6)" /></g><path stroke-width="1.1" d="M12.4 21.2V-3.4" />',
    parts: '<path d="M12 4l9 4.5-9 4.5-9-4.5zM3 12.5l9 4.5 9-4.5M3 16.5l9 4.5 9-4.5" />',
    degrees: '<path d="M3 5h18M3 19h18M6.5 5v14M11 5l3.5 14L18 5" />',
    circle: '<circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" /><path d="M12 3v5M12 16v5M3 12h5M16 12h5" />',
    share: '<circle cx="6" cy="12" r="2.5" /><circle cx="17.5" cy="5.5" r="2.5" /><circle cx="17.5" cy="18.5" r="2.5" /><path d="M8.2 10.8l7.1-4M8.2 13.2l7.1 4" />',
    download: '<path d="M12 4v11M7 10.5l5 5 5-5M4.5 20h15" />',
};

export function Sign({ of }: { of: View | Tool }) {
    return <svg className="ic" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: drawings[of] }} />;
}
