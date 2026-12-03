import { Component } from '@angular/core';
import { TabsModule } from 'primeng/tabs';
import { Client } from '../client/client';
import { Provider } from '../provider/provider';
import { Employee } from '../employee/employee';
import { UsersPage } from '../users/users';

// Création de comptes: the ONLY place where clients, fournisseurs, employés
// and login accounts (Utilisateurs & Accès) are created. One tab each; tabs are
// lazy so each list loads only when opened.
// Each tab keeps its own component (and its own dialogs, toasts, store wiring).
@Component({
    selector: 'app-partners-page',
    standalone: true,
    imports: [TabsModule, Client, Provider, Employee, UsersPage],
    template: `
        <div class="card">
            <h2 class="text-xl font-semibold mt-0 mb-4">Création de comptes</h2>
            <p-tabs value="clients">
                <p-tablist>
                    <p-tab value="clients"><i class="pi pi-users mr-2"></i>Clients</p-tab>
                    <p-tab value="providers"><i class="pi pi-truck mr-2"></i>Fournisseurs</p-tab>
                    <p-tab value="employees"><i class="pi pi-id-card mr-2"></i>Création des Employés</p-tab>
                    <p-tab value="users"><i class="pi pi-lock mr-2"></i>Utilisateurs & Accès</p-tab>
                </p-tablist>
                <p-tabpanels>
                    <p-tabpanel value="clients"><app-client /></p-tabpanel>
                    <p-tabpanel value="providers"><app-provider /></p-tabpanel>
                    <p-tabpanel value="employees"><app-employee /></p-tabpanel>
                    <p-tabpanel value="users"><app-users /></p-tabpanel>
                </p-tabpanels>
            </p-tabs>
        </div>
    `
})
export class PartnersPage {}
