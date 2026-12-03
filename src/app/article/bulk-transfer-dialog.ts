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
 * add articles to a list one by one, set each quantity, then confirm once. Each line is sent
 * as a normal stock transfer (the backend checks stock atomically per line).
 */
@Component({
    selector: 'app-bulk-transfer-dialog',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, DialogModule, IconFieldModule, InputIconModule, InputNumberModule, InputTextModule, TableModule],
    template: `
        <p-dialog header="Transfert vers magasin" [visible]="visible" (visibleChange)="close($event)" [modal]="true" [draggable]="false" [style]="{ width: '95vw', maxWidth: '900px' }">
            <!-- Step 1: find and add articles one by one -->
            <h4 class="mt-0 mb-2">1. Ajouter des articles</h4>
            <p-iconfield class="block mb-2">
                <p-inputicon styleClass="pi pi-search" />
                <input pInputText class="w-full" [(ngModel)]="search" placeholder="Rechercher une référence ou une marque…" />
            </p-iconfield>
            <ul class="pick-list">
                <li *ngFor="let a of suggestions" (click)="add(a)">
                    <span class="font-semibold">{{ a.reference }}</span>
                    <span class="text-surface-500">{{ a.marque || '—' }}</span>
                    <span class="ml-auto text-sm text-surface-500">Inventaire : {{ a.stock }}</span>
                    <p-button icon="pi pi-plus" size="small" [rounded]="true" [text]="true" ariaLabel="Ajouter" />
                </li>
                <li *ngIf="!suggestions.length" class="text-surface-500 justify-center">{{ search ? 'Aucun article trouvé.' : 'Tous les articles disponibles sont déjà dans la liste.' }}</li>
            </ul>

            <!-- Step 2: set the quantity of each article in the list -->
            <h4 class="mt-4 mb-2">2. Quantités à transférer ({{ cart.length }})</h4>
            <p-table [value]="cart" dataKey="id">
                <ng-template #header>
                    <tr>
                        <th>Référence</th>
                        <th>Marque</th>
                        <th class="text-right">Inventaire</th>
                        <th style="width: 13rem">Quantité</th>
                        <th style="width: 3rem"></th>
                    </tr>
                </ng-template>
                <ng-template #body let-l>
                    <tr>
                        <td class="font-semibold">{{ l.reference }}</td>
                        <td>{{ l.marque || '—' }}</td>
                        <td class="text-right">{{ l.stock }}</td>
                        <td>
                            <div class="flex items-center gap-1">
                                <p-inputNumber [(ngModel)]="l.qty" [min]="1" [max]="l.stock" [showButtons]="true" buttonLayout="horizontal" inputStyleClass="w-14 text-center" decrementButtonClass="p-button-secondary p-button-text" incrementButtonClass="p-button-secondary p-button-text" incrementButtonIcon="pi pi-plus" decrementButtonIcon="pi pi-minus" />
                                <p-button label="Max" size="small" severity="secondary" [text]="true" (onClick)="l.qty = l.stock" />
                            </div>
                        </td>
                        <td><p-button icon="pi pi-times" severity="danger" [text]="true" [rounded]="true" (onClick)="remove(l)" ariaLabel="Retirer" /></td>
                    </tr>
                </ng-template>
                <ng-template #emptymessage>
                    <tr><td colspan="5" class="text-center text-surface-500 p-4">Aucun article ajouté. Cliquez sur un article ci-dessus pour l'ajouter.</td></tr>
                </ng-template>
            </p-table>

            <!-- Step 3: confirm everything at once -->
            <ng-template #footer>
                <span class="mr-auto text-surface-600">
                    <strong>{{ cart.length }}</strong> article(s), <strong>{{ totalUnits }}</strong> unité(s)
                </span>
                <p-button label="Annuler" severity="secondary" [text]="true" (onClick)="close(false)" />
                <p-button label="Confirmer le transfert" icon="pi pi-check" severity="success" [disabled]="!cart.length || saving" [loading]="saving" (onClick)="confirm()" />
            </ng-template>
        </p-dialog>
    `,
    styles: `
        .pick-list {
            list-style: none;
            margin: 0;
            padding: 0;
            max-height: 14rem;
            overflow-y: auto;
            border: 1px solid var(--surface-border);
            border-radius: 8px;
            li {
                display: flex;
                align-items: center;
                gap: 0.75rem;
                padding: 0.4rem 0.75rem;
                cursor: pointer;
                border-bottom: 1px solid var(--surface-border);
                &:last-child {
                    border-bottom: 0;
                }
                &:hover {
                    background: var(--surface-hover);
                }
            }
        }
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

    /** Every article that has inventory stock (the pool to pick from). */
    available: Line[] = [];
    /** Articles added to the transfer, each with its quantity. */
    cart: Line[] = [];
    search = '';
    saving = false;

    ngOnChanges(): void {
        // Start a fresh, empty list each time the dialog opens, with current stock numbers.
        if (this.visible && !this.saving) {
            this.search = '';
            this.cart = [];
            this.available = (this.articles || [])
                .filter((a) => Number(a.stockQuantity) > 0)
                .map((a) => ({ id: a._id, reference: a.reference || '—', marque: a.marque || a.family || '', stock: Number(a.stockQuantity), shop: Number(a.shopQuantity || 0), qty: 1 }))
                .sort((x, y) => x.reference.localeCompare(y.reference));
        }
    }

    /** Articles not yet in the list that match the search (first 30). */
    get suggestions(): Line[] {
        const t = this.search.trim().toLowerCase();
        return this.available.filter((l) => !this.cart.includes(l) && (!t || `${l.reference} ${l.marque}`.toLowerCase().includes(t))).slice(0, 30);
    }

    get totalUnits(): number {
        return this.cart.reduce((s, l) => s + (l.qty || 0), 0);
    }

    add(l: Line): void {
        l.qty = 1;
        this.cart = [...this.cart, l];
    }

    remove(l: Line): void {
        this.cart = this.cart.filter((x) => x !== l);
    }

    close(visible: boolean): void {
        if (!visible && !this.saving) this.visibleChange.emit(false);
    }

    confirm(): void {
        const items = this.cart.filter((l) => l.qty > 0);
        if (!items.length) return;
        this.saving = true;
        // One id for the whole pack (crypto.randomUUID needs HTTPS, which the LAN setup lacks).
        const batchId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
        // One request after another so each stock check sees the previous result.
        from(items)
            .pipe(
                concatMap((l) =>
                    this.transfers.create({ articleId: l.id, quantity: Math.min(l.qty, l.stock), batchId }).pipe(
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
