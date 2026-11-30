// Turns a start reference and an optional end reference into the list of
// references to create, ascending, keeping the user's own prefix:
//   "ul1"  → "ul10"  → ul1, ul2, … ul10
//   "K01"  → "K12"   → K01 … K12 (keeps the zero padding)
//   "UL 50"→ "UL 52" → UL 50, UL 51, UL 52
//   "ul5"  → ""      → ul5 (single article)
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
