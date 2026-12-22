// Names as they stand in addresses: "Валентин Стрыкало" is valentin-strykalo. Cyrillic letters are written in Latin
// ones, Latin letters lose their marks, those of other scripts stay as they are; what is neither a letter nor a digit
// parts the words.

const latin: Record<string, string> = {
    а: 'a', б: 'b', в: 'v', г: 'g', ґ: 'g', д: 'd', е: 'e', ё: 'e', є: 'ye', ж: 'zh', з: 'z', и: 'i', і: 'i', ї: 'yi',
    й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ў: 'u', ф: 'f', х: 'kh',
    ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
    ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ı: 'i',
};

/** The name's place in an address; "-" for a name with no letter and no digit. */
export function slug(name: string): string {
    return name.normalize('NFC').toLowerCase()
        .replace(/['’‘ʼ`]/g, '')
        .replace(/./gu, letter => latin[letter] ?? letter)
        .normalize('NFD').replace(/(\p{Script=Latin})\p{M}+/gu, '$1').normalize('NFC')
        .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
        .replace(/^-+|-+$/g, '') || '-';
}
