import { Routes } from '@angular/router';
import { Documentation } from './documentation/documentation';
import { Crud } from './crud/crud';
import { Empty } from './empty/empty';
import { Article } from '@/article/article';
import { PartnersPage } from '@/partners/partners-page';
import { OrderList } from '@/order-service-list/order-service-list';
import { CategoriesEmplacementsPage } from '@/settings-pages/categories-emplacements-page';
import { EmployeeLedgerPage } from '@/employee-ledger/employee-ledger';
import { EmployeeDashboard } from '@/employee-dashboard/employee-dashboard';
import { BusinessDashboard } from '@/business-dashboard/business-dashboard';
import { adminGuard } from '@/guards/admin.guard';
import { StockSpecialPage } from '@/inventory-items/stock-special-page';
import { ReturnsPage } from '@/article-return/returns-page';
import { InventoryOverviewPage } from '@/inventory-overview/inventory-overview';

// Administration routes: clean French slugs; old URLs redirect so bookmarks keep working.
export default [
    { path: 'documentation', component: Documentation },
    { path: 'crud', component: Crud },
    { path: 'empty', component: Empty },
    { path: 'article', component: Article, title: 'Articles' },
    { path: 'statistique-hanout', component: BusinessDashboard, canActivate: [adminGuard], title: 'Statistique Hanout' },
    { path: 'statistique-employe', component: EmployeeDashboard, canActivate: [adminGuard], title: 'Statistique Employé' },
    { path: 'mouvements', component: EmployeeLedgerPage, title: 'Mouvements' },
    { path: 'creation-comptes', component: PartnersPage, title: 'Création de comptes' },
    { path: 'inventaire-magasin', component: InventoryOverviewPage, canActivate: [adminGuard], title: 'Inventaire & Magasin' },
    { path: 'journal-ventes', component: OrderList, canActivate: [adminGuard], title: 'Journal Ventes & Services' },
    { path: 'retours', component: ReturnsPage, canActivate: [adminGuard], title: 'Retours' },
    { path: 'categories-emplacements', component: CategoriesEmplacementsPage, canActivate: [adminGuard], title: 'Catégories & Emplacements' },
    { path: 'stock-special', component: StockSpecialPage, canActivate: [adminGuard], title: 'Stock Spécial & Fournitures' },

    // Old URLs → new ones
    { path: 'business-dashboard', redirectTo: 'statistique-hanout' },
    { path: 'employee-dashboard', redirectTo: 'statistique-employe' },
    { path: 'employee', redirectTo: 'statistique-employe' },
    { path: 'employee-ledger', redirectTo: 'mouvements' },
    { path: 'partenaires', redirectTo: 'creation-comptes' },
    { path: 'clients-fournisseurs', redirectTo: 'creation-comptes' },
    { path: 'provider', redirectTo: 'creation-comptes' },
    { path: 'client', redirectTo: 'creation-comptes' },
    { path: 'users', redirectTo: 'creation-comptes' },
    { path: 'inventory-overview', redirectTo: 'inventaire-magasin' },
    { path: 'order-service-list', redirectTo: 'journal-ventes' },
    { path: 'article-return', redirectTo: 'retours' },
    { path: 'articles-speciaux', redirectTo: 'stock-special' },
    { path: 'articles-uniques', redirectTo: 'stock-special' },
    { path: 'fournitures-atelier', redirectTo: 'stock-special' },
    { path: 'category', redirectTo: 'categories-emplacements' },
    { path: 'sub-category', redirectTo: 'categories-emplacements' },
    { path: 'emplacements', redirectTo: 'categories-emplacements' },
    { path: 'work-task', redirectTo: 'statistique-hanout' },
    { path: 'dashboard', redirectTo: 'statistique-employe' },
    { path: '**', redirectTo: '/notfound' }
] as Routes;
