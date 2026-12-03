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
import { ArticleSpecialesPage } from '@/inventory-items/article-speciales';
import { ShopSuppliesPage } from '@/inventory-items/shop-supplies';
import { InventoryOverviewPage } from '@/inventory-overview/inventory-overview';

export default [
    { path: 'documentation', component: Documentation },
    { path: 'crud', component: Crud },
    { path: 'empty', component: Empty },
    { path: 'article', component: Article },
    { path: 'employee', redirectTo: 'employee-dashboard' },
    { path: 'partenaires', component: PartnersPage, title: 'Création de comptes' },
    { path: 'provider', redirectTo: 'partenaires' },
    { path: 'client', redirectTo: 'partenaires' },
    { path: 'order-service-list', component: OrderList, canActivate: [adminGuard] },
    // Returns, users and the task board now open as modals from the admin header.
    { path: 'article-return', redirectTo: 'order-service-list' },
    { path: 'categories-emplacements', component: CategoriesEmplacementsPage, canActivate: [adminGuard] },
    { path: 'category', redirectTo: 'categories-emplacements' },
    { path: 'sub-category', redirectTo: 'categories-emplacements' },
    { path: 'employee-dashboard', component: EmployeeDashboard, canActivate: [adminGuard], title: 'Statistique Employé' },
    { path: 'business-dashboard', component: BusinessDashboard, canActivate: [adminGuard], title: 'Statistique Hanout' },
    { path: 'users', redirectTo: 'business-dashboard' },
    { path: 'articles-speciaux', component: ArticleSpecialesPage, canActivate: [adminGuard] },
    { path: 'articles-uniques', redirectTo: 'articles-speciaux' },
    { path: 'fournitures-atelier', component: ShopSuppliesPage, canActivate: [adminGuard] },
    { path: 'emplacements', redirectTo: 'categories-emplacements' },
    { path: 'inventory-overview', component: InventoryOverviewPage, canActivate: [adminGuard], title: 'Inventaire & Magasin' },
    { path: 'employee-ledger', component: EmployeeLedgerPage },
    { path: 'work-task', redirectTo: 'business-dashboard' },
    { path: 'empty', component: Empty },
    { path: '**', redirectTo: '/notfound' }
] as Routes;
