import { Routes } from '@angular/router';
import { Documentation } from './documentation/documentation';
import { Crud } from './crud/crud';
import { Empty } from './empty/empty';
import { Article } from '@/article/article';
import { Employee } from '@/employee/employee';
import { Provider } from '@/provider/provider';
import { Client } from '@/client/client';
import { OrderList } from '@/order-service-list/order-service-list';
import { ArticleReturn } from '@/article-return/article-return';
import { CategoryPage } from '@/category/category';
import { EmployeeLedgerPage } from '@/employee-ledger/employee-ledger';
import { WorkTaskPage } from '@/work-task/work-task';
import { EmployeeDashboard } from '@/employee-dashboard/employee-dashboard';
import { BusinessDashboard } from '@/business-dashboard/business-dashboard';
import { UsersPage } from '@/users/users';
import { adminGuard } from '@/guards/admin.guard';
import { ArticleSpecialesPage } from '@/inventory-items/article-speciales';
import { ShopSuppliesPage } from '@/inventory-items/shop-supplies';
import { EmplacementsPage } from '@/inventory-items/emplacements-page';
import { InventoryOverviewPage } from '@/inventory-overview/inventory-overview';

export default [
    { path: 'documentation', component: Documentation },
    { path: 'crud', component: Crud },
    { path: 'empty', component: Empty },
    { path: 'article', component: Article },
    { path: 'employee', component: Employee },
    { path: 'provider', component: Provider },
    { path: 'client', component: Client },
    { path: 'order-service-list', component: OrderList, canActivate: [adminGuard] },
    { path: 'article-return', component: ArticleReturn },
    { path: 'category', component: CategoryPage },
    { path: 'sub-category', redirectTo: 'category' },
    { path: 'employee-dashboard', component: EmployeeDashboard, canActivate: [adminGuard] },
    { path: 'business-dashboard', component: BusinessDashboard, canActivate: [adminGuard], title: 'Statistique Hanout' },
    { path: 'users', component: UsersPage, canActivate: [adminGuard] },
    { path: 'articles-speciaux', component: ArticleSpecialesPage, canActivate: [adminGuard] },
    { path: 'articles-uniques', redirectTo: 'articles-speciaux' },
    { path: 'fournitures-atelier', component: ShopSuppliesPage, canActivate: [adminGuard] },
    { path: 'emplacements', component: EmplacementsPage, canActivate: [adminGuard] },
    { path: 'inventory-overview', component: InventoryOverviewPage, canActivate: [adminGuard], title: 'Inventaire & Magasin' },
    { path: 'employee-ledger', component: EmployeeLedgerPage },
    { path: 'work-task', component: WorkTaskPage },
    { path: 'empty', component: Empty },
    { path: '**', redirectTo: '/notfound' }
] as Routes;
