import { Component } from '@angular/core';
import { TabsModule } from 'primeng/tabs';
import { ArticleSpecialesPage } from './article-speciales';
import { ShopSuppliesPage } from './shop-supplies';

// Stock Spécial & Fournitures: special articles and workshop supplies as tabs.
@Component({
    selector: 'app-stock-special-page',
    standalone: true,
    imports: [TabsModule, ArticleSpecialesPage, ShopSuppliesPage],
    template: `
        <p-tabs value="special">
            <p-tablist>
                <p-tab value="special"><i class="pi pi-key mr-2"></i>Articles spéciaux</p-tab>
                <p-tab value="supplies"><i class="pi pi-wrench mr-2"></i>Fournitures atelier</p-tab>
            </p-tablist>
            <p-tabpanels>
                <p-tabpanel value="special"><app-article-speciales /></p-tabpanel>
                <p-tabpanel value="supplies"><app-shop-supplies /></p-tabpanel>
            </p-tabpanels>
        </p-tabs>
    `
})
export class StockSpecialPage {}
