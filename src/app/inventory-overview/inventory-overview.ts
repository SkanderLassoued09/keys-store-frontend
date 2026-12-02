import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { TagModule } from 'primeng/tag';
import { API_CONFIG } from 'src/api.config';

export type OverviewItem =
    | { kind: 'article'; id: string; reference: string; marque: string; stockQuantity: number; shopQuantity: number }
    | { kind: 'speciale'; id: string; name: string; category: string; quantity: number }
    | { kind: 'supply'; id: string; name: string; category: string; quantity: number; status: 'INVENTORY' | 'SHOP' };

export interface OverviewGroup {
    key: string;
    name: string;
    unassigned: boolean;
    itemCount: number;
    inventoryQuantity: number;
    shopQuantity: number;
    items: OverviewItem[];
}

export interface InventoryOverview {
    totals: { inventoryQuantity: number; shopQuantity: number; articles: number; speciales: number; supplies: number; emplacements: number };
    emplacements: OverviewGroup[];
}

type Pool = 'all' | 'inventory' | 'shop';

// Inventory & Shop overview: every emplacement with the exact articles
// (reference — marque), articles spéciaux and fournitures it holds, with the
// main-inventory and shop quantities. Read-only, owner only.
@Component({
    selector: 'app-inventory-overview',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, IconFieldModule, InputIconModule, InputTextModule, TagModule],
    templateUrl: './inventory-overview.html',
    styleUrl: './inventory-overview.scss'
})
export class InventoryOverviewPage implements OnInit {
    private readonly http = inject(HttpClient);

    data: InventoryOverview | null = null;
    loading = false;
    error: string | null = null;

    search = '';
    pool: Pool = 'all';
    readonly pools: { key: Pool; label: string }[] = [
        { key: 'all', label: 'Tout' },
        { key: 'inventory', label: 'Inventaire principal' },
        { key: 'shop', label: 'Magasin' }
    ];
    hideEmpty = true;
    collapsed = new Set<string>();

    ngOnInit(): void {
        this.load();
    }

    load(): void {
        this.loading = true;
        this.error = null;
        this.http.get<InventoryOverview>(`${API_CONFIG.baseUrl}/inventory-overview`).subscribe({
            next: (d) => {
                this.data = d;
                this.loading = false;
            },
            error: (e) => {
                this.error = e?.error?.message || e?.message || 'Chargement impossible';
                this.loading = false;
            }
        });
    }

    toggle(key: string): void {
        if (this.collapsed.has(key)) this.collapsed.delete(key);
        else this.collapsed.add(key);
    }

    /** Groups after search (reference / marque / name / emplacement) and pool filter. */
    get groups(): OverviewGroup[] {
        if (!this.data) return [];
        const term = this.search.trim().toLowerCase();
        return this.data.emplacements
            .map((g) => {
                const groupMatches = !!term && g.name.toLowerCase().includes(term);
                const items = g.items.filter((it) => this.inPool(it) && (!term || groupMatches || this.itemText(it).includes(term)));
                return { ...g, items };
            })
            .filter((g) => (this.hideEmpty || this.search ? g.items.length > 0 : true));
    }

    private inPool(it: OverviewItem): boolean {
        if (this.pool === 'all') return true;
        if (it.kind === 'article') return this.pool === 'shop' ? it.shopQuantity > 0 : it.stockQuantity > 0;
        if (it.kind === 'supply') return this.pool === 'shop' ? it.status === 'SHOP' : it.status === 'INVENTORY';
        return this.pool === 'inventory'; // articles spéciaux live in the inventory
    }

    private itemText(it: OverviewItem): string {
        return it.kind === 'article' ? `${it.reference} ${it.marque}`.toLowerCase() : `${it.name} ${it.category}`.toLowerCase();
    }

    groupInventory(g: OverviewGroup): number {
        return g.items.reduce((s, it) => s + (it.kind === 'article' ? it.stockQuantity : it.kind === 'supply' && it.status === 'SHOP' ? 0 : it.quantity), 0);
    }

    groupShop(g: OverviewGroup): number {
        return g.items.reduce((s, it) => s + (it.kind === 'article' ? it.shopQuantity : it.kind === 'supply' && it.status === 'SHOP' ? it.quantity : 0), 0);
    }

    articles(g: OverviewGroup) {
        return g.items.filter((i): i is Extract<OverviewItem, { kind: 'article' }> => i.kind === 'article');
    }

    others(g: OverviewGroup) {
        return g.items.filter((i): i is Exclude<OverviewItem, { kind: 'article' }> => i.kind !== 'article');
    }

    qtySeverity(q: number): 'success' | 'warn' | 'danger' {
        if (q <= 0) return 'danger';
        if (q <= 5) return 'warn';
        return 'success';
    }
}
