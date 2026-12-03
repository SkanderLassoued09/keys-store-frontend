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
                label: 'Analytique',
                items: [{ label: 'Statistique Hanout', icon: 'pi pi-fw pi-chart-line', routerLink: ['/pages/business-dashboard'] }]
            },
            {
                label: 'Article',
                items: [
                    { label: 'List Article', icon: 'pi pi-fw pi-home', routerLink: ['/pages/article'] },
                    { label: 'Inventaire & Magasin', icon: 'pi pi-fw pi-th-large', routerLink: ['/pages/inventory-overview'] }
                ]
            },
            {
                label: 'Service',
                items: [{ label: 'Inventory Interface', icon: 'pi pi-fw pi-home', routerLink: ['/pages/order-service-list'] }]
            },
            {
                label: 'Atelier',
                items: [
                    { label: 'Articles spéciaux', icon: 'pi pi-fw pi-key', routerLink: ['/pages/articles-speciaux'] },
                    { label: 'Fournitures atelier', icon: 'pi pi-fw pi-wrench', routerLink: ['/pages/fournitures-atelier'] }
                ]
            },
            {
                label: 'Partenaires',
                items: [{ label: 'Clients & Fournisseurs', icon: 'pi pi-fw pi-id-card', routerLink: ['/pages/partenaires'] }]
            },
            {
                label: 'Employeurs',
                items: [
                    { label: 'Tableau de bord', icon: 'pi pi-fw pi-chart-bar', routerLink: ['/pages/employee-dashboard'] },
                    { label: 'List Employés', icon: 'pi pi-fw pi-home', routerLink: ['/pages/employee'] },
                    { label: 'Registre employé', icon: 'pi pi-fw pi-book', routerLink: ['/pages/employee-ledger'] }
                ]
            },
            {
                label: 'Paramètres',
                items: [{ label: 'Catégories & Emplacements', icon: 'pi pi-fw pi-images', routerLink: ['/pages/categories-emplacements'] }]
            }
        ];
    }
}
