import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';
import { RoleService } from '@/layout/service/role.service';
import { AuthService } from '@/layout/service/auth.service';

/**
 * Strict interface separation for the owner (admin) shell.
 *
 * The AppLayout shell hosts every owner/admin page. Only admin accounts may use
 * it; any other role (the shop account) is sent to the shop POS, whatever URL it
 * typed. The shop POS has the mirror rule in `shopGuard`.
 *
 * Applied once as `canActivateChild` on the AppLayout route, so it covers all
 * current and future shell children automatically (no per-route opt-in to miss).
 */

export const shellChildGuard: CanActivateChildFn = (_child, state) => {
    const auth = inject(AuthService);
    const role = inject(RoleService);
    const router = inject(Router);

    // Must be logged in first — otherwise send to the login screen.
    if (!auth.isAuthenticated()) {
        return router.createUrlTree(['/login'], { queryParams: { redirect: state.url } });
    }

    return role.isAdmin() ? true : router.createUrlTree(['/order-service']);
};
