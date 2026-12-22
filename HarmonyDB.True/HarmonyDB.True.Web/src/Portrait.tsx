// An artist's picture. There are no pictures of artists yet: this is a stand-in drawn from the name — its initials on
// one of the header picture's colours, always the same for the same name.

const colours = ['#1a45c2', '#0f9bb0', '#cf3350', '#7a4bb5', '#1d8a5b', '#c9781f'];

function initials(name: string): string {
    const words = name.split(/[\s.\-–—]+/).filter(Boolean);
    return (words.length > 1 ? words[0]![0]! + words[1]![0]! : name.slice(0, 2)).toUpperCase();
}

function colourOf(name: string): string {
    let sum = 0;
    for (const letter of name) sum = (sum * 31 + letter.codePointAt(0)!) % 9973;
    return colours[sum % colours.length]!;
}

export function Portrait({ name, big }: { name: string; big?: boolean }) {
    return (
        <svg className={big ? 'portrait portrait-big' : 'portrait'} viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r="20" fill={colourOf(name)} />
            <text x="20" y="21" textAnchor="middle" dominantBaseline="middle">{initials(name)}</text>
        </svg>
    );
}
