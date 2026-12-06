import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, ElementRef, inject, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { Subject } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { API_CONFIG } from 'src/api.config';
import { AuthService } from '@/layout/service/auth.service';
import { ImagePicker, printProof, ProofSection, SignaturePad } from './registration-widgets';

type IdType = 'CIN' | 'AUTRE';

interface Identity {
    idType: IdType;
    cinLast4: string;
    otherDocId: string;
    fullName: string;
}

interface KeyRecord extends Partial<Identity> {
    _id: string;
    plateType: 'TUNISIE' | 'AUTRE';
    plateLeft?: string;
    plateRight?: string;
    plateOther?: string;
    signature: string;
    createdAt: string;
}

interface StampRecord extends Partial<Identity> {
    _id: string;
    documentImage: string;
    stampImage: string;
    signature: string;
    createdAt: string;
}

interface Associe {
    _id: string;
    fullName: string;
    idImage: string;
    phone: string;
    shopAddress: string;
    signature: string;
    createdAt: string;
}

interface AssocieStamp {
    _id: string;
    documentImage: string;
    stampImages: string[];
    createdAt: string;
}

const emptyIdentity = (): Identity => ({ idType: 'CIN', cinLast4: '', otherDocId: '', fullName: '' });

// ID Registration tablet ('registrar' role). Standalone interface: no link to
// the admin shell or the shop POS, only logout.
@Component({
    selector: 'app-registration-page',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, DialogModule, InputTextModule, TableModule, ToastModule, SignaturePad, ImagePicker],
    providers: [MessageService],
    templateUrl: './registration-page.html',
    styleUrl: './registration-page.scss'
})
export class RegistrationPage implements OnInit {
    private readonly http = inject(HttpClient);
    private readonly auth = inject(AuthService);
    private readonly messages = inject(MessageService);
    private readonly api = `${API_CONFIG.baseUrl}/registration`;

    @ViewChild('keySig') keySig?: SignaturePad;
    @ViewChild('stampSig') stampSig?: SignaturePad;
    @ViewChild('associeSig') associeSig?: SignaturePad;
    @ViewChild('plateRightInput') plateRightInput?: ElementRef<HTMLInputElement>;

    tab: 'enreg' | 'visu' | 'assoc' = 'enreg';
    saving = false;
    readonly userName = this.auth.getUser()?.displayName || this.auth.getUser()?.username || '';

    // ===== Tab 1 =====
    form: 'keys' | 'stamp' = 'keys';
    keyId = emptyIdentity();
    plateType: 'TUNISIE' | 'AUTRE' = 'TUNISIE';
    plateLeft = '';
    plateRight = '';
    plateOther = '';
    stampId = emptyIdentity();
    stampDoc: string | null = null;
    stampImg: string | null = null;

    // ===== Tab 2 =====
    visu: 'keys' | 'stamps' = 'keys';
    search = '';
    private readonly search$ = new Subject<string>();
    keys: KeyRecord[] = [];
    stamps: StampRecord[] = [];
    listLoading = false;
    detail: { kind: 'key'; rec: KeyRecord } | { kind: 'stamp'; rec: StampRecord } | null = null;

    // ===== Tab 3 =====
    associes: Associe[] = [];
    associeFilter = '';
    selected: Associe | null = null;
    associeStamps: AssocieStamp[] = [];
    newAssocieVisible = false;
    newAssocie = { fullName: '', phone: '', shopAddress: '', idImage: null as string | null };
    addDoc: string | null = null;
    addStamps: (string | null)[] = [null];
    viewer: { title: string; images: string[]; fields: [string, string][] } | null = null;

    ngOnInit(): void {
        this.search$.pipe(debounceTime(300)).subscribe(() => this.loadList());
    }

    logout(): void {
        this.auth.logout();
    }

    setTab(t: 'enreg' | 'visu' | 'assoc'): void {
        this.tab = t;
        if (t === 'visu') this.loadList();
        if (t === 'assoc' && !this.associes.length) this.loadAssocies();
    }

    // ---------- helpers ----------
    digits(v: string, max: number): string {
        return (v || '').replace(/\D/g, '').slice(0, max);
    }

    onPlateLeft(v: string): void {
        this.plateLeft = this.digits(v, 3);
        if (this.plateLeft.length === 3) this.plateRightInput?.nativeElement.focus();
    }

    idValid(id: Identity): boolean {
        if (!id.fullName.trim()) return false;
        return id.idType === 'CIN' ? /^\d{4}$/.test(id.cinLast4) : !!id.otherDocId.trim();
    }

    private idPayload(id: Identity) {
        return id.idType === 'CIN' ? { idType: 'CIN', cinLast4: id.cinLast4, fullName: id.fullName.trim() } : { idType: 'AUTRE', otherDocId: id.otherDocId.trim(), fullName: id.fullName.trim() };
    }

    docLabel(r: Partial<Identity>): string {
        return r.idType === 'CIN' ? `CIN ****${r.cinLast4}` : `Autre : ${r.otherDocId ?? ''}`;
    }

    plateLabel(r: KeyRecord): string {
        return r.plateType === 'TUNISIE' ? `${r.plateLeft} تونس ${r.plateRight}` : r.plateOther || '';
    }

    /** Left / right digits of a Tunisian plate (fields, or parsed from a "123 تونس 4567" string); null for "Autre". */
    plateParts(r: KeyRecord): { left: string; right: string } | null {
        if (r.plateType === 'TUNISIE' && (r.plateLeft || r.plateRight)) return { left: r.plateLeft || '', right: r.plateRight || '' };
        const m = /(\d{1,4})\s*تونس\s*(\d{1,4})/.exec(r.plateOther || '');
        return m ? { left: m[1], right: m[2] } : null;
    }

    get plateValid(): boolean {
        return this.plateType === 'TUNISIE' ? /^\d{1,3}$/.test(this.plateLeft) && /^\d{1,4}$/.test(this.plateRight) : !!this.plateOther.trim();
    }

    private ok(summary: string): void {
        this.messages.add({ severity: 'success', summary, life: 2500 });
    }

    private fail(err: any, summary = 'Erreur'): void {
        this.saving = false;
        this.messages.add({ severity: 'error', summary, detail: err?.error?.message || err?.message || 'Erreur serveur' });
    }

    // ---------- Form A: keys ----------
    saveKey(): void {
        const signature = this.keySig?.toDataUrl();
        if (!this.idValid(this.keyId) || !this.plateValid) return this.fail({ message: 'Complétez l’identité et le matricule.' }, 'Formulaire incomplet');
        if (!signature) return this.fail({ message: 'La signature du client est obligatoire.' }, 'Signature manquante');
        const plate = this.plateType === 'TUNISIE' ? { plateType: 'TUNISIE', plateLeft: this.plateLeft, plateRight: this.plateRight } : { plateType: 'AUTRE', plateOther: this.plateOther.trim() };
        this.saving = true;
        this.http.post(`${this.api}/keys`, { ...this.idPayload(this.keyId), ...plate, signature }).subscribe({
            next: () => {
                this.saving = false;
                this.keyId = emptyIdentity();
                this.plateLeft = this.plateRight = this.plateOther = '';
                this.keySig?.clear();
                this.ok('Clé enregistrée');
            },
            error: (e) => this.fail(e)
        });
    }

    // ---------- Form B: stamp ----------
    saveStamp(): void {
        const signature = this.stampSig?.toDataUrl();
        if (!this.idValid(this.stampId) || !this.stampDoc || !this.stampImg) return this.fail({ message: 'Identité, document et cachet sont obligatoires.' }, 'Formulaire incomplet');
        if (!signature) return this.fail({ message: 'La signature du client est obligatoire.' }, 'Signature manquante');
        this.saving = true;
        this.http.post(`${this.api}/stamps`, { ...this.idPayload(this.stampId), documentImage: this.stampDoc, stampImage: this.stampImg, signature }).subscribe({
            next: () => {
                this.saving = false;
                this.stampId = emptyIdentity();
                this.stampDoc = this.stampImg = null;
                this.stampSig?.clear();
                this.ok('Cachet enregistré');
            },
            error: (e) => this.fail(e)
        });
    }

    // ---------- Tab 2 ----------
    onSearch(v: string): void {
        this.search = v;
        this.search$.next(v);
    }

    setVisu(v: 'keys' | 'stamps'): void {
        this.visu = v;
        this.loadList();
    }

    loadList(): void {
        this.listLoading = true;
        const params = this.search.trim() ? { q: this.search.trim() } : undefined;
        const done = { error: (e: any) => ((this.listLoading = false), this.fail(e)) };
        if (this.visu === 'keys') {
            this.http.get<KeyRecord[]>(`${this.api}/keys`, { params }).subscribe({ next: (r) => ((this.keys = r), (this.listLoading = false)), ...done });
        } else {
            this.http.get<StampRecord[]>(`${this.api}/stamps`, { params }).subscribe({ next: (r) => ((this.stamps = r), (this.listLoading = false)), ...done });
        }
    }

    printDetail(): void {
        const d = this.detail;
        if (!d) return;
        const date = new Date(d.rec.createdAt).toLocaleString('fr-FR');
        if (d.kind === 'key') {
            printProof('Enregistrement — Clé Auto / Moto', [['Date', date], ['Client', d.rec.fullName ?? ''], ['Pièce', this.docLabel(d.rec)], ['Matricule', this.plateLabel(d.rec)]], [{ label: 'Signature', images: [d.rec.signature] }]);
        } else {
            printProof('Enregistrement — Cachet', [['Date', date], ['Client', d.rec.fullName ?? ''], ['Pièce', this.docLabel(d.rec)]], [
                { label: 'Document', images: [d.rec.documentImage] },
                { label: 'Cachet', images: [d.rec.stampImage] },
                { label: 'Signature', images: [d.rec.signature] }
            ]);
        }
    }

    // ---------- Tab 3 ----------
    get filteredAssocies(): Associe[] {
        const q = this.associeFilter.trim().toLowerCase();
        return q ? this.associes.filter((a) => a.fullName.toLowerCase().includes(q) || a.phone.includes(q)) : this.associes;
    }

    loadAssocies(): void {
        this.http.get<Associe[]>(`${this.api}/associes`).subscribe({ next: (r) => (this.associes = r), error: (e) => this.fail(e) });
    }

    openNewAssocie(): void {
        this.newAssocie = { fullName: '', phone: '', shopAddress: '', idImage: null };
        this.newAssocieVisible = true;
    }

    get newAssocieValid(): boolean {
        const a = this.newAssocie;
        return !!(a.fullName.trim() && a.phone.trim() && a.shopAddress.trim() && a.idImage);
    }

    saveAssocie(): void {
        const signature = this.associeSig?.toDataUrl();
        if (!this.newAssocieValid) return this.fail({ message: 'Tous les champs sont obligatoires.' }, 'Formulaire incomplet');
        if (!signature) return this.fail({ message: 'La signature est obligatoire.' }, 'Signature manquante');
        this.saving = true;
        const a = this.newAssocie;
        this.http.post<Associe>(`${this.api}/associes`, { fullName: a.fullName.trim(), phone: a.phone.trim(), shopAddress: a.shopAddress.trim(), idImage: a.idImage, signature }).subscribe({
            next: (created) => {
                this.saving = false;
                this.newAssocieVisible = false;
                this.associes = [...this.associes, created].sort((x, y) => x.fullName.localeCompare(y.fullName));
                this.selectAssocie(created);
                this.ok('Associé créé');
            },
            error: (e) => this.fail(e)
        });
    }

    selectAssocie(a: Associe): void {
        this.selected = a;
        this.associeStamps = [];
        this.addDoc = null;
        this.addStamps = [null];
        this.http.get<AssocieStamp[]>(`${this.api}/associes/${a._id}/stamps`).subscribe({ next: (r) => (this.associeStamps = r), error: (e) => this.fail(e) });
    }

    setAddStamp(i: number, v: string | null): void {
        this.addStamps[i] = v;
    }

    removeAddStamp(i: number): void {
        this.addStamps.splice(i, 1);
        if (!this.addStamps.length) this.addStamps.push(null);
    }

    get addValid(): boolean {
        return !!this.addDoc && this.addStamps.some((s) => !!s);
    }

    saveAssocieStamps(): void {
        if (!this.selected || !this.addValid) return;
        this.saving = true;
        const stampImages = this.addStamps.filter((s): s is string => !!s);
        this.http.post<AssocieStamp>(`${this.api}/associes/${this.selected._id}/stamps`, { documentImage: this.addDoc, stampImages }).subscribe({
            next: (rec) => {
                this.saving = false;
                this.associeStamps = [rec, ...this.associeStamps];
                this.addDoc = null;
                this.addStamps = [null];
                this.ok(`${stampImages.length} cachet(s) enregistré(s)`);
            },
            error: (e) => this.fail(e)
        });
    }

    viewAssocieStamp(s: AssocieStamp): void {
        const a = this.selected!;
        this.viewer = {
            title: `Cachets — ${a.fullName}`,
            fields: [['Date', new Date(s.createdAt).toLocaleString('fr-FR')], ['Associé', a.fullName], ['Téléphone', a.phone], ['Adresse', a.shopAddress]],
            images: [s.documentImage, ...s.stampImages]
        };
    }

    readonly trackIndex = (i: number) => i;

    printViewer(): void {
        const v = this.viewer;
        if (!v) return;
        const sections: ProofSection[] = [
            { label: 'Document client', images: [v.images[0]] },
            { label: 'Cachet(s)', images: v.images.slice(1) },
            { label: 'Signature de l’associé', images: [this.selected!.signature] }
        ];
        printProof(v.title, v.fields, sections);
    }
}
