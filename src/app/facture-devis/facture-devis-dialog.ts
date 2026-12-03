import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, EventEmitter, inject, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { MessageService } from 'primeng/api';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { API_CONFIG } from 'src/api.config';
import { computeTotals, fmt3, InvoiceContent, InvoiceLine, InvoiceType, lineTotal, printInvoice, renderInvoiceHtml } from './invoice-print';

interface ArticleOption {
    _id: string;
    reference: string;
    marque?: string;
    sellingPrice: number;
    label: string;
}

interface ClientOption {
    id: string;
    name: string;
}

// Shop POS "Facture / Devis" generator. Document only: it saves a record in
// the Document collection and prints; it never creates a WorkOrder or moves stock.
@Component({
    selector: 'app-facture-devis-dialog',
    standalone: true,
    imports: [CommonModule, FormsModule, AutoCompleteModule, ButtonModule, CheckboxModule, DialogModule, InputNumberModule, InputTextModule, SelectModule, SelectButtonModule, TableModule, TagModule],
    template: `
        <p-dialog [visible]="visible" (visibleChange)="visibleChange.emit($event)" [modal]="true" [style]="{ width: step === 1 ? '860px' : '1250px', maxWidth: '97vw' }" [header]="step === 0 ? 'Factures / Devis enregistrés' : 'Facture / Devis'" [draggable]="false">
            <!-- ========== HISTORY ========== -->
            <ng-container *ngIf="step === 0">
                <p-table [value]="history" [loading]="historyLoading" [rows]="10" [paginator]="history.length > 10" dataKey="_id" size="small">
                    <ng-template pTemplate="header">
                        <tr>
                            <th>Type</th>
                            <th>N°</th>
                            <th>Date</th>
                            <th>Client</th>
                            <th class="text-right">Montant</th>
                            <th></th>
                        </tr>
                    </ng-template>
                    <ng-template pTemplate="body" let-d>
                        <tr>
                            <td><p-tag [value]="d.type === 'FACTURE' ? 'Facture' : 'Devis'" [severity]="d.type === 'FACTURE' ? 'success' : 'info'" /></td>
                            <td>{{ d.number }}</td>
                            <td>{{ d.date | date: 'dd/MM/yyyy' }}</td>
                            <td>{{ d.clientName || 'Client Comptoir' }}</td>
                            <td class="text-right">{{ d.amount | number: '1.3-3' }} DT</td>
                            <td><p-button icon="pi pi-print" [text]="true" [rounded]="true" title="Réimprimer" (onClick)="reprint(d)" /></td>
                        </tr>
                    </ng-template>
                    <ng-template pTemplate="emptymessage"><tr><td colspan="6" class="text-center">Aucun document généré.</td></tr></ng-template>
                </p-table>
                <div class="flex justify-end mt-3"><p-button label="Retour" icon="pi pi-arrow-left" severity="secondary" [outlined]="true" (onClick)="step = 1" /></div>
            </ng-container>

            <!-- ========== STEP 1 ========== -->
            <ng-container *ngIf="step === 1">
                <div class="flex flex-wrap gap-4 items-end mb-4">
                    <div class="flex flex-col gap-1">
                        <label class="font-semibold">Document</label>
                        <p-selectbutton [options]="typeOptions" [(ngModel)]="type" optionLabel="label" optionValue="value" [allowEmpty]="false" (onChange)="syncTimbre()" />
                    </div>
                    <div class="flex flex-col gap-1">
                        <label class="font-semibold">TVA</label>
                        <p-selectbutton [options]="tvaOptions" [(ngModel)]="withTva" optionLabel="label" optionValue="value" [allowEmpty]="false" (onChange)="syncTimbre()" />
                    </div>
                    <div class="flex flex-col gap-1" *ngIf="withTva">
                        <label class="font-semibold">Taux TVA</label>
                        <p-inputNumber [(ngModel)]="tvaRate" [min]="0" [max]="100" suffix=" %" [maxFractionDigits]="2" inputStyleClass="w-20" />
                    </div>
                    <p-button class="ml-auto" label="Historique" icon="pi pi-history" severity="secondary" [text]="true" (onClick)="openHistory()" />
                </div>

                <div class="flex flex-wrap gap-2 items-end mb-2">
                    <div class="flex flex-col gap-1 grow" style="min-width: 260px">
                        <label>Article</label>
                        <p-select [options]="articles" [(ngModel)]="pickedArticle" optionLabel="label" [filter]="true" filterBy="label" placeholder="Rechercher un article (référence, marque)…" appendTo="body" [showClear]="true" class="w-full" [virtualScroll]="articles.length > 50" [virtualScrollItemSize]="38">
                            <ng-template let-a pTemplate="item">
                                <div class="flex justify-between w-full gap-3">
                                    <span><b>{{ a.reference }}</b> <span class="text-surface-500">{{ a.marque }}</span></span>
                                    <span>{{ fmt3(a.sellingPrice) }} DT</span>
                                </div>
                            </ng-template>
                        </p-select>
                    </div>
                    <div class="flex flex-col gap-1">
                        <label>Qté</label>
                        <p-inputNumber [(ngModel)]="pickedQty" [min]="1" [showButtons]="true" buttonLayout="horizontal" inputStyleClass="w-14 text-center" incrementButtonIcon="pi pi-plus" decrementButtonIcon="pi pi-minus" />
                    </div>
                    <p-button label="Ajouter" icon="pi pi-plus" [disabled]="!pickedArticle || !pickedQty" (onClick)="addArticle()" />
                    <p-button label="Ligne libre" icon="pi pi-pencil" severity="secondary" [outlined]="true" (onClick)="addFreeLine()" />
                </div>

                <p-table [value]="lines" size="small" styleClass="mt-3">
                    <ng-template pTemplate="header">
                        <tr>
                            <th>Désignation</th>
                            <th style="width: 7rem">Qté</th>
                            <th style="width: 10rem">P.U. {{ withTva ? 'HT' : '(DT)' }}</th>
                            <th class="text-right" style="width: 8rem">Total</th>
                            <th style="width: 3rem"></th>
                        </tr>
                    </ng-template>
                    <ng-template pTemplate="body" let-l let-i="rowIndex">
                        <tr>
                            <td><input pInputText [(ngModel)]="l.designation" class="w-full" placeholder="Désignation" /></td>
                            <td><p-inputNumber [(ngModel)]="l.qty" [min]="1" inputStyleClass="w-full" /></td>
                            <td>
                                <p-inputNumber *ngIf="!l.articleId; else lockedPrice" [(ngModel)]="l.unitPrice" [min]="0" [minFractionDigits]="3" [maxFractionDigits]="3" inputStyleClass="w-full" />
                                <ng-template #lockedPrice><span class="inline-flex items-center gap-2"><i class="pi pi-lock text-surface-400" title="Prix catalogue (utilisez la remise)"></i>{{ fmt3(l.unitPrice) }}</span></ng-template>
                            </td>
                            <td class="text-right">{{ fmt3(lineTotal(l)) }}</td>
                            <td><p-button icon="pi pi-trash" severity="danger" [text]="true" [rounded]="true" (onClick)="lines.splice(i, 1)" /></td>
                        </tr>
                    </ng-template>
                    <ng-template pTemplate="emptymessage"><tr><td colspan="5" class="text-center text-surface-500">Ajoutez des articles ou une ligne libre.</td></tr></ng-template>
                </p-table>

                <div class="flex justify-between items-center mt-4">
                    <span class="font-semibold">Sous-total : {{ fmt3(subtotal) }} DT</span>
                    <p-button label="Terminer / Suivant" icon="pi pi-arrow-right" iconPos="right" severity="success" [disabled]="!linesValid" (onClick)="goPreview()" />
                </div>
            </ng-container>

            <!-- ========== STEP 2 ========== -->
            <div *ngIf="step === 2" class="flex flex-col lg:flex-row gap-4">
                <div class="flex flex-col gap-3" style="min-width: 280px; max-width: 340px">
                    <div class="flex flex-col gap-1">
                        <label class="font-semibold">Remise (%)</label>
                        <p-inputNumber [(ngModel)]="remisePercent" [min]="0" [max]="100" [maxFractionDigits]="2" suffix=" %" (ngModelChange)="refresh()" inputStyleClass="w-full" />
                    </div>
                    <div class="flex flex-col gap-1">
                        <label class="font-semibold">Client / Raison sociale</label>
                        <p-autocomplete [(ngModel)]="clientName" [suggestions]="clientSuggestions" (completeMethod)="searchClients($event.query)" (ngModelChange)="onClientChange($event)" optionLabel="name" placeholder="Client Comptoir" appendTo="body" styleClass="w-full" inputStyleClass="w-full" />
                    </div>
                    <div class="flex flex-col gap-1">
                        <label class="font-semibold">Matricule fiscal (MF)</label>
                        <input pInputText [(ngModel)]="clientMf" (ngModelChange)="refresh()" placeholder="Optionnel" />
                    </div>
                    <div class="flex items-center gap-2" *ngIf="withTva && type === 'FACTURE'">
                        <p-checkbox [(ngModel)]="timbre" [binary]="true" inputId="timbre" (onChange)="refresh()" />
                        <label for="timbre">Timbre fiscal (1,000 DT)</label>
                    </div>
                    <div class="p-3 rounded-lg" style="background: #1E293B; color: #fff">
                        <div class="text-sm opacity-80">Net à payer</div>
                        <div class="text-2xl font-bold">{{ fmt3(totals.net) }} DT</div>
                    </div>
                    <div class="flex flex-col gap-2 mt-auto">
                        <p-button label="Imprimer / Enregistrer PDF" icon="pi pi-print" styleClass="w-full" [loading]="saving" (onClick)="saveAndPrint()" [style]="{ background: '#C81E1E', borderColor: '#C81E1E' }" />
                        <p-button label="Modifier les articles" icon="pi pi-arrow-left" severity="secondary" [outlined]="true" styleClass="w-full" (onClick)="step = 1" />
                    </div>
                </div>
                <div class="grow overflow-auto rounded border border-surface-300" style="background: #e2e8f0; padding: 12px">
                    <iframe [srcdoc]="previewHtml" title="Aperçu" style="width: 210mm; height: 297mm; border: 0; background: #fff; display: block; margin: 0 auto; box-shadow: 0 2px 12px rgba(0,0,0,.2)"></iframe>
                </div>
            </div>
        </p-dialog>
    `
})
export class FactureDevisDialog implements OnChanges {
    private readonly http = inject(HttpClient);
    private readonly sanitizer = inject(DomSanitizer);
    private readonly messages = inject(MessageService);
    private readonly api = API_CONFIG.baseUrl;

    @Input() visible = false;
    @Output() visibleChange = new EventEmitter<boolean>();

    readonly typeOptions = [
        { label: 'Facture', value: 'FACTURE' },
        { label: 'Devis', value: 'DEVIS' }
    ];
    readonly tvaOptions = [
        { label: 'Sans TVA', value: false },
        { label: 'Avec TVA', value: true }
    ];
    readonly fmt3 = fmt3;
    readonly lineTotal = lineTotal;

    step: 0 | 1 | 2 = 1;
    type: InvoiceType = 'FACTURE';
    withTva = false;
    tvaRate = 19;
    timbre = false;
    remisePercent: number | null = 0;
    clientName: string | ClientOption | null = '';
    clientId: string | null = null;
    clientMf = '';
    lines: InvoiceLine[] = [];

    articles: ArticleOption[] = [];
    pickedArticle: ArticleOption | null = null;
    pickedQty = 1;
    private clients: ClientOption[] = [];
    clientSuggestions: ClientOption[] = [];
    private shopMf = '';

    previewHtml: SafeHtml = '';
    saving = false;
    history: any[] = [];
    historyLoading = false;
    private loaded = false;

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['visible'] && this.visible && !this.loaded) this.loadRefs();
    }

    private loadRefs(): void {
        this.loaded = true;
        this.http.get<any[]>(`${this.api}/article`).subscribe({
            next: (list) =>
                (this.articles = (list || []).map((a) => ({
                    _id: a._id,
                    reference: a.reference,
                    marque: a.marque,
                    sellingPrice: Number(a.sellingPrice) || 0,
                    label: [a.reference, a.marque].filter(Boolean).join(' — ')
                }))),
            error: () => (this.loaded = false)
        });
        this.http.get<any[]>(`${this.api}/client`).subscribe({
            next: (list) => (this.clients = (list || []).map((c) => ({ id: c._id ?? c.id, name: [c.firstName, c.lastName].filter(Boolean).join(' ') || c.name || '' })).filter((c) => c.name)),
            error: () => {}
        });
        this.http.get<any>(`${this.api}/settings`).subscribe({ next: (s) => (this.shopMf = s?.shopMf || ''), error: () => {} });
    }

    get subtotal(): number {
        return this.lines.reduce((s, l) => s + lineTotal(l), 0);
    }

    get linesValid(): boolean {
        return this.lines.length > 0 && this.lines.every((l) => l.designation?.trim() && l.qty > 0 && l.unitPrice >= 0);
    }

    get totals() {
        return computeTotals(this.content());
    }

    syncTimbre(): void {
        // Timbre defaults on only for Facture + Avec TVA.
        this.timbre = this.withTva && this.type === 'FACTURE';
    }

    addArticle(): void {
        const a = this.pickedArticle;
        if (!a) return;
        const existing = this.lines.find((l) => l.articleId === a._id);
        if (existing) existing.qty += this.pickedQty || 1;
        else this.lines.push({ articleId: a._id, designation: a.label, qty: this.pickedQty || 1, unitPrice: a.sellingPrice });
        this.pickedArticle = null;
        this.pickedQty = 1;
    }

    addFreeLine(): void {
        this.lines.push({ designation: '', qty: 1, unitPrice: 0 });
    }

    goPreview(): void {
        this.step = 2;
        this.refresh();
    }

    searchClients(q: string): void {
        const n = (q || '').toLowerCase();
        this.clientSuggestions = this.clients.filter((c) => c.name.toLowerCase().includes(n)).slice(0, 10);
    }

    onClientChange(v: string | ClientOption | null): void {
        this.clientId = v && typeof v === 'object' ? v.id : null;
        this.refresh();
    }

    private clientNameText(): string {
        const v = this.clientName;
        return (v && typeof v === 'object' ? v.name : v || '').trim();
    }

    private content(): InvoiceContent {
        return {
            type: this.type,
            withTva: this.withTva,
            tvaRate: this.withTva ? Number(this.tvaRate) || 0 : 0,
            remisePercent: Number(this.remisePercent) || 0,
            timbre: this.withTva && this.type === 'FACTURE' && this.timbre,
            clientName: this.clientNameText() || undefined,
            clientMf: this.clientMf.trim() || undefined,
            shopMf: this.shopMf || undefined,
            lines: this.lines.map((l) => ({ ...l, designation: l.designation.trim(), qty: Number(l.qty) || 0, unitPrice: Number(l.unitPrice) || 0 }))
        };
    }

    refresh(): void {
        this.previewHtml = this.sanitizer.bypassSecurityTrustHtml(renderInvoiceHtml(this.content()));
    }

    saveAndPrint(): void {
        const content = this.content();
        this.saving = true;
        this.http
            .post<any>(`${this.api}/document`, {
                type: content.type,
                amount: computeTotals(content).net,
                client: this.clientId || undefined,
                clientName: content.clientName,
                clientMf: content.clientMf,
                content
            })
            .subscribe({
                next: (saved) => {
                    this.saving = false;
                    const final: InvoiceContent = { ...content, ...(saved?.content || {}), number: saved?.number, date: saved?.date };
                    this.previewHtml = this.sanitizer.bypassSecurityTrustHtml(renderInvoiceHtml(final));
                    this.messages.add({ severity: 'success', summary: `${content.type === 'FACTURE' ? 'Facture' : 'Devis'} ${saved?.number} enregistré(e)` });
                    printInvoice(final);
                    this.reset();
                },
                error: (err) => {
                    this.saving = false;
                    this.messages.add({ severity: 'error', summary: 'Erreur', detail: err?.error?.message || 'Enregistrement impossible' });
                }
            });
    }

    private reset(): void {
        this.step = 1;
        this.lines = [];
        this.remisePercent = 0;
        this.clientName = '';
        this.clientId = null;
        this.clientMf = '';
        this.syncTimbre();
    }

    openHistory(): void {
        this.step = 0;
        this.historyLoading = true;
        this.http.get<any[]>(`${this.api}/document`, { params: { generated: 'true' } }).subscribe({
            next: (docs) => {
                this.history = docs;
                this.historyLoading = false;
            },
            error: () => (this.historyLoading = false)
        });
    }

    reprint(d: any): void {
        if (!d?.content) return;
        printInvoice({ ...d.content, number: d.number, date: d.date, shopMf: d.content.shopMf || this.shopMf });
    }
}
