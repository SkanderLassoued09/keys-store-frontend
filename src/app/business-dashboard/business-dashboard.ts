import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Store } from '@ngrx/store';
import { ButtonModule } from 'primeng/button';
import { ChartModule } from 'primeng/chart';
import { TagModule } from 'primeng/tag';
import { HanoutPeriod, HanoutStats } from '@/layout/service/analytics.service';
import * as BusinessActions from '../store/business-dashboard-store/business-dashboard.actions';
import * as BusinessSelectors from '../store/business-dashboard-store/business-dashboard.selectors';

// "Statistique Hanout": the owner's simple, scannable shop dashboard.
// Revenue + bénéfice for a period, stock valuation (shop vs main inventory),
// returns / low stock, one trend chart and the top 5 sold items/services.
// All numbers come ready from GET /analytics/hanout; this page only renders.
@Component({
    selector: 'app-business-dashboard',
    standalone: true,
    imports: [CommonModule, ButtonModule, ChartModule, TagModule],
    templateUrl: './business-dashboard.html',
    styleUrl: './business-dashboard.scss'
})
export class BusinessDashboard implements OnInit {
    private readonly store = inject(Store);
    private readonly destroyRef = inject(DestroyRef);

    loading$ = this.store.select(BusinessSelectors.selectBusinessLoading);
    error$ = this.store.select(BusinessSelectors.selectBusinessError);

    data: HanoutStats | null = null;
    period: HanoutPeriod = 'month';
    readonly periods: { key: HanoutPeriod; label: string }[] = [
        { key: 'today', label: "Aujourd'hui" },
        { key: 'week', label: 'Cette semaine' },
        { key: 'month', label: 'Ce mois' }
    ];

    trendChart: any = null;
    trendOptions: any;

    ngOnInit(): void {
        this.store
            .select(BusinessSelectors.selectBusinessData)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((data) => {
                this.data = data;
                if (data) this.buildTrend(data);
            });
        this.load();
    }

    setPeriod(period: HanoutPeriod): void {
        if (this.period === period) return;
        this.period = period;
        this.load();
    }

    reload(): void {
        this.load();
    }

    get periodLabel(): string {
        return this.periods.find((p) => p.key === this.period)?.label ?? '';
    }

    private load(): void {
        this.store.dispatch(BusinessActions.loadHanoutStats({ period: this.period }));
    }

    private buildTrend(data: HanoutStats): void {
        const s = getComputedStyle(document.documentElement);
        const muted = s.getPropertyValue('--text-color-secondary') || '#64748b';
        const border = s.getPropertyValue('--surface-border') || '#e2e8f0';
        const text = s.getPropertyValue('--text-color') || '#334155';
        this.trendOptions = {
            maintainAspectRatio: false,
            plugins: { legend: { labels: { color: text } } },
            scales: {
                x: { ticks: { color: muted }, grid: { color: 'transparent' } },
                y: { ticks: { color: muted }, grid: { color: border, drawTicks: false } }
            }
        };
        this.trendChart = {
            labels: data.trend.map((p) => this.formatBucket(p.bucket)),
            datasets: [
                { label: 'Revenu', data: data.trend.map((p) => p.revenue), borderColor: '#6366f1', backgroundColor: 'rgba(99,102,241,0.12)', tension: 0.35, fill: true },
                { label: 'Bénéfice', data: data.trend.map((p) => p.benefice), borderColor: '#22c55e', backgroundColor: 'transparent', tension: 0.35, fill: false }
            ]
        };
    }

    formatBucket(bucket: string): string {
        if (!bucket) return '';
        if (bucket.includes('T')) return bucket.split('T')[1]?.slice(0, 5) ?? bucket; // HH:00
        const parts = bucket.split('-');
        return parts.length === 3 ? `${parts[2]}/${parts[1]}` : bucket; // DD/MM
    }
}
