import { Component } from '@angular/core';
import { MessageService } from 'primeng/api';
import { TabsModule } from 'primeng/tabs';
import { ToastModule } from 'primeng/toast';
import { CategoryPage } from '../category/category';
import { OptionsManager } from '../inventory-items/options-manager';

// Category/sub-category management and storage locations (emplacements) on one page.
@Component({
    selector: 'app-categories-emplacements-page',
    standalone: true,
    imports: [TabsModule, ToastModule, CategoryPage, OptionsManager],
    providers: [MessageService],
    template: `
        <p-toast />
        <div class="card">
            <h2 class="text-xl font-semibold mt-0 mb-4">Catégories &amp; Emplacements</h2>
            <p-tabs value="categories">
                <p-tablist>
                    <p-tab value="categories"><i class="pi pi-images mr-2"></i>Catégories &amp; sous-catégories</p-tab>
                    <p-tab value="locations"><i class="pi pi-map-marker mr-2"></i>Emplacements</p-tab>
                </p-tablist>
                <p-tabpanels>
                    <p-tabpanel value="categories"><app-category /></p-tabpanel>
                    <p-tabpanel value="locations">
                        <p class="text-surface-500 mt-0 mb-4">Lieux de rangement proposés pour les articles, les articles spéciaux et les fournitures atelier. Un renommage met à jour tous les éléments concernés.</p>
                        <div class="max-w-3xl"><app-options-manager type="LOCATION" hint="Ex: Vitrine, Étagère A2, Tiroir 3" /></div>
                    </p-tabpanel>
                </p-tabpanels>
            </p-tabs>
        </div>
    `
})
export class CategoriesEmplacementsPage {}
