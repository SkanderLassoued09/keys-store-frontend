import { Component, inject } from '@angular/core';
import { MenuItem } from 'primeng/api';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { StyleClassModule } from 'primeng/styleclass';
import { AppConfigurator } from './app.configurator';
import { LayoutService } from '../service/layout.service';
import { AuthService } from '../service/auth.service';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { ArticleReturn } from '@/article-return/article-return';
import { UsersPage } from '@/users/users';
import { WorkTaskPage } from '@/work-task/work-task';

@Component({
    selector: 'app-topbar',
    standalone: true,
    imports: [RouterModule, CommonModule, StyleClassModule, AppConfigurator, ButtonModule, DialogModule, ArticleReturn, UsersPage, WorkTaskPage],
    template: ` <div class="layout-topbar">
        <div class="layout-topbar-logo-container">
            <button class="layout-menu-button layout-topbar-action" (click)="layoutService.onMenuToggle()">
                <i class="pi pi-bars"></i>
            </button>
            <a class="layout-topbar-logo" routerLink="/">
                <img src="logo.png" alt="Maison de la Clé" style="height: 3.5rem" />
            </a>
        </div>

        <div class="layout-topbar-actions">
            <!-- Admin tools that open as modals instead of having their own sidebar pages -->
            <div class="hidden md:flex items-center gap-2 mr-2">
                <p-button label="Retour" icon="pi pi-undo" severity="warn" size="small" (onClick)="openTool('returns')" />
                <p-button label="Utilisateurs & Accès" icon="pi pi-users" severity="secondary" size="small" (onClick)="openTool('users')" />
                <p-button label="Tableau des Tâches" icon="pi pi-check-square" severity="secondary" size="small" (onClick)="openTool('tasks')" />
            </div>
            <div class="layout-config-menu">
                <button type="button" class="layout-topbar-action" (click)="toggleDarkMode()">
                    <i [ngClass]="{ 'pi ': true, 'pi-moon': layoutService.isDarkTheme(), 'pi-sun': !layoutService.isDarkTheme() }"></i>
                </button>
                <div class="relative">
                    <button
                        class="layout-topbar-action layout-topbar-action-highlight"
                        pStyleClass="@next"
                        enterFromClass="hidden"
                        enterActiveClass="animate-scalein"
                        leaveToClass="hidden"
                        leaveActiveClass="animate-fadeout"
                        [hideOnOutsideClick]="true"
                    >
                        <i class="pi pi-palette"></i>
                    </button>
                    <app-configurator />
                </div>
            </div>

            <button class="layout-topbar-menu-button layout-topbar-action" pStyleClass="@next" enterFromClass="hidden" enterActiveClass="animate-scalein" leaveToClass="hidden" leaveActiveClass="animate-fadeout" [hideOnOutsideClick]="true">
                <i class="pi pi-ellipsis-v"></i>
            </button>

            <div class="layout-topbar-menu hidden lg:block">
                <div class="layout-topbar-menu-content">
                    <!-- Same tools in the mobile overflow menu -->
                    <button type="button" class="layout-topbar-action md:hidden" (click)="openTool('returns')">
                        <i class="pi pi-undo"></i>
                        <span>Retour</span>
                    </button>
                    <button type="button" class="layout-topbar-action md:hidden" (click)="openTool('users')">
                        <i class="pi pi-users"></i>
                        <span>Utilisateurs &amp; Accès</span>
                    </button>
                    <button type="button" class="layout-topbar-action md:hidden" (click)="openTool('tasks')">
                        <i class="pi pi-check-square"></i>
                        <span>Tableau des Tâches</span>
                    </button>
                    <button type="button" class="layout-topbar-action">
                        <i class="pi pi-user"></i>
                        <span>{{ auth.getUser()?.displayName || auth.getUser()?.username || 'Compte' }}</span>
                    </button>
                    <button type="button" class="layout-topbar-action" (click)="logout()">
                        <i class="pi pi-sign-out"></i>
                        <span>Déconnexion</span>
                    </button>
                </div>
            </div>
        </div>

        <!-- Contents are created only while their modal is open -->
        <p-dialog header="Retours d'articles" [visible]="tool === 'returns'" (visibleChange)="closeTool($event)" appendTo="body" [modal]="true" [dismissableMask]="true" [style]="{ width: '95vw', maxWidth: '1400px' }">
            @if (tool === 'returns') {
                <app-article-return />
            }
        </p-dialog>
        <p-dialog header="Utilisateurs & Accès" [visible]="tool === 'users'" (visibleChange)="closeTool($event)" appendTo="body" [modal]="true" [dismissableMask]="true" [style]="{ width: '95vw', maxWidth: '1200px' }">
            @if (tool === 'users') {
                <app-users />
            }
        </p-dialog>
        <p-dialog header="Tableau des Tâches" [visible]="tool === 'tasks'" (visibleChange)="closeTool($event)" appendTo="body" [modal]="true" [dismissableMask]="true" [style]="{ width: '95vw', maxWidth: '1400px' }">
            @if (tool === 'tasks') {
                <app-work-task />
            }
        </p-dialog>
    </div>`
})
export class AppTopbar {
    items!: MenuItem[];

    readonly auth = inject(AuthService);

    constructor(public layoutService: LayoutService) {}

    toggleDarkMode() {
        this.layoutService.layoutConfig.update((state) => ({ ...state, darkTheme: !state.darkTheme }));
    }

    tool: 'returns' | 'users' | 'tasks' | null = null;

    openTool(tool: 'returns' | 'users' | 'tasks') {
        this.tool = tool;
    }

    closeTool(visible: boolean) {
        if (!visible) this.tool = null;
    }

    logout() {
        this.auth.logout();
    }
}
