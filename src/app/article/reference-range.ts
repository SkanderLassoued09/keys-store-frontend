// Turns the "Référence" field into the list of references to create.
// No numbering, no sequence: exactly what the user typed, in that order.
//   "2055, 3376, 2454" → 2055, 3376, 2454
//   "2055 3376 2454"   → 2055, 3376, 2454
//   "UL50; UL55"       → UL50, UL55
//   "ul5"              → ul5 (single article)
// Separators: comma, semicolon, new line or spaces. Duplicates are removed.
export const MAX_BATCH = 200;

export interface ReferenceRange {
    references: string[];
    error: string | null;
}

export function parseReferences(raw: string | null | undefined): ReferenceRange {
    const list = (raw ?? '').split(/[,;\s]+/).map((v) => v.trim()).filter(Boolean);
    const seen = new Set<string>();
    const references = list.filter((n) => !seen.has(n.toLowerCase()) && seen.add(n.toLowerCase()));
    if (references.length > MAX_BATCH) return { references: [], error: `${MAX_BATCH} articles maximum à la fois.` };
    return { references, error: null };
}
