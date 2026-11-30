// Turns a start reference and an optional end reference into the list of
// references to create, ascending, keeping the user's own prefix:
//   "ul1"  → "ul10"  → ul1, ul2, … ul10
//   "K01"  → "K12"   → K01 … K12 (keeps the zero padding)
//   "UL 50"→ "UL 52" → UL 50, UL 51, UL 52
//   "ul5"  → ""      → ul5 (single article)
//   "UL50, UL55, UL7" → those three (free list, no end needed)
//   "ul1-ul3, UL50"   → ul1, ul2, ul3, UL50
export const MAX_BATCH = 200;

const TRAILING_NUMBER = /^(.*?)(\d+)$/;

export interface ReferenceRange {
    references: string[];
    error: string | null;
}

const clean = (v: string | null | undefined) => (v ?? '').trim().replace(/\s+/g, ' ');

export function expandReferenceRange(startRaw: string | null | undefined, endRaw: string | null | undefined): ReferenceRange {
    const start = clean(startRaw);
    const end = clean(endRaw);
    if (!start) return { references: [], error: null };

    // A list typed in the first field: "UL50, UL55, UL7" (comma, ; or new line),
    // or "UL50 UL55 UL7" when every word is letters + number. Each entry may
    // itself be a range "ul1-ul10".
    let entries = (startRaw ?? '').split(/[,;\n]+/).map(clean).filter(Boolean);
    if (entries.length === 1) {
        const words = start.split(' ');
        if (words.length > 1 && words.every((w) => /^[^\d\s]*[A-Za-zÀ-ÿ][^\s]*\d$/.test(w))) entries = words;
    }
    if (entries.length > 1 || /\d\s*-\s*\S*\d$/.test(start)) {
        if (end) return { references: [], error: 'Avec une liste, laissez « Référence de fin » vide.' };
        const out: string[] = [];
        for (const entry of entries) {
            const m = /^(.*?\d+)\s*-\s*(\S*\d+)$/.exec(entry);
            const r = m ? expandRange(clean(m[1]), clean(m[2])) : { references: [entry], error: null };
            if (r.error) return { references: [], error: `${entry} : ${r.error}` };
            out.push(...r.references);
        }
        return dedupe(out);
    }
    return expandRange(start, end);
}

function dedupe(list: string[]): ReferenceRange {
    const seen = new Set<string>();
    const references = list.filter((n) => !seen.has(n.toLowerCase()) && seen.add(n.toLowerCase()));
    if (references.length > MAX_BATCH) return { references: [], error: `${MAX_BATCH} articles maximum par série.` };
    return { references, error: null };
}

function expandRange(start: string, end: string): ReferenceRange {
    if (!end || end.toLowerCase() === start.toLowerCase()) return { references: [start], error: null };

    const s = TRAILING_NUMBER.exec(start);
    const e = TRAILING_NUMBER.exec(end);
    if (!s || !e) return { references: [], error: 'Les deux références doivent finir par un numéro (ex : ul1 → ul10).' };
    const [, prefix, startDigits] = s;
    const [, endPrefix, endDigits] = e;
    // The end may repeat the prefix ("ul10") or give only the number ("10").
    if (endPrefix && endPrefix.toLowerCase() !== prefix.toLowerCase()) {
        return { references: [], error: `Le préfixe doit être le même : « ${prefix} » et « ${endPrefix} ».` };
    }
    const from = Number(startDigits);
    const to = Number(endDigits);
    if (to < from) return { references: [], error: 'La référence de fin doit être plus grande que celle de début.' };
    if (to - from + 1 > MAX_BATCH) return { references: [], error: `${MAX_BATCH} articles maximum par série.` };

    const width = startDigits.startsWith('0') ? startDigits.length : 0;
    const references: string[] = [];
    for (let n = from; n <= to; n++) references.push(prefix + String(n).padStart(width, '0'));
    return { references, error: null };
}

// Family guessed from the reference: its leading letters ("VAC12" → "VAC",
// "UL 50" → "UL"). Empty when the reference has no letter prefix ("206").
export function guessFamily(reference: string | null | undefined): string {
    const m = /^([^\d]*[A-Za-zÀ-ÿ][^\d]*)\d/.exec(clean(reference));
    return m ? m[1].trim().replace(/[-_\s]+$/, '') : '';
}
