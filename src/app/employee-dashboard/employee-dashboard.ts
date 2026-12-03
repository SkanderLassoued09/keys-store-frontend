import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { SelectModule } from 'primeng/select';
import { AnalyticsService, EmployeeStat } from '@/layout/service/analytics.service';
import * as EmployeeActions from '../store/employee-store/emloyee.actions';
import * as EmployeeSelectors from '../store/employee-store/employee.selectors';
import { Store } from '@ngrx/store';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { TagModule } from 'primeng/tag';
import * as DashboardActions from '../store/employee-dashboard-store/employee-dashboard.actions';
import * as DashboardSelectors from '../store/employee-dashboard-store/employee-dashboard.selectors';

@Component({
    selector: 'app-employee-dashboard',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, DatePickerModule, SelectModule, TagModule],
    templateUrl: './employee-dashboard.html',
    styleUrl: './employee-dashboard.scss'
})
export class EmployeeDashboard implements OnInit {
    private readonly store = inject(Store);
    private readonly analytics = inject(AnalyticsService);

    // Statistique Employé filters: employee (null = tous) + Du → Au (current month by default).
    employeeOptions: { id: string; name: string }[] = [];
    employeeId: string | null = null;
    from: Date = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    to: Date = new Date();
    stats: EmployeeStat[] = [];
    loading = false;
    error = '';

    // Monthly primes (bénéfice prime − retour share, quarterly 50/50/100 cycle).
    primes$ = this.store.select(DashboardSelectors.selectEmployeePrimes);
    primesLoading$ = this.store.select(DashboardSelectors.selectEmployeePrimesLoading);
    primesError$ = this.store.select(DashboardSelectors.selectEmployeePrimesError);
    primeMonth: Date = new Date();
    readonly monthNames = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

    ngOnInit(): void {
        this.store.dispatch(EmployeeActions.loadEmployee());
        this.store.select(EmployeeSelectors.selectEmployeeDropdown).subscribe((list) => (this.employeeOptions = list));
        this.load();
        this.loadPrimes();
    }

    load(): void {
        if (!this.from || !this.to) return;
        const from = new Date(this.from);
        from.setHours(0, 0, 0, 0);
        const to = new Date(this.to);
        to.setHours(23, 59, 59, 999);
        if (from > to) {
            this.error = 'La date de début doit précéder la date de fin.';
            this.stats = [];
            return;
        }
        this.loading = true;
        this.error = '';
        this.analytics.getEmployeeStats(from.toISOString(), to.toISOString(), this.employeeId).subscribe({
            next: (res) => {
                this.stats = res.employees;
                this.loading = false;
            },
            error: (err: HttpErrorResponse) => {
                this.loading = false;
                this.stats = [];
                this.error = err?.error?.message || 'Chargement impossible.';
            }
        });
    }

    onPrimeMonthChange(value: Date | null): void {
        if (!value) return;
        this.primeMonth = value;
        this.loadPrimes();
    }

    private loadPrimes(): void {
        this.store.dispatch(
            DashboardActions.loadEmployeePrimes({
                year: this.primeMonth.getFullYear(),
                month: this.primeMonth.getMonth() + 1
            })
        );
    }

    monthName(month: number): string {
        return this.monthNames[month - 1] ?? String(month);
    }

    initials(fullName: string): string {
        return (fullName || '?')
            .split(' ')
            .filter(Boolean)
            .slice(0, 2)
            .map((p) => p[0]?.toUpperCase())
            .join('');
    }
}
