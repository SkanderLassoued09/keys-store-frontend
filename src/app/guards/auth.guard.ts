import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, Router } from '@angular/router';
import { AuthService } from '@/layout/service/auth.service';
import { RoleService } from '@/layout/service/role.service';

// Requires a logged-in user. Unauthenticated access (UI or direct URL) is sent
// to /login, preserving the intended destination for post-login redirect.
export const authGuard: CanActivateFn = (_route, state) => {
    const auth = inject(AuthService);
    const router = inject(Router);
    if (auth.isAuthenticated()) return true;
    return router.createUrlTree(['/login'], { queryParams: { redirect: state.url } });
};

export const authChildGuard: CanActivateChildFn = (route, state) => authGuard(route, state);

// Shop counter (POS): employee (shop) accounts only. Unauthenticated users land
// on the shop's own login page; an admin account is sent to its own interface.
export const shopGuard: CanActivateFn = () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    if (!auth.isAuthenticated()) return router.createUrlTree(['/shop/login']);
    const role = inject(RoleService);
    return role.isEmployee() ? true : router.createUrlTree([role.homePath()]);
};

// ID Registration tablet (/registration): 'registrar' accounts only. Other
// roles go back to their own interface; logged-out users to its own login.
export const registrarGuard: CanActivateFn = () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    if (!auth.isAuthenticated()) return router.createUrlTree(['/registration/login']);
    const role = inject(RoleService);
    return role.isRegistrar() ? true : router.createUrlTree([role.homePath()]);
};
