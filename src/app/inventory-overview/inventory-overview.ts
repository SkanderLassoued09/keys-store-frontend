import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { API_CONFIG } from 'src/api.config';

// Shape returned by GET /inventory-overview (unchanged backend).
type OverviewItem =
    | { kind: 'article'; id: string; reference: string; marque: string; stockQuantity: number; shopQuantity: number }
    | { kind: 'speciale'; id: string; name: string; category: string; quantity: number }
    | { kind: 'supply'; id: string; name: string; category: string; quantity: number; status: 'INVENTORY' | 'SHOP' };

interface OverviewGroup {
    key: string;
    name: string;
    unassigned: boolean;
    items: OverviewItem[];
}

interface InventoryOverview {
    emplacements: OverviewGroup[];
}

type Kind = OverviewItem['kind'];
type Filter = 'all' | Kind | 'low';

/** One flat row per item, ready for the table. */
interface Row {
    id: string;
    kind: Kind;
    name: string;
    detail: string;
    emplacement: string;
    inventory: number;
    shop: number;
    total: number;
}

const LOW_STOCK = 5;
const KIND_LABEL: Record<Kind, string> = { article: 'Article', speciale: 'Article spécial', supply: 'Fourniture' };

// Inventaire & Magasin: one table listing every item, where it is stored, and
// how many are in the main inventory (home) and in the shop. Read-only, owner only.
@Component({
    selector: 'app-inventory-overview',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, IconFieldModule, InputIconModule, InputTextModule, TableModule, TagModule],
    templateUrl: './inventory-overview.html',
    styleUrl: './inventory-overview.scss'
})
export class InventoryOverviewPage implements OnInit {
    private readonly http = inject(HttpClient);

    readonly lowStock = LOW_STOCK;
    readonly kindLabel: Record<string, string> = KIND_LABEL;
    readonly filters: { key: Filter; label: string }[] = [
        { key: 'all', label: 'Tout' },
        { key: 'article', label: 'Articles' },
        { key: 'speciale', label: 'Articles spéciaux' },
        { key: 'supply', label: 'Fournitures' },
        { key: 'low', label: 'Stock bas' }
    ];

    rows: Row[] = [];
    visibleRows: Row[] = [];
    totals = { inventory: 0, shop: 0, low: 0 };
    loading = false;
    error: string | null = null;

    search = '';
    filter: Filter = 'all';

    ngOnInit(): void {
        this.load();
    }

    load(): void {
        this.loading = true;
        this.error = null;
        this.http.get<InventoryOverview>(`${API_CONFIG.baseUrl}/inventory-overview`).subscribe({
            next: (d) => {
                this.rows = this.toRows(d);
                this.totals = {
                    inventory: this.rows.reduce((s, r) => s + r.inventory, 0),
                    shop: this.rows.reduce((s, r) => s + r.shop, 0),
                    low: this.rows.filter((r) => this.isLow(r)).length
                };
                this.applyFilters();
                this.loading = false;
            },
            error: (e) => {
                this.error = e?.error?.message || e?.message || 'Chargement impossible';
                this.loading = false;
            }
        });
    }

    setFilter(f: Filter): void {
        this.filter = f;
        this.applyFilters();
    }

    applyFilters(): void {
        const term = this.search.trim().toLowerCase();
        this.visibleRows = this.rows.filter((r) => {
            if (this.filter === 'low' ? !this.isLow(r) : this.filter !== 'all' && r.kind !== this.filter) return false;
            return !term || `${r.name} ${r.detail} ${r.emplacement}`.toLowerCase().includes(term);
        });
    }

    isLow(r: Row): boolean {
        return r.total <= LOW_STOCK;
    }

    qtyClass(q: number): string {
        return q <= 0 ? 'qty zero' : q <= LOW_STOCK ? 'qty low' : 'qty';
    }

    // Flatten emplacement groups into rows. Articles have both pools; special
    // articles live in the inventory; a supply sits in one pool given by its status.
    private toRows(d: InventoryOverview): Row[] {
        const rows: Row[] = [];
        for (const g of d.emplacements) {
            const emplacement = g.unassigned ? '' : g.name;
            for (const it of g.items) {
                let row: Omit<Row, 'total'>;
                if (it.kind === 'article') {
                    row = { id: it.id, kind: it.kind, name: it.reference, detail: it.marque || '', emplacement, inventory: it.stockQuantity, shop: it.shopQuantity };
                } else if (it.kind === 'supply') {
                    const inShop = it.status === 'SHOP';
                    row = { id: it.id, kind: it.kind, name: it.name, detail: it.category || '', emplacement, inventory: inShop ? 0 : it.quantity, shop: inShop ? it.quantity : 0 };
                } else {
                    row = { id: it.id, kind: it.kind, name: it.name, detail: it.category || '', emplacement, inventory: it.quantity, shop: 0 };
                }
                rows.push({ ...row, total: row.inventory + row.shop });
            }
        }
        return rows;
    }
}
