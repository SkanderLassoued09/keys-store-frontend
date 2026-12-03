import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { from, of } from 'rxjs';
import { catchError, concatMap, map, toArray } from 'rxjs/operators';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { StockTransferService } from '@/layout/service/stock-transfer.service';

interface Line {
    id: string;
    reference: string;
    marque: string;
    stock: number;
    shop: number;
    qty: number;
}

/**
 * Transfer several articles from the main inventory to the shop in one go:
 * type a quantity next to each article, then confirm once. Each line is sent
 * as a normal stock transfer (the backend checks stock atomically per line).
 */
@Component({
    selector: 'app-bulk-transfer-dialog',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, DialogModule, IconFieldModule, InputIconModule, InputNumberModule, InputTextModule, TableModule],
    template: `
        <p-dialog header="Transfert vers magasin" [visible]="visible" (visibleChange)="close($event)" [modal]="true" [draggable]="false" [style]="{ width: '95vw', maxWidth: '900px' }">
            <p class="mt-0 mb-3 text-surface-500">Saisissez la quantité à envoyer au magasin pour chaque article, puis confirmez une seule fois.</p>

            <div class="flex flex-wrap items-center gap-2 mb-3">
                <p-iconfield class="flex-1">
                    <p-inputicon styleClass="pi pi-search" />
                    <input pInputText class="w-full" [(ngModel)]="search" placeholder="Rechercher une référence ou une marque…" />
                </p-iconfield>
                <p-button *ngIf="selected.length" label="Tout effacer" icon="pi pi-times" severity="secondary" [text]="true" (onClick)="clear()" />
            </div>

            <p-table [value]="filtered" [scrollable]="true" scrollHeight="50vh" dataKey="id" [rowHover]="true">
                <ng-template #header>
                    <tr>
                        <th>Référence</th>
                        <th>Marque</th>
                        <th class="text-right">Inventaire</th>
                        <th class="text-right">Magasin</th>
                        <th style="width: 12rem">Quantité à transférer</th>
                    </tr>
                </ng-template>
                <ng-template #body let-l>
                    <tr [class.bg-green-50]="l.qty > 0">
                        <td class="font-semibold">{{ l.reference }}</td>
                        <td>{{ l.marque || '—' }}</td>
                        <td class="text-right">{{ l.stock }}</td>
                        <td class="text-right">{{ l.shop }}</td>
                        <td>
                            <div class="flex items-center gap-1">
                                <p-inputNumber [(ngModel)]="l.qty" [min]="0" [max]="l.stock" [showButtons]="true" buttonLayout="horizontal" inputStyleClass="w-14 text-center" decrementButtonClass="p-button-secondary p-button-text" incrementButtonClass="p-button-secondary p-button-text" incrementButtonIcon="pi pi-plus" decrementButtonIcon="pi pi-minus" />
                                <p-button label="Max" size="small" severity="secondary" [text]="true" (onClick)="l.qty = l.stock" />
                            </div>
                        </td>
                    </tr>
                </ng-template>
                <ng-template #emptymessage>
                    <tr><td colspan="5" class="text-center text-surface-500 p-4">Aucun article en inventaire.</td></tr>
                </ng-template>
            </p-table>

            <ng-template #footer>
                <span class="mr-auto text-surface-600">
                    <strong>{{ selected.length }}</strong> article(s), <strong>{{ totalUnits }}</strong> unité(s)
                </span>
                <p-button label="Annuler" severity="secondary" [text]="true" (onClick)="close(false)" />
                <p-button label="Confirmer le transfert" icon="pi pi-check" severity="success" [disabled]="!selected.length || saving" [loading]="saving" (onClick)="confirm()" />
            </ng-template>
        </p-dialog>
    `
})
export class BulkTransferDialog implements OnChanges {
    private readonly transfers = inject(StockTransferService);

    @Input() visible = false;
    @Output() visibleChange = new EventEmitter<boolean>();
    /** All articles from the store; only those with inventory stock are listed. */
    @Input() articles: any[] | null = [];
    /** Emits the result after confirming, so the page can reload and show a message. */
    @Output() done = new EventEmitter<{ ok: number; failed: string[] }>();

    lines: Line[] = [];
    search = '';
    saving = false;

    ngOnChanges(): void {
        // Rebuild the list each time the dialog opens, from fresh stock numbers.
        if (this.visible && !this.saving) {
            this.search = '';
            this.lines = (this.articles || [])
                .filter((a) => Number(a.stockQuantity) > 0)
                .map((a) => ({ id: a._id, reference: a.reference || '—', marque: a.marque || a.family || '', stock: Number(a.stockQuantity), shop: Number(a.shopQuantity || 0), qty: 0 }))
                .sort((x, y) => x.reference.localeCompare(y.reference));
        }
    }

    get filtered(): Line[] {
        const t = this.search.trim().toLowerCase();
        return t ? this.lines.filter((l) => `${l.reference} ${l.marque}`.toLowerCase().includes(t)) : this.lines;
    }

    get selected(): Line[] {
        return this.lines.filter((l) => l.qty > 0);
    }

    get totalUnits(): number {
        return this.selected.reduce((s, l) => s + l.qty, 0);
    }

    clear(): void {
        this.lines.forEach((l) => (l.qty = 0));
    }

    close(visible: boolean): void {
        if (!visible && !this.saving) this.visibleChange.emit(false);
    }

    confirm(): void {
        const items = this.selected;
        if (!items.length) return;
        this.saving = true;
        // One request after another so each stock check sees the previous result.
        from(items)
            .pipe(
                concatMap((l) =>
                    this.transfers.create({ articleId: l.id, quantity: Math.min(l.qty, l.stock) }).pipe(
                        map(() => null as string | null),
                        catchError((e) => of(`${l.reference} : ${e?.error?.message || 'échec'}`))
                    )
                ),
                toArray()
            )
            .subscribe((results) => {
                const failed = results.filter((r): r is string => !!r);
                this.saving = false;
                this.done.emit({ ok: results.length - failed.length, failed });
                this.visibleChange.emit(false);
            });
    }
}
