import { confirmDelete } from '@/core/confirm-delete';
import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Actions, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { BehaviorSubject, combineLatest, Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { ToolbarModule } from 'primeng/toolbar';
import * as ArticleActions from '../store/article-store/article.actions';
import * as ArticleSelectors from '../store/article-store/article.selectors';
import * as EmployeeActions from '../store/employee-store/emloyee.actions';
import * as EmployeeSelectors from '../store/employee-store/employee.selectors';
import * as LedgerActions from '../store/employee-ledger-store/employee-ledger.actions';
import * as LedgerSelectors from '../store/employee-ledger-store/employee-ledger.selectors';

@Component({
    selector: 'app-employee-ledger',
    standalone: true,
    imports: [CommonModule, FormsModule, ReactiveFormsModule, ButtonModule, DialogModule, InputNumberModule, InputTextModule, SelectModule, TableModule, TagModule, TextareaModule, ToastModule, ToolbarModule, DatePickerModule, ConfirmDialogModule],
    providers: [ConfirmationService],
    templateUrl: './employee-ledger.html',
    styleUrl: './employee-ledger.scss'
})
export class EmployeeLedgerPage implements OnInit {
    private readonly store = inject(Store);
    private readonly actions$ = inject(Actions);
    private readonly confirmationService = inject(ConfirmationService);
    private readonly destroyRef = inject(DestroyRef);

    purchaseVisible = false;
    advanceVisible = false;

    readonly typeOptions = [
        { label: 'Achat matériel', value: 'MATERIAL_PURCHASE' },
        { label: 'Emprunt de matériel', value: 'MATERIAL_BORROW' },
        { label: 'Usage personnel', value: 'PERSONAL_USE' },
        { label: 'Avance sur salaire', value: 'SALARY_ADVANCE' }
    ];

    entries$ = this.store.select(LedgerSelectors.selectAllLedger);
    loading$ = this.store.select(LedgerSelectors.selectLedgerLoading);
    saving$ = this.store.select(LedgerSelectors.selectLedgerSaving);
    employees$ = this.store.select(EmployeeSelectors.selectEmployeeDropdown);
    articles$ = this.store.select(ArticleSelectors.selectAllArticles);

    // ===== Filters (date range + employee) — client-side over the loaded list.
    filterEmployeeId: string | null = null;
    filterRange: Date[] | null = null;
    private readonly employeeFilter$ = new BehaviorSubject<string | null>(null);
    private readonly rangeFilter$ = new BehaviorSubject<{ from: number; to: number } | null>(null);

    // The table binds to the filtered stream; the summary rolls up what each
    // employee has taken within the selected period.
    filteredEntries$!: Observable<any[]>;
    summary$!: Observable<{ count: number; totalTaken: number; totalAdvances: number; totalMaterialsValue: number; totalItems: number }>;

    purchaseForm = new FormGroup({
        employee: new FormControl<string | null>(null, Validators.required),
        notes: new FormControl('')
    });
    advanceForm = new FormGroup({
        employee: new FormControl<string | null>(null, Validators.required),
        amount: new FormControl<number | null>(null, [Validators.required, Validators.min(0.001)]),
        notes: new FormControl('')
    });

    // Achat matériel line picker + lines
    articleOptions$ = this.articles$.pipe(
        map((list) =>
            (list || []).map((a: any) => ({
                id: a._id,
                label: [String(a.marque || a.family || '').trim(), a.reference].filter(Boolean).join('  '),
                price: Number(a.sellingPrice ?? 0),
                stock: Number(a.shopQuantity ?? 0)
            }))
        )
    );
    private articleIndex = new Map<string, { id: string; label: string; price: number; stock: number }>();
    pickArticleId: string | null = null;
    pickQty = 1;
    pickPrice: number | null = null;
    lines: { article: string; label: string; stock: number; quantity: number; employeePrice: number }[] = [];

    ngOnInit(): void {
        this.store.dispatch(LedgerActions.loadLedger());
        this.store.dispatch(EmployeeActions.loadEmployee());
        this.store.dispatch(ArticleActions.loadArticle());

        // Apply the employee + date-range filters to the loaded ledger.
        this.filteredEntries$ = combineLatest([this.entries$, this.employeeFilter$, this.rangeFilter$]).pipe(
            map(([entries, empId, range]) =>
                (entries || []).filter((e: any) => {
                    if (empId && this.refId(e.employee) !== empId) return false;
                    if (range) {
                        const t = e.date ? new Date(e.date).getTime() : e.createdAt ? new Date(e.createdAt).getTime() : NaN;
                        if (Number.isNaN(t) || t < range.from || t > range.to) return false;
                    }
                    return true;
                })
            )
        );

        // Roll-up of the filtered set — "what was taken" in the period.
        this.summary$ = this.filteredEntries$.pipe(
            map((list) => {
                const round = (v: number) => Math.round(v * 1000) / 1000;
                const materials = list.filter((e: any) => e.type !== 'SALARY_ADVANCE');
                const advances = list.filter((e: any) => e.type === 'SALARY_ADVANCE');
                return {
                    count: list.length,
                    totalTaken: round(list.reduce((s: number, e: any) => s + (e.amount || 0), 0)),
                    totalAdvances: round(advances.reduce((s: number, e: any) => s + (e.amount || 0), 0)),
                    totalMaterialsValue: round(materials.reduce((s: number, e: any) => s + (e.amount || 0), 0)),
                    totalItems: materials.reduce((s: number, e: any) => s + (e.quantity || 0), 0)
                };
            })
        );

        this.actions$.pipe(ofType(LedgerActions.createLedgerSuccess), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
            this.purchaseVisible = false;
            this.advanceVisible = false;
        });

        this.articleOptions$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((opts) => (this.articleIndex = new Map(opts.map((o) => [o.id, o]))));
    }

    // ===== Filter handlers =====
    private refId(value: any): string | null {
        if (!value) return null;
        if (typeof value === 'string') return value;
        return typeof value._id === 'string' ? value._id : null;
    }

    onEmployeeFilterChange(id: string | null): void {
        this.filterEmployeeId = id ?? null;
        this.employeeFilter$.next(this.filterEmployeeId);
    }

    onRangeFilterChange(range: Date[] | null): void {
        this.filterRange = range;
        if (!range || !range[0]) {
            this.rangeFilter$.next(null);
            return;
        }
        // Normalise to whole-day bounds. A single-day pick (end not yet chosen)
        // filters just that day until the second date is selected.
        const from = new Date(range[0]);
        from.setHours(0, 0, 0, 0);
        const end = new Date(range[1] ?? range[0]);
        end.setHours(23, 59, 59, 999);
        this.rangeFilter$.next({ from: from.getTime(), to: end.getTime() });
    }

    clearFilters(): void {
        this.filterEmployeeId = null;
        this.filterRange = null;
        this.employeeFilter$.next(null);
        this.rangeFilter$.next(null);
    }

    get hasActiveFilters(): boolean {
        return !!this.filterEmployeeId || !!this.filterRange;
    }

    openPurchase(): void {
        this.purchaseForm.reset({ employee: null, notes: '' });
        this.lines = [];
        this.resetPick();
        this.purchaseVisible = true;
    }

    openAdvance(): void {
        this.advanceForm.reset({ employee: null, amount: null, notes: '' });
        this.advanceVisible = true;
    }

    onPickArticle(id: string | null): void {
        // Pre-fill with the shop selling price; the employee price stays editable.
        this.pickPrice = id ? (this.articleIndex.get(id)?.price ?? 0) : null;
    }

    addLine(): void {
        const art = this.pickArticleId ? this.articleIndex.get(this.pickArticleId) : null;
        if (!art || !this.pickQty || this.pickPrice == null) return;
        const existing = this.lines.find((l) => l.article === art.id);
        if (existing) {
            existing.quantity += this.pickQty;
            existing.employeePrice = this.pickPrice;
        } else {
            this.lines.push({ article: art.id, label: art.label, stock: art.stock, quantity: this.pickQty, employeePrice: this.pickPrice });
        }
        this.resetPick();
    }

    private resetPick(): void {
        this.pickArticleId = null;
        this.pickQty = 1;
        this.pickPrice = null;
    }

    get purchaseTotal(): number {
        return Math.round(this.lines.reduce((s, l) => s + (l.quantity || 0) * (l.employeePrice || 0), 0) * 1000) / 1000;
    }

    get canSavePurchase(): boolean {
        return this.purchaseForm.valid && this.lines.length > 0 && this.lines.every((l) => l.quantity >= 1 && l.employeePrice >= 0);
    }

    savePurchase(): void {
        this.purchaseForm.markAllAsTouched();
        if (!this.canSavePurchase) return;
        const v = this.purchaseForm.value;
        this.store.dispatch(
            LedgerActions.createLedger({
                payload: {
                    employee: v.employee,
                    type: 'MATERIAL_PURCHASE',
                    items: this.lines.map((l) => ({ article: l.article, quantity: l.quantity, employeePrice: l.employeePrice })),
                    notes: v.notes || ''
                }
            })
        );
    }

    saveAdvance(): void {
        this.advanceForm.markAllAsTouched();
        if (this.advanceForm.invalid) return;
        const v = this.advanceForm.value;
        this.store.dispatch(LedgerActions.createLedger({ payload: { employee: v.employee, type: 'SALARY_ADVANCE', amount: Number(v.amount ?? 0), notes: v.notes || '' } }));
    }

    remove(entry: any): void {
        if (!entry._id) return;
        confirmDelete(this.confirmationService, () => this.store.dispatch(LedgerActions.deleteLedger({ id: entry._id })), 'ce mouvement');
    }

    typeLabel(type: string): string {
        return this.typeOptions.find((t) => t.value === type)?.label ?? type;
    }

    typeSeverity(type: string): 'info' | 'warn' | 'danger' {
        if (type === 'SALARY_ADVANCE') return 'danger';
        if (type === 'PERSONAL_USE' || type === 'MATERIAL_PURCHASE') return 'warn';
        return 'info';
    }

    displayEmployee(employee: any): string {
        if (!employee || typeof employee === 'string') return '-';
        return `${employee.firstName ?? ''} ${employee.lastName ?? ''}`.trim() || '-';
    }

    displayArticle(article: any): string {
        if (!article || typeof article === 'string') return '-';
        return article.reference ?? '-';
    }
}
