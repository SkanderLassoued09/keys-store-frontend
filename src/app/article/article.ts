import { confirmDelete } from '@/core/confirm-delete';
import { ChangeDetectorRef, Component, DestroyRef, inject, ViewChild } from '@angular/core';
import { ButtonModule, Button } from 'primeng/button';
import { ConfirmDialog, ConfirmDialogModule } from 'primeng/confirmdialog';
import { InputNumber, InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { InventoryItemsApi } from '@/inventory-items/inventory-items.api';
import { Dialog, DialogModule } from 'primeng/dialog';
import { Rating, RatingModule } from 'primeng/rating';
import { Table, TableModule } from 'primeng/table';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { FileUpload, FileUploadModule } from 'primeng/fileupload';
import { ToolbarModule } from 'primeng/toolbar';
import { Product, ProductService } from '@/pages/service/product.service';
import { MessageService, ConfirmationService } from 'primeng/api';
import { CommonModule } from '@angular/common';
import { FormControl, FormControlName, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { combineLatest, map, Observable, tap } from 'rxjs';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { CheckboxModule } from 'primeng/checkbox';
import { ArticleService } from '@/layout/service/article.service';
import { parseReferences } from './reference-range';
import * as ArticleAction from '../store/article-store/article.actions';
import * as ArticleSelectors from '../store/article-store/article.selectors';
import { BulkTransferDialog } from './bulk-transfer-dialog';
import * as TransferActions from '../store/stock-transfer-store/stock-transfer.actions';
import * as TransferSelectors from '../store/stock-transfer-store/stock-transfer.selectors';
import * as CategoryActions from '../store/category-store/category.actions';
import * as CategorySelectors from '../store/category-store/category.selectors';
import * as SubCategoryActions from '../store/sub-category-store/sub-category.actions';
import * as SubCategorySelectors from '../store/sub-category-store/sub-category.selectors';
import { Store } from '@ngrx/store';
import { Actions, ofType } from '@ngrx/effects';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TooltipModule } from 'primeng/tooltip';
import { TagModule } from 'primeng/tag';
import { DatePipe } from '@angular/common';

type BatchRow = { reference: string; purchasePrice: number | null; sellingPrice: number | null; stockQuantity: number | null; shopQuantity: number | null };

export interface Article {
    reference?: string;
    purchasePrice?: string;
    sellingPrice?: string;
    stockQuantity?: number;
    shopQuantity?: number;
    fournisseur?: string;
    type?: string;
    imcategoryage?: string;
}

interface TransferPack {
    key: string;
    date: string;
    byDay: boolean;
    rows: any[];
    units: number;
    employee: string;
}

@Component({
    selector: 'app-article',
    imports: [
        BulkTransferDialog,
        TableModule,
        Dialog,
        SelectModule,
        ToastModule,
        ToolbarModule,
        ConfirmDialog,
        InputTextModule,
        TextareaModule,
        CommonModule,
        FormsModule,
        InputTextModule,
        FormsModule,
        InputNumber,
        IconFieldModule,
        InputIconModule,
        Button,
        ReactiveFormsModule,
        TooltipModule,
        TagModule,
        AutoCompleteModule,
        CheckboxModule
    ],
    providers: [MessageService, ConfirmationService, ProductService, DatePipe],
    templateUrl: './article.html',
    styleUrl: './article.scss'
})
export class Article {
    private readonly deleteConfirm = inject(ConfirmationService);
    // Dialog state
    articleDialog: boolean = false;
    submitted: boolean = false;
    isEditMode: boolean = false;
    currentArticleId: string | null = null;

    // Stock transfer modal state
    transferDialog: boolean = false;
    transferArticle: any = null;
    transferForm = new FormGroup({
        quantity: new FormControl<number | null>(1, [Validators.required, Validators.min(1)])
    });

    // Transfer history dialog state
    historyDialog: boolean = false;

    // Threshold below which the magasin badge fires.
    readonly LOW_SHOP_THRESHOLD = 3;

    // Field initializer is an injection context, so inject() works here. We
    // capture DestroyRef once and pass it explicitly to takeUntilDestroyed()
    // calls made later in ngOnInit (which is NOT an injection context).
    private readonly destroyRef = inject(DestroyRef);
    private readonly articleApi = inject(ArticleService);
    private readonly inventoryApi = inject(InventoryItemsApi);
    // Managed emplacements (Paramètres → Emplacements).
    locations: string[] = [];
    private readonly messages = inject(MessageService);

    // ===== Grouping by sub-category (e.g. Pile › Maxell) =====
    allArticles: any[] = [];
    applyPricesToSubCategory = false;
    // List rows sorted by sub-category so the table shows one header per group.
    groupedArticles$: Observable<any[]> | undefined;

    /** Group label of an article: its sub-category, else its category. */
    groupLabel(article: any): string {
        const subId = this.refId(article?.subCategory);
        const catId = this.refId(article?.category);
        const sub = subId ? this.allSubCategories.find((s) => s._id === subId)?.name : null;
        const cat = catId ? this.allCategories.find((c) => c._id === catId)?.name : null;
        return sub || cat || 'Sans catégorie';
    }

    /** Number of articles in the sub-category selected in the form. */
    get subCategoryCount(): number {
        const id = this.articleForm.get('subCategory')?.value;
        return id ? this.allArticles.filter((a) => this.refId(a.subCategory) === id).length : 0;
    }

    get selectedSubCategoryName(): string {
        const id = this.articleForm.get('subCategory')?.value;
        return this.allSubCategories.find((s) => s._id === id)?.name ?? '';
    }

    // ===== Batch creation from a reference range (ul1 → ul10) =====
    /** Per-reference prices in a batch; null = use the default price of the form. */
    batchRows: BatchRow[] = [];

    /** References that will be created (create mode only): start, or start → end. */
    get rangeResult() {
        if (this.isEditMode) return { references: [], error: null };
        return parseReferences(this.articleForm.get('reference')?.value);
    }

    get isBatch(): boolean {
        return this.rangeResult.references.length > 1;
    }

    /** Keep one row per generated reference, preserving prices already typed. */
    private syncBatchRows(): void {
        const refs = this.rangeResult.references;
        if (refs.length <= 1) {
            this.batchRows = [];
            return;
        }
        const old = new Map(this.batchRows.map((r) => [r.reference.toLowerCase(), r]));
        this.batchRows = refs.map((reference) => old.get(reference.toLowerCase()) ?? { reference, purchasePrice: null, sellingPrice: null, stockQuantity: null, shopQuantity: null });
    }

    /** Existing brands, for the Marque suggestions. */
    get marques(): string[] {
        const set = new Map<string, string>();
        for (const a of this.allArticles as any[]) {
            const m = String(a?.marque || a?.family || '').trim();
            if (m && !set.has(m.toLowerCase())) set.set(m.toLowerCase(), m);
        }
        return [...set.values()].sort((a, b) => a.localeCompare(b));
    }

    // In multiple-articles mode the table is the only source of prices and
    // quantities (the single-item inputs are hidden).
    rowPrice(row: BatchRow, key: 'purchasePrice' | 'sellingPrice' | 'stockQuantity' | 'shopQuantity'): number | null {
        const v = row[key];
        return v === null || v === undefined ? null : v;
    }

    /** Copy the first row's prices and quantities onto the empty cells of the others. */
    fillBatchFromFirst(): void {
        const first = this.batchRows[0];
        if (!first) return;
        this.batchRows = this.batchRows.map((r, i) =>
            i === 0
                ? r
                : {
                      ...r,
                      purchasePrice: r.purchasePrice ?? first.purchasePrice,
                      sellingPrice: r.sellingPrice ?? first.sellingPrice,
                      stockQuantity: r.stockQuantity ?? first.stockQuantity,
                      shopQuantity: r.shopQuantity ?? first.shopQuantity
                  }
        );
    }


    providers: any[] = [];

    // Dynamic classification (new). Additive — `type` below stays required so
    // existing article creation + POS grouping are unchanged.
    readonly fallbackImage =
        'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="%23e5e7eb"/><path d="M20 42l8-10 6 7 5-6 9 9H20z" fill="%239ca3af"/><circle cx="24" cy="24" r="5" fill="%239ca3af"/></svg>';

    // All categories / sub-categories, kept locally so the cascade can filter
    // and the table can resolve names without extra round-trips.
    allCategories: any[] = [];
    allSubCategories: any[] = [];

    // Category now replaces the legacy Type selector. `type` stays in the form
    // (and schema) but is no longer user-facing: it is derived from the chosen
    // category's name on save, keeping POS grouping + old articles working.
    articleForm = new FormGroup({
        type: new FormControl(''),
        category: new FormControl<string | null>(null, Validators.required),
        subCategory: new FormControl<string | null>(null),
        // `reference` is the article's identifier; on create it may hold a free
        // list (2055, 3376, 2454), one article per reference, no numbering.
        reference: new FormControl('', Validators.required),
        // Required: (reference + marque) identifies an article (2032 — Varta ≠ 2032 — Vinnic).
        marque: new FormControl('', [Validators.required, Validators.pattern(/\S/)]),
        purchasePrice: new FormControl(null, Validators.required),
        sellingPrice: new FormControl(null, Validators.required),
        stockQuantity: new FormControl(null),
        shopQuantity: new FormControl(null),
        emplacement: new FormControl(''),
        featured: new FormControl(false)
    });

    // NGRX
    article$: Observable<any[]> | undefined;
    loading$: Observable<boolean> | undefined;
    error$: Observable<string | null> | undefined;
    transfers$: Observable<any[]> | undefined;
    transferLoading$: Observable<boolean> | undefined;
    categories$: Observable<any[]> | undefined;

    constructor(
        private store: Store,
        private actions$: Actions
    ) {
        this.article$ = this.store.select(ArticleSelectors.selectAllArticles);
        this.loading$ = this.store.select(ArticleSelectors.selectArticleLoading);
        this.groupedArticles$ = combineLatest([
            this.article$,
            this.store.select(CategorySelectors.selectAllCategories),
            this.store.select(SubCategorySelectors.selectAllSubCategories)
        ]).pipe(
            map(([list]) =>
                (list ?? [])
                    .map((a) => ({ ...a, groupLabel: this.groupLabel(a) }))
                    .sort((a, b) => {
                        const none = Number(a.groupLabel === 'Sans catégorie') - Number(b.groupLabel === 'Sans catégorie');
                        return none || a.groupLabel.localeCompare(b.groupLabel) || String(a.reference ?? '').localeCompare(String(b.reference ?? ''), undefined, { numeric: true });
                    })
            )
        );
        this.error$ = this.store.select(ArticleSelectors.selectArticleError);
        this.transfers$ = this.store.select(TransferSelectors.selectAllTransfers);
        this.transferPacks$ = this.transfers$.pipe(map((rows) => this.groupTransfers(rows || [])));
        this.transferLoading$ = this.store.select(TransferSelectors.selectTransferLoading);
        this.categories$ = this.store.select(CategorySelectors.selectActiveCategories);
    }

    ngOnInit() {
        this.inventoryApi.options('LOCATION').subscribe((r) => (this.locations = r.map((o) => o.name)));
        this.store.dispatch(ArticleAction.loadArticle());
        this.store.dispatch(CategoryActions.loadCategories());
        this.store.dispatch(SubCategoryActions.loadSubCategories({}));

        // Keep a local copy of all sub-categories so the article form's
        // Category → SubCategory cascade can filter without extra requests.
        this.store
            .select(SubCategorySelectors.selectAllSubCategories)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((list) => (this.allSubCategories = list));

        this.article$!.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((list) => (this.allArticles = list ?? []));

        // Rebuild the per-reference price rows whenever the range changes.
        this.articleForm
            .get('reference')!
            .valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => this.syncBatchRows());

        this.store
            .select(CategorySelectors.selectAllCategories)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((list) => (this.allCategories = list));

        // Close the transfer modal once the create succeeds; the article
        // store is auto-refreshed by the chained effect.
        // Note: takeUntilDestroyed() needs an explicit DestroyRef here because
        // ngOnInit is not an injection context — calling without one throws
        // NG0203 at runtime, silently breaking the subscription.
        // Server refusals (duplicate reference, invalid price…) shown as a toast.
        this.actions$.pipe(ofType(ArticleAction.createArticleFailure, ArticleAction.updateArticleFailure), takeUntilDestroyed(this.destroyRef)).subscribe(({ error }) => {
            this.messages.add({ severity: 'error', summary: 'Enregistrement impossible', detail: error });
            this.store.dispatch(ArticleAction.loadArticle());
        });

        this.actions$.pipe(ofType(TransferActions.createTransferSuccess), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
            this.transferDialog = false;
            this.transferArticle = null;
            this.transferForm.reset({ quantity: 1 });
        });
    }

    // Open dialog for creating new article
    openNew() {
        this.isEditMode = false;
        this.currentArticleId = null;
        this.articleForm.reset();
        this.batchRows = [];
        this.applyPricesToSubCategory = false;
        this.submitted = false;
        this.articleDialog = true;
    }

    // Open dialog for editing existing article
    editArticle(article: any) {
        console.log(article);
        this.isEditMode = true;
        this.currentArticleId = article._id;

        // Use patchValue to populate the form
        this.articleForm.patchValue({
            type: article.type,
            category: this.refId(article.category),
            subCategory: this.refId(article.subCategory),
            reference: article.reference ?? '',
            marque: article.marque || article.family || '',
            purchasePrice: article.purchasePrice,
            sellingPrice: article.sellingPrice,
            stockQuantity: article.stockQuantity,
            shopQuantity: article.shopQuantity,
            emplacement: article.emplacement,
            featured: article.featured ?? false
        });

        this.applySubCategoryValidator();
        this.applyPricesToSubCategory = false;
        this.submitted = false;
        this.articleDialog = true;
    }

    // ===== Favoris (star column): toggled instantly, saved to the backend =====
    private favOverride = new Map<string, boolean>();

    isFavorite(item: any): boolean {
        return this.favOverride.get(item?._id) ?? !!item?.featured;
    }

    toggleFavorite(item: any): void {
        const id = item?._id;
        if (!id) return;
        const next = !this.isFavorite(item);
        this.favOverride.set(id, next);
        this.articleApi.updateArticle(id, { featured: next }).subscribe({
            next: () => this.store.dispatch(ArticleAction.loadArticle()),
            error: (err) => {
                this.favOverride.set(id, !next);
                this.messages.add({ severity: 'error', summary: 'Favori non enregistré', detail: err?.error?.message || err?.message });
            }
        });
    }

    // Save article (handles both create and update)
    saveArticle() {
        this.submitted = true;

        // Multiple-articles mode: prices/quantities come only from the table,
        // so the hidden single-item price fields don't block the form.
        const priceKeys = ['purchasePrice', 'sellingPrice'];
        const invalid = Object.entries(this.articleForm.controls).some(([k, c]) => c.invalid && !(this.isBatch && !this.isEditMode && priceKeys.includes(k)));
        if (invalid) {
            return;
        }
        const range = this.rangeResult;
        if (range.error) {
            this.messages.add({ severity: 'warn', summary: 'Références invalides', detail: range.error });
            return;
        }

        // Derive the legacy `type` from the chosen category's name so POS
        // grouping (selectUniqueTypes) and any old type-based logic keep
        // working even though the Type field is no longer shown.
        const selectedCategory = this.allCategories.find((c) => c._id === this.articleForm.get('category')?.value);
        const values = this.articleForm.value;
        const payload = {
            ...values,
            marque: String(values.marque ?? '').trim(),
            reference: (!this.isEditMode && range.references[0]) || String(values.reference ?? '').trim(),
            type: selectedCategory?.name ?? this.articleForm.get('type')?.value ?? ''
        };

        // Several references → one bulk request: shared emplacement / category /
        // sub-category / stock, each reference with its own prices.
        if (!this.isEditMode && this.isBatch) {
            const articles = this.batchRows.map((row) => ({
                ...payload,
                reference: row.reference,
                purchasePrice: this.rowPrice(row, 'purchasePrice'),
                sellingPrice: this.rowPrice(row, 'sellingPrice'),
                stockQuantity: this.rowPrice(row, 'stockQuantity') ?? 0,
                shopQuantity: this.rowPrice(row, 'shopQuantity') ?? 0
            }));
            const missing = articles.find((a) => a.purchasePrice === null || a.sellingPrice === null);
            if (missing) {
                this.messages.add({ severity: 'warn', summary: 'Prix manquant', detail: `Indiquez les prix de « ${missing.reference} ».` });
                return;
            }
            this.articleApi.createMany(articles).subscribe({
                next: () => {
                    this.store.dispatch(ArticleAction.loadArticle());
                    this.messages.add({ severity: 'success', summary: `${articles.length} articles créés`, detail: articles.map((a) => a.reference).join(', ') });
                    this.hideDialog();
                },
                error: (err) => this.messages.add({ severity: 'error', summary: 'Création impossible', detail: err?.error?.message || err?.message })
            });
            return;
        }

        const subCategoryId = this.articleForm.get('subCategory')?.value;
        if (this.isEditMode && this.currentArticleId && this.applyPricesToSubCategory && subCategoryId) {
            const label = this.selectedSubCategoryName;
            this.articleApi.setSubCategoryPrices(subCategoryId, Number(payload.purchasePrice), Number(payload.sellingPrice)).subscribe({
                next: (res) => {
                    this.store.dispatch(ArticleAction.loadArticle());
                    this.messages.add({ severity: 'success', summary: 'Prix de la sous-catégorie mis à jour', detail: `${res.modified} article(s) dans « ${label} »` });
                },
                error: (err) => this.messages.add({ severity: 'error', summary: 'Prix sous-catégorie', detail: err?.error?.message || err?.message })
            });
        }

        if (this.isEditMode && this.currentArticleId) {
            // Update existing article
            this.store.dispatch(
                ArticleAction.updateArticle({
                    article: {
                        id: this.currentArticleId,
                        ...payload
                    }
                })
            );
        } else {
            // Create new article
            this.store.dispatch(
                ArticleAction.createArticle({
                    article: payload
                })
            );
        }

        this.hideDialog();
    }

    // Keep for backward compatibility (can be removed)
    onCreateArticle() {
        this.saveArticle();
    }

    // ===== Stock transfer =====

    openTransferDialog(article: any) {
        this.transferArticle = article;

        // Stock-aware max validator: refresh per article so the previous
        // article's max doesn't leak into a new dialog.
        const max = Number(article?.stockQuantity ?? 0);
        const qtyCtrl = this.transferForm.get('quantity');
        qtyCtrl?.setValidators([Validators.required, Validators.min(1), Validators.max(max)]);
        qtyCtrl?.updateValueAndValidity({ emitEvent: false });

        this.transferForm.reset({ quantity: 1 });
        this.transferDialog = true;
    }

    closeTransferDialog() {
        this.transferDialog = false;
        this.transferArticle = null;
    }

    // Quick-shortcut buttons (+1 / +5 / +10 / Max).
    bumpTransfer(delta: number | 'max') {
        if (!this.transferArticle) return;
        const max = Number(this.transferArticle.stockQuantity ?? 0);
        const ctrl = this.transferForm.get('quantity');
        if (delta === 'max') {
            ctrl?.setValue(max);
            return;
        }
        const next = Math.min(max, Math.max(1, Number(ctrl?.value ?? 0) + delta));
        ctrl?.setValue(next);
    }

    confirmTransfer() {
        if (!this.transferArticle) return;
        Object.keys(this.transferForm.controls).forEach((k) => this.transferForm.get(k)?.markAsTouched());
        if (this.transferForm.invalid) return;

        const v = this.transferForm.value;
        this.store.dispatch(
            TransferActions.createTransfer({
                payload: {
                    articleId: this.transferArticle._id,
                    quantity: Number(v.quantity)
                }
            })
        );
    }

    // Preview helpers used by the modal.
    previewNewStock(): number | null {
        if (!this.transferArticle) return null;
        const qty = Number(this.transferForm.get('quantity')?.value ?? 0);
        return Number(this.transferArticle.stockQuantity ?? 0) - qty;
    }

    previewNewShop(): number | null {
        if (!this.transferArticle) return null;
        const qty = Number(this.transferForm.get('quantity')?.value ?? 0);
        return Number(this.transferArticle.shopQuantity ?? 0) + qty;
    }

    // ===== Bulk transfer (several articles in one confirmation) =====
    bulkTransferVisible = false;

    onBulkTransferDone(result: { ok: number; failed: string[] }) {
        this.store.dispatch(ArticleAction.loadArticle());
        this.store.dispatch(TransferActions.loadTransfers());
        if (result.ok) this.messages.add({ severity: 'success', summary: 'Transfert effectué', detail: `${result.ok} article(s) transféré(s) vers le magasin` });
        if (result.failed.length) this.messages.add({ severity: 'error', summary: 'Transfert incomplet', detail: result.failed.join(' — '), life: 8000 });
    }

    // ===== Transfer history =====

    openHistoryDialog() {
        this.store.dispatch(TransferActions.loadTransfers());
        this.historyDialog = true;
    }

    // History grouped by pack: lines of one bulk transfer share a batchId.
    // Older transfers (no batchId) are grouped by the day they were made.
    transferPacks$: Observable<TransferPack[]> | undefined;
    openPacks = new Set<string>();

    // e.g. "Mercredi 3 décembre 2026 à 14:32" (day only for older, day-grouped transfers).
    packDate(p: TransferPack): string {
        const d = new Date(p.date);
        const day = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
        const label = day.charAt(0).toUpperCase() + day.slice(1);
        return p.byDay ? label : `${label} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
    }

    // "Aujourd'hui", "Hier", "Il y a 5 jours", "Il y a 3 semaines", "Il y a 2 mois"...
    packAgo(p: TransferPack): string {
        const d = new Date(p.date);
        const today = new Date();
        const days = Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86400000);
        if (days <= 0) return "Aujourd'hui";
        if (days === 1) return 'Hier';
        if (days < 7) return `Il y a ${days} jours`;
        if (days < 30) return `Il y a ${Math.floor(days / 7)} semaine(s)`;
        if (days < 365) return `Il y a ${Math.floor(days / 30)} mois`;
        return `Il y a ${Math.floor(days / 365)} an(s)`;
    }

    togglePack(key: string) {
        if (this.openPacks.has(key)) this.openPacks.delete(key);
        else this.openPacks.add(key);
    }

    private groupTransfers(rows: any[]): TransferPack[] {
        const packs = new Map<string, TransferPack>();
        for (const row of rows) {
            const day = new Date(row.createdAt);
            const key = row.batchId ? `b:${row.batchId}` : `d:${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;
            let pack = packs.get(key);
            if (!pack) {
                pack = { key, date: row.createdAt, byDay: !row.batchId, rows: [], units: 0, employee: this.formatEmployee(row.employee) };
                packs.set(key, pack);
            }
            pack.rows.push(row);
            pack.units += Number(row.quantity) || 0;
        }
        // Rows arrive newest first, so packs keep that order.
        return [...packs.values()];
    }

    closeHistoryDialog() {
        this.historyDialog = false;
    }

    formatEmployee(emp: any): string {
        if (!emp) return '—';
        if (typeof emp === 'string') return '—';
        return `${emp.firstName ?? ''} ${emp.lastName ?? ''}`.trim() || '—';
    }

    formatArticleName(article: any): string {
        if (!article) return '—';
        if (typeof article === 'string') return '—';
        return article.reference ?? '—';
    }

    isShopLow(qty: number | null | undefined): boolean {
        return Number(qty ?? 0) <= this.LOW_SHOP_THRESHOLD;
    }

    // Delete article
    deleteArticle(article: any) {
        confirmDelete(this.deleteConfirm, () => this.store.dispatch(ArticleAction.deleteArticle({ id: article._id })), 'cet article');
    }

    // Hide dialog
    hideDialog() {
        this.articleDialog = false;
        this.submitted = false;
        this.isEditMode = false;
        this.currentArticleId = null;
        this.articleForm.reset();
        this.batchRows = [];
    }

    // ===== Dynamic category → sub-category cascade =====

    // Ref fields can be a populated object OR a raw id string.
    private refId(value: any): string | null {
        if (!value) return null;
        if (typeof value === 'string') return value;
        return typeof value._id === 'string' ? value._id : null;
    }

    // Image grid selection. Changing the category clears the sub-category.
    selectCategory(categoryId: string | null | undefined): void {
        if (!categoryId || this.articleForm.get('category')?.value === categoryId) return;
        this.articleForm.patchValue({ category: categoryId, subCategory: null });
        this.applySubCategoryValidator();
    }

    // Sub-categories belonging to the currently selected category.
    get filteredSubCategories(): any[] {
        const categoryId = this.articleForm.get('category')?.value;
        if (!categoryId) return [];
        return this.allSubCategories.filter((s) => s.active !== false && this.refId(s.category) === categoryId);
    }

    // Require a sub-category only when the chosen category actually has some,
    // so a category without sub-categories never blocks article creation.
    private applySubCategoryValidator(): void {
        const subCtrl = this.articleForm.get('subCategory');
        subCtrl?.setValidators(this.filteredSubCategories.length ? [Validators.required] : []);
        subCtrl?.updateValueAndValidity({ emitEvent: false });
    }

    // Table display: new articles show "Category › SubCategory"; legacy
    // articles without a category fall back to the old `type` string.
    displayClassification(article: any): string {
        if (!article?.category) return article?.type || '-';
        const catId = this.refId(article.category);
        const subId = this.refId(article.subCategory);
        const catName = this.allCategories.find((c) => c._id === catId)?.name ?? article?.type ?? '-';
        const subName = this.allSubCategories.find((s) => s._id === subId)?.name;
        return subName ? `${catName} › ${subName}` : catName;
    }

    onImgError(event: Event): void {
        (event.target as HTMLImageElement).src = this.fallbackImage;
    }

    // Get dialog title dynamically
    getDialogTitle(): string {
        return this.isEditMode ? 'Modifier un article' : 'Créer un article';
    }

    // Get save button label dynamically
    getSaveButtonLabel(): string {
        if (this.isEditMode) return 'Enregistrer';
        const n = this.rangeResult.references.length;
        return n > 1 ? `Créer ${n} articles` : "Créer l'article";
    }

    // Calculate profit margin
    calculateMargin(): number | null {
        const purchase = this.articleForm.get('purchasePrice')?.value;
        const selling = this.articleForm.get('sellingPrice')?.value;

        if (!purchase || !selling || purchase === 0) return null;

        return Number((((selling - purchase) / purchase) * 100).toFixed(0));
    }

    // Get margin CSS class
    getMarginClass(): string {
        const margin = this.calculateMargin();
        if (margin === null) return '';
        if (margin < 10) return 'profit-low';
        if (margin < 30) return 'profit-medium';
        return 'profit-high';
    }
}
