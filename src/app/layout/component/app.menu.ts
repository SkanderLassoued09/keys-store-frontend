import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MenuItem } from 'primeng/api';
import { AppMenuitem } from './app.menuitem';

@Component({
    selector: 'app-menu',
    standalone: true,
    imports: [CommonModule, AppMenuitem, RouterModule],
    template: `
        <ul class="layout-menu">
            <ng-container *ngFor="let item of model; let i = index">
                <li app-menuitem *ngIf="!item.separator" [item]="item" [index]="i" [root]="true"></li>
                <li *ngIf="item.separator" class="menu-separator"></li>
            </ng-container>
        </ul>
    `
})
export class AppMenu implements OnInit {
    model: MenuItem[] = [];

    ngOnInit() {
        // Only admins reach this shell (shellChildGuard sends any other role to
        // the shop POS), so there is a single owner menu and no link to the shop.
        // Returns, users and the task board open as modals from the top bar.
        this.model = [
            {
                label: 'Administration',
                items: [
                    { label: 'Statistique Hanout', icon: 'pi pi-fw pi-chart-line', routerLink: ['/pages/statistique-hanout'] },
                    { label: 'Statistique Employé', icon: 'pi pi-fw pi-chart-bar', routerLink: ['/pages/statistique-employe'] },
                    { label: 'Mouvements', icon: 'pi pi-fw pi-book', routerLink: ['/pages/mouvements'] },
                    { label: 'Création de comptes', icon: 'pi pi-fw pi-id-card', routerLink: ['/pages/creation-comptes'] }
                ]
            },
            {
                label: 'Article',
                items: [
                    { label: 'List Article', icon: 'pi pi-fw pi-home', routerLink: ['/pages/article'] },
                    { label: 'Inventaire & Magasin', icon: 'pi pi-fw pi-th-large', routerLink: ['/pages/inventaire-magasin'] }
                ]
            },
            {
                label: 'Opérations',
                items: [
                    { label: 'Journal Ventes & Services', icon: 'pi pi-fw pi-list', routerLink: ['/pages/journal-ventes'] },
                    { label: 'Retours', icon: 'pi pi-fw pi-undo', routerLink: ['/pages/retours'] },
                    { label: 'Catégories & Emplacements', icon: 'pi pi-fw pi-images', routerLink: ['/pages/categories-emplacements'] }
                ]
            },
            {
                label: 'Atelier',
                items: [{ label: 'Stock Spécial & Fournitures', icon: 'pi pi-fw pi-key', routerLink: ['/pages/stock-special'] }]
            }
        ];
    }
}
