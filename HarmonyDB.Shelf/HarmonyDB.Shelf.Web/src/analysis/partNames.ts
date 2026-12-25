// A part's name, as the person reads it. The analysis names its parts in English, as musicians do: "Backing vocals",
// "Acoustic guitar (strummed)", "Harmony (piano, strings)". In English the name is kept; in Russian its words are
// translated, and what is not among them stays as it came.
//
//   const partName = usePartName();
//   partName('Electric guitar')         → "Electric guitar" / "Электрогитара"
//   numberRepeats(names)                → the same names told apart by a number
//   scorePartNames(xml, partName)       → a score's parts, as its part list has them
//   togglePart(hidden, i, count)        → the parts hidden, with this one hidden or shown again

import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

const RUSSIAN: Record<string, string> = {
    'voice': 'Вокал', 'vocals': 'Вокал', 'female voice': 'Женский вокал', 'male voice': 'Мужской вокал',
    'backing vocals': 'Бэк-вокал', 'backing voice': 'Бэк-вокал', 'backing choir': 'Хор', 'choir': 'Хор',
    'bass': 'Бас', 'electric bass': 'Бас-гитара', 'acoustic bass': 'Контрабас', 'contrabass': 'Контрабас',
    'drums': 'Барабаны', 'percussion': 'Перкуссия',
    'guitar': 'Гитара', 'guitars': 'Гитары', 'acoustic guitar': 'Акустическая гитара', 'nylon guitar': 'Классическая гитара',
    'electric guitar': 'Электрогитара', 'clean guitar': 'Чистая гитара', 'clean electric guitar': 'Чистая электрогитара',
    'distorted guitar': 'Гитара с перегрузом', 'distorted electric guitar': 'Электрогитара с перегрузом',
    'rhythm guitar': 'Ритм-гитара', 'lead guitar': 'Соло-гитара',
    'piano': 'Фортепиано', 'acoustic piano': 'Фортепиано', 'electric piano': 'Электропиано', 'keys': 'Клавишные', 'organ': 'Орган',
    'synth lead': 'Синтезатор, мелодия', 'synth pad': 'Синтезатор, фон', 'pad': 'Синтезатор, фон',
    'strings': 'Струнные', 'string ensemble': 'Струнные', 'violin': 'Скрипка', 'viola': 'Альт', 'cello': 'Виолончель', 'orchestral harp': 'Арфа',
    'flutes': 'Флейты', 'oboe': 'Гобой', 'clarinet': 'Кларнет', 'bassoon': 'Фагот',
    'trumpet': 'Труба', 'trombone': 'Тромбон', 'french horn': 'Валторна', 'brass section': 'Медные духовые',
    'soprano and alto sax': 'Сопрано- и альт-саксофон', 'tenor sax': 'Тенор-саксофон', 'baritone sax': 'Баритон-саксофон',
    'harmony': 'Гармония', 'chords': 'Аккорды', 'the chords': 'Аккорды', 'riff': 'Рифф', 'solo': 'Соло', 'lead': 'Мелодия', 'lead melody': 'Мелодия', 'theme': 'Тема',
    'left hand': 'Левая рука', 'right hand': 'Правая рука', 'clean': 'Чистый звук', 'strummed': 'Бой', 'echo': 'Эхо', 'reduction': 'Переложение',
};

function russian(name: string): string {
    // "Harmony (piano, strings)", "Voice 2"
    const [, what = name, number = '', more = ''] = /^(.*?)( \d+)?(?: \((.*)\))?$/.exec(name) ?? [];
    const word = (one: string) => RUSSIAN[one.trim().toLowerCase()] ?? one.trim();
    return word(what) + number + (more && ` (${more.split(',').map(one => word(one).toLowerCase()).join(', ')})`);
}

export function usePartName(): (name: string) => string {
    const { language } = useTranslation().i18n;
    return useCallback((name: string) => (language === 'ru' ? russian(name) : name), [language]);
}

/** Names that repeat (five parts of strings) numbered in their order: "Strings 1", "Strings 2"; the others as they are. */
export function numberRepeats(names: readonly string[]): string[] {
    const total = new Map<string, number>(), seen = new Map<string, number>();
    for (const name of names) total.set(name, (total.get(name) ?? 0) + 1);
    return names.map(name => {
        if (total.get(name)! < 2) return name;
        const n = (seen.get(name) ?? 0) + 1;
        seen.set(name, n);
        return `${name} ${n}`;
    });
}

/** (one part at least stays) */
export function togglePart(hidden: ReadonlySet<number>, i: number, count: number): ReadonlySet<number> {
    const next = new Set(hidden);
    if (next.has(i)) next.delete(i);
    else if (next.size < count - 1) next.add(i);
    return next;
}

/** The names of a score's parts. */
export function scorePartNames(xml: string, partName: (name: string) => string): string[] {
    const list = xml.slice(xml.indexOf('<part-list'), xml.indexOf('</part-list>') + '</part-list>'.length);
    const parts = [...new DOMParser().parseFromString(list, 'application/xml').querySelectorAll('score-part')];
    return numberRepeats(parts.map((part, i) => partName(part.querySelector('part-name')?.textContent?.trim().replace(/\s+/g, ' ') || `${i + 1}`)));
}
