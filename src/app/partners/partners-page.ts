import { Component } from '@angular/core';
import { TabsModule } from 'primeng/tabs';
import { Client } from '../client/client';
import { Provider } from '../provider/provider';

// One sidebar entry for both contact lists: Clients and Fournisseurs as tabs.
// Each tab keeps its own component (and its own dialogs, toasts, store wiring).
@Component({
    selector: 'app-partners-page',
    standalone: true,
    imports: [TabsModule, Client, Provider],
    template: `
        <div class="card">
            <h2 class="text-xl font-semibold mt-0 mb-4">Partenaires</h2>
            <p-tabs value="clients">
                <p-tablist>
                    <p-tab value="clients"><i class="pi pi-users mr-2"></i>Clients</p-tab>
                    <p-tab value="providers"><i class="pi pi-truck mr-2"></i>Fournisseurs</p-tab>
                </p-tablist>
                <p-tabpanels>
                    <p-tabpanel value="clients"><app-client /></p-tabpanel>
                    <p-tabpanel value="providers"><app-provider /></p-tabpanel>
                </p-tabpanels>
            </p-tabs>
        </div>
    `
})
export class PartnersPage {}
