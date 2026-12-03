// Facture / Devis rendering shared by the shop modal (live preview + print)
// and the documents list (reprint). Everything here is pure: the saved
// `content` of a generated document is enough to reproduce the sheet.

export type InvoiceType = 'FACTURE' | 'DEVIS';

export interface InvoiceLine {
    designation: string;
    qty: number;
    unitPrice: number;
    articleId?: string;
}

export interface InvoiceContent {
    type: InvoiceType;
    number?: string;
    date?: string;
    withTva: boolean;
    tvaRate: number;
    remisePercent: number;
    timbre: boolean;
    clientName?: string;
    clientMf?: string;
    shopMf?: string;
    lines: InvoiceLine[];
}

export interface InvoiceTotals {
    subtotal: number;
    remise: number;
    netHt: number;
    tva: number;
    timbre: number;
    net: number;
}

export const TIMBRE_FISCAL = 1;
export const LOGO_PATH = 'assets/logo%20shop.PNG';

const round3 = (n: number) => Math.round((n + Number.EPSILON) * 1000) / 1000;

export function fmt3(n: number): string {
    return round3(n).toLocaleString('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }).replace(/ | /g, ' ');
}

export function lineTotal(l: InvoiceLine): number {
    return round3((Number(l.qty) || 0) * (Number(l.unitPrice) || 0));
}

/** TVA and timbre only exist on "Avec TVA"; the timbre only on a facture. */
export function computeTotals(c: InvoiceContent): InvoiceTotals {
    const subtotal = round3(c.lines.reduce((s, l) => s + lineTotal(l), 0));
    const remise = round3((subtotal * Math.max(0, c.remisePercent || 0)) / 100);
    const netHt = round3(subtotal - remise);
    const tva = c.withTva ? round3((netHt * (c.tvaRate || 0)) / 100) : 0;
    const timbre = c.withTva && c.type === 'FACTURE' && c.timbre ? TIMBRE_FISCAL : 0;
    return { subtotal, remise, netHt, tva, timbre, net: round3(netHt + tva + timbre) };
}

// ---------- amount in French words ----------
const UNITS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
const TENS = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre-vingt', 'quatre-vingt'];

function below100(n: number): string {
    if (n < 20) return UNITS[n];
    const t = Math.floor(n / 10);
    let u = n % 10;
    if (t === 7 || t === 9) u += 10; // soixante-dix, quatre-vingt-dix
    let word = TENS[t];
    if (u === 0) return t === 8 ? 'quatre-vingts' : word;
    if ((u === 1 || u === 11) && t < 8) return `${word} et ${UNITS[u]}`;
    return `${word}-${UNITS[u]}`;
}

function below1000(n: number): string {
    const h = Math.floor(n / 100);
    const r = n % 100;
    let s = '';
    if (h > 0) s = h === 1 ? 'cent' : `${UNITS[h]} cent${r === 0 ? 's' : ''}`;
    if (r > 0) s += (s ? ' ' : '') + below100(r);
    return s;
}

export function numberToFrench(n: number): string {
    n = Math.floor(n);
    if (n === 0) return 'zéro';
    const parts: string[] = [];
    const millions = Math.floor(n / 1_000_000);
    const thousands = Math.floor((n % 1_000_000) / 1000);
    const rest = n % 1000;
    if (millions) parts.push(`${below1000(millions)} million${millions > 1 ? 's' : ''}`);
    if (thousands) parts.push(thousands === 1 ? 'mille' : below1000(thousands).replace(/(cent|vingt)s$/, '$1') + ' mille');
    if (rest) parts.push(below1000(rest));
    return parts.join(' ');
}

export function amountInWords(amount: number): string {
    const total = Math.round(round3(amount) * 1000);
    const dinars = Math.floor(total / 1000);
    const millimes = total % 1000;
    let s = `${numberToFrench(dinars)} dinar${dinars > 1 ? 's' : ''}`;
    if (millimes) s += ` et ${numberToFrench(millimes)} millime${millimes > 1 ? 's' : ''}`;
    return s.charAt(0).toUpperCase() + s.slice(1);
}

// ---------- HTML ----------
const esc = (v: unknown) =>
    String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

function formatDate(iso?: string): string {
    const d = iso ? new Date(iso) : new Date();
    const p = (n: number) => String(n).padStart(2, '0');
    return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function logoUrl(): string {
    return new URL(LOGO_PATH, document.baseURI).href;
}

export function renderInvoiceHtml(c: InvoiceContent): string {
    const t = computeTotals(c);
    const tvaLabel = `TVA (${fmt3(c.tvaRate).replace(/[,.]?0+$/, '')}%)`;
    const isFacture = c.type === 'FACTURE';
    const title = isFacture ? 'FACTURE' : 'DEVIS';
    const number = c.number || `${isFacture ? 'FAC' : 'DEV'}-${new Date().getFullYear()}-····`;
    const remiseLabel = `Remise (${c.remisePercent}%)`;

    const head = c.withTva
        ? `<th class="l">Désignation</th><th class="q">Qté</th><th class="n">P.U. HT</th><th>Total HT</th><th>${tvaLabel}</th><th>Total TTC</th>`
        : `<th class="l">Désignation</th><th class="q">Qté</th><th class="n">P.U. (DT)</th><th>Total (DT)</th>`;

    const rows = c.lines
        .map((l) => {
            const ht = lineTotal(l);
            if (!c.withTva) return `<tr><td class="l">${esc(l.designation)}</td><td class="q">${esc(l.qty)}</td><td class="n">${fmt3(l.unitPrice)}</td><td>${fmt3(ht)}</td></tr>`;
            const tva = round3((ht * c.tvaRate) / 100);
            return `<tr><td class="l">${esc(l.designation)}</td><td class="q">${esc(l.qty)}</td><td class="n">${fmt3(l.unitPrice)}</td><td>${fmt3(ht)}</td><td>${fmt3(tva)}</td><td>${fmt3(ht + tva)}</td></tr>`;
        })
        .join('');

    const sum: string[] = [];
    if (c.withTva) {
        sum.push(`<tr><td>Total HT</td><td>${fmt3(t.subtotal)} DT</td></tr>`);
        if (t.remise > 0) sum.push(`<tr><td>${remiseLabel}</td><td>- ${fmt3(t.remise)} DT</td></tr><tr><td>Net HT</td><td>${fmt3(t.netHt)} DT</td></tr>`);
        sum.push(`<tr><td>Total ${tvaLabel}</td><td>${fmt3(t.tva)} DT</td></tr>`);
        if (t.timbre) sum.push(`<tr><td>Timbre Fiscal</td><td>${fmt3(t.timbre)} DT</td></tr>`);
        sum.push(`<tr class="net"><td>NET À PAYER (TTC)</td><td>${fmt3(t.net)} DT</td></tr>`);
    } else {
        if (t.remise > 0) sum.push(`<tr><td>Sous-Total</td><td>${fmt3(t.subtotal)} DT</td></tr><tr><td>${remiseLabel}</td><td>- ${fmt3(t.remise)} DT</td></tr>`);
        sum.push(`<tr class="net"><td>NET À PAYER (DT)</td><td>${fmt3(t.net)} DT</td></tr>`);
    }

    const words = `Arrêté${isFacture ? 'e la présente facture' : ' le présent devis'} à la somme de : <b>${esc(amountInWords(t.net))}</b>`;

    return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${title} ${esc(number)}</title>
<style>
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; background: #fff; }
body { font-family: Arial, Helvetica, sans-serif; color: #1E293B; font-size: 12px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.facture-print-sheet { width: 210mm; min-height: 297mm; margin: 0 auto; padding: 15mm 16mm; display: flex; flex-direction: column; }
.top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #C81E1E; padding-bottom: 10px; }
.shop img { height: 70px; image-rendering: -webkit-optimize-contrast; display: block; margin-bottom: 6px; }
.shop .name { font-size: 17px; font-weight: 800; }
.shop .sub { color: #C81E1E; font-weight: 600; margin-bottom: 4px; }
.shop div { line-height: 1.5; }
.doc { text-align: right; }
.doc h1 { margin: 0 0 8px; font-size: 30px; letter-spacing: 3px; color: #C81E1E; }
.doc div { line-height: 1.6; }
.client { margin: 16px 0; padding: 10px 14px; border-left: 4px solid #1E293B; background: #F1F5F9; width: 60%; }
.client .lbl { font-size: 10px; text-transform: uppercase; color: #64748B; letter-spacing: 1px; }
.client .cname { font-size: 14px; font-weight: 700; }
table.items { width: 100%; border-collapse: collapse; }
table.items th { background: #1E293B; color: #fff; padding: 7px 6px; font-weight: 600; text-align: right; }
table.items td { padding: 6px; border-bottom: 1px solid #E2E8F0; text-align: right; }
table.items .l { text-align: left; white-space: pre-wrap; }
table.items th.q, table.items td.q { text-align: center; width: 12mm; }
table.items th.n, table.items td.n { width: 26mm; white-space: nowrap; font-variant-numeric: tabular-nums; }
table.items tbody tr:nth-child(even) td { background: #F8FAFC; }
.summary { margin-left: auto; margin-top: 14px; border-collapse: collapse; min-width: 50%; }
.summary td { padding: 5px 8px; text-align: right; }
.summary td:first-child { text-align: left; color: #475569; }
.summary tr.net td { background: #C81E1E; color: #fff; font-weight: 800; font-size: 14px; }
.words { margin-top: 18px; font-style: italic; }
.footer { margin-top: auto; padding-top: 30px; display: flex; justify-content: flex-end; }
.footer .sign { width: 45%; border-top: 1px solid #94A3B8; text-align: center; padding-top: 4px; color: #64748B; }
</style></head><body><div class="facture-print-sheet">
<div class="top">
  <div class="shop">
    <img src="${logoUrl()}" alt="Maison de la Clé">
    <div class="sub">Serrurerie Générale &amp; Programmation Auto</div>
    <div><b>Adresse :</b> Carrefour La Marsa Tunis</div>
    <div><b>Tél :</b> 98 336 721 - 93 115 118</div>
    ${c.withTva ? `<div><b>MF :</b> ${esc(c.shopMf?.trim() || 'XXXXXXX')}</div>` : ''}
  </div>
  <div class="doc">
    <h1>${title}</h1>
    <div><b>N° :</b> ${esc(number)}</div>
    <div><b>Date :</b> ${formatDate(c.date)}</div>
  </div>
</div>
<div class="client">
  <div class="lbl">Client</div>
  <div class="cname">${esc(c.clientName?.trim() || 'Client Comptoir')}</div>
  ${c.clientMf?.trim() ? `<div><b>MF :</b> ${esc(c.clientMf.trim())}</div>` : ''}
</div>
<table class="items"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>
<table class="summary">${sum.join('')}</table>
<div class="words">${words}</div>
<div class="footer"><div class="sign">Cachet &amp; signature</div></div>
</div></body></html>`;
}

/** Prints through a hidden iframe (the browser's "Enregistrer en PDF" works too). */
export function printInvoice(c: InvoiceContent): void {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
    document.body.appendChild(frame);
    const doc = frame.contentDocument!;
    doc.open();
    doc.write(renderInvoiceHtml(c));
    doc.close();
    const go = () => {
        frame.contentWindow!.focus();
        frame.contentWindow!.print();
        setTimeout(() => frame.remove(), 1000);
    };
    const img = doc.querySelector('img');
    if (img && !img.complete) {
        img.addEventListener('load', go, { once: true });
        img.addEventListener('error', go, { once: true });
    } else {
        setTimeout(go, 50);
    }
}
