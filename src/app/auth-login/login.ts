import { Component, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { AuthService } from '@/layout/service/auth.service';

@Component({
    selector: 'app-login',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, ButtonModule, InputTextModule],
    templateUrl: './login.html',
    styleUrl: './login.scss'
})
export class LoginPage {
    private readonly auth = inject(AuthService);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);

    // Shop counter login (/shop/login): only changes the page's look; where the
    // user lands is decided by the account's role.
    readonly shop = !!this.route.snapshot.data['shop'];
    readonly registration = !!this.route.snapshot.data['registration'];
    loading = false;
    error = '';

    form = new FormGroup({
        username: new FormControl('', Validators.required),
        password: new FormControl('', Validators.required)
    });

    submit(): void {
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }
        this.loading = true;
        this.error = '';
        const { username, password } = this.form.value;

        this.auth.login(username!, password!).subscribe({
            next: (res) => {
                // Each account has exactly one interface: shop accounts go to the
                // POS, admin accounts to the admin shell (following a redirect only
                // if it stays inside the admin interface).
                const redirect = this.route.snapshot.queryParamMap.get('redirect');
                const adminRedirect = redirect && redirect.startsWith('/') && !/^\/(login|shop|order-service|interface-hanout|registration)/.test(redirect) ? redirect : '/';
                const target = res.user.role === 'admin' ? adminRedirect : res.user.role === 'registrar' ? '/registration' : '/interface-hanout';
                this.router.navigateByUrl(target);
            },
            error: (err: HttpErrorResponse) => {
                this.loading = false;
                this.error = this.messageForError(err);
            }
        });
    }

    // Distinguish the failure modes so the user gets an accurate message instead
    // of the raw "Failed to fetch". Angular's withFetch surfaces a network
    // failure (server unreachable, CORS, wrong host) as status 0.
    private messageForError(err: HttpErrorResponse): string {
        if (err.status === 0) return 'Serveur injoignable. Vérifiez votre connexion.';
        if (err.status === 401) return 'Identifiants incorrects.';
        if (err.status >= 500) return 'Erreur serveur. Réessayez plus tard.';
        // 400 / others: prefer the backend's message when it sent one.
        return err?.error?.message || 'Connexion échouée. Réessayez.';
    }
}
