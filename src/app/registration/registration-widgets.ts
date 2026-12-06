import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, ElementRef, EventEmitter, Input, NgZone, OnDestroy, Output, ViewChild, inject } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { compressImage } from '@/core/compress-image';

export { compressImage };

/** Finger / stylus signature pad (pointer events, HiDPI aware) with "Effacer". */
@Component({
    selector: 'app-signature-pad',
    standalone: true,
    imports: [CommonModule, ButtonModule],
    template: `
        <div class="sig-wrap">
            <canvas #canvas class="sig-canvas" [style.height.px]="height"></canvas>
            <span class="sig-hint" *ngIf="empty">Signez ici avec le doigt ou le stylet</span>
        </div>
        <p-button label="Effacer" icon="pi pi-eraser" severity="secondary" [outlined]="true" size="large" styleClass="w-full mt-2" (onClick)="clear()" />
    `,
    styles: [
        `
            .sig-wrap { position: relative; border: 2px dashed #94a3b8; border-radius: 12px; background: #fff; }
            .sig-canvas { display: block; width: 100%; touch-action: none; cursor: crosshair; border-radius: 12px; }
            .sig-hint { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: #94a3b8; pointer-events: none; font-size: 1.05rem; }
        `
    ]
})
export class SignaturePad implements AfterViewInit, OnDestroy {
    @Input() height = 260;
    @Output() changed = new EventEmitter<boolean>();
    @ViewChild('canvas', { static: true }) private canvasRef!: ElementRef<HTMLCanvasElement>;
    private readonly zone = inject(NgZone);
    private ctx!: CanvasRenderingContext2D;
    private drawing = false;
    private last: { x: number; y: number } | null = null;
    private resizeObs?: ResizeObserver;
    empty = true;

    ngAfterViewInit(): void {
        const canvas = this.canvasRef.nativeElement;
        this.ctx = canvas.getContext('2d')!;
        this.resize();
        this.resizeObs = new ResizeObserver(() => this.resize());
        this.resizeObs.observe(canvas);
        this.zone.runOutsideAngular(() => {
            canvas.addEventListener('pointerdown', this.down);
            canvas.addEventListener('pointermove', this.move);
            window.addEventListener('pointerup', this.up);
            canvas.addEventListener('pointercancel', this.up);
        });
    }

    ngOnDestroy(): void {
        this.resizeObs?.disconnect();
        window.removeEventListener('pointerup', this.up);
    }

    // Keep the bitmap matched to the displayed size (keeps strokes crisp).
    private resize(): void {
        const canvas = this.canvasRef.nativeElement;
        const ratio = window.devicePixelRatio || 1;
        const w = Math.round(canvas.clientWidth * ratio);
        const h = Math.round(canvas.clientHeight * ratio);
        if (!w || (canvas.width === w && canvas.height === h)) return;
        const prev = this.empty ? null : canvas.toDataURL();
        canvas.width = w;
        canvas.height = h;
        this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        this.ctx.lineWidth = 2.6;
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        this.ctx.strokeStyle = '#0f172a';
        if (prev) {
            const img = new Image();
            img.onload = () => this.ctx.drawImage(img, 0, 0, canvas.clientWidth, canvas.clientHeight);
            img.src = prev;
        }
    }

    private point(e: PointerEvent) {
        const r = this.canvasRef.nativeElement.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    private down = (e: PointerEvent) => {
        e.preventDefault();
        this.canvasRef.nativeElement.setPointerCapture(e.pointerId);
        this.drawing = true;
        this.last = this.point(e);
        this.ctx.beginPath();
        this.ctx.arc(this.last.x, this.last.y, 1.2, 0, Math.PI * 2);
        this.ctx.fillStyle = '#0f172a';
        this.ctx.fill();
        if (this.empty) this.zone.run(() => this.setEmpty(false));
    };

    private move = (e: PointerEvent) => {
        if (!this.drawing || !this.last) return;
        e.preventDefault();
        const p = this.point(e);
        this.ctx.beginPath();
        this.ctx.moveTo(this.last.x, this.last.y);
        this.ctx.lineTo(p.x, p.y);
        this.ctx.stroke();
        this.last = p;
    };

    private up = () => {
        this.drawing = false;
        this.last = null;
    };

    private setEmpty(v: boolean): void {
        this.empty = v;
        this.changed.emit(!v);
    }

    clear(): void {
        const c = this.canvasRef.nativeElement;
        this.ctx.save();
        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
        this.ctx.clearRect(0, 0, c.width, c.height);
        this.ctx.restore();
        this.setEmpty(true);
    }

    /** PNG data URL, or null when nothing was drawn. */
    toDataUrl(): string | null {
        return this.empty ? null : this.canvasRef.nativeElement.toDataURL('image/png');
    }
}

/** Photo picker: "Galerie" (file picker) + "Prendre une photo" (camera). Emits a compressed data URL. */
@Component({
    selector: 'app-image-picker',
    standalone: true,
    imports: [CommonModule, ButtonModule],
    template: `
        <input #file type="file" accept="image/*" hidden (change)="onFile($event)" />
        <input #cam type="file" accept="image/*" capture="environment" hidden (change)="onFile($event)" />
        <div class="pick" [class.has]="!!value">
            <img *ngIf="value" [src]="value" alt="" />
            <span *ngIf="!value" class="pick-empty">
                <i class="pi" [ngClass]="busy ? 'pi-spin pi-spinner' : 'pi-image'"></i>
                {{ label }}
            </span>
        </div>
        <div class="pick-actions">
            <button type="button" class="pa cam" (click)="openCamera(cam)"><i class="pi pi-camera"></i> {{ value ? 'Reprendre' : 'Prendre une photo' }}</button>
            <button type="button" class="pa" (click)="file.click()"><i class="pi pi-images"></i> Galerie</button>
        </div>

        <div *ngIf="live" class="cam-overlay">
            <div class="cam-box">
                <video #video autoplay playsinline muted></video>
                <p *ngIf="camError" class="cam-err">{{ camError }}</p>
                <div class="cam-bar">
                    <button type="button" class="pa" (click)="closeCamera()"><i class="pi pi-times"></i> Annuler</button>
                    <button type="button" class="pa cam" [disabled]="!!camError" (click)="snap()"><i class="pi pi-camera"></i> Capturer</button>
                </div>
            </div>
        </div>
    `,
    styles: [
        `
            .pick { width: 100%; min-height: 200px; border: 2px dashed #94a3b8; border-radius: 12px; background: #f8fafc; display: flex; align-items: center; justify-content: center; overflow: hidden; }
            .pick.has { border-style: solid; background: #fff; }
            .pick img { max-width: 100%; max-height: 280px; object-fit: contain; display: block; }
            .pick-empty { display: flex; flex-direction: column; align-items: center; gap: 0.6rem; color: #475569; font-size: 1.05rem; font-weight: 600; text-align: center; padding: 0 0.5rem; }
            .pick-empty .pi { font-size: 2.4rem; color: #c81e1e; }
            .pick-actions { display: grid; grid-template-columns: 1.4fr 1fr; gap: 0.5rem; margin-top: 0.5rem; }
            .pa { min-height: 48px; border-radius: 10px; border: 1px solid #cbd5e1; background: #fff; color: #1e293b; font-weight: 700; font-size: 0.95rem; display: inline-flex; align-items: center; justify-content: center; gap: 0.45rem; cursor: pointer; }
            .pa.cam { background: #c81e1e; border-color: #c81e1e; color: #fff; }
            .pa:disabled { opacity: 0.5; }
            .cam-overlay { position: fixed; inset: 0; z-index: 3000; background: rgba(0, 0, 0, 0.85); display: flex; align-items: center; justify-content: center; padding: 1rem; }
            .cam-box { width: min(900px, 100%); display: flex; flex-direction: column; gap: 0.75rem; }
            .cam-box video { width: 100%; max-height: 75vh; background: #000; border-radius: 12px; object-fit: contain; }
            .cam-err { color: #fecaca; text-align: center; margin: 0; }
            .cam-bar { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
        `
    ]
})
export class ImagePicker implements OnDestroy {
    @Input() label = 'Ajouter une photo';
    @Input() value: string | null = null;
    @Output() valueChange = new EventEmitter<string | null>();
    @ViewChild('video') set videoRef(v: ElementRef<HTMLVideoElement> | undefined) {
        if (v && this.stream) v.nativeElement.srcObject = this.stream;
        this.video = v?.nativeElement;
    }
    busy = false;
    live = false;
    camError = '';
    private stream?: MediaStream;
    private video?: HTMLVideoElement;

    /** Touch tablets: the native camera via `capture`. Desktop: a live getUserMedia preview. */
    async openCamera(cam: HTMLInputElement): Promise<void> {
        const touch = window.matchMedia?.('(pointer: coarse)').matches;
        if (touch || !navigator.mediaDevices?.getUserMedia) return cam.click();
        this.camError = '';
        try {
            this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 } } });
            this.live = true;
            if (this.video) this.video.srcObject = this.stream;
        } catch {
            this.stopStream();
            cam.click(); // no camera / permission refused → regular file dialog
        }
    }

    snap(): void {
        const v = this.video;
        if (!v || !v.videoWidth) return;
        const canvas = document.createElement('canvas');
        canvas.width = v.videoWidth;
        canvas.height = v.videoHeight;
        canvas.getContext('2d')!.drawImage(v, 0, 0);
        canvas.toBlob(async (blob) => {
            this.closeCamera();
            if (blob) await this.useFile(new File([blob], 'photo.jpg', { type: 'image/jpeg' }));
        }, 'image/jpeg', 0.92);
    }

    closeCamera(): void {
        this.live = false;
        this.stopStream();
    }

    async onFile(e: Event): Promise<void> {
        const input = e.target as HTMLInputElement;
        const f = input.files?.[0];
        input.value = '';
        if (f) await this.useFile(f);
    }

    private async useFile(f: File): Promise<void> {
        this.busy = true;
        try {
            this.value = await compressImage(f);
            this.valueChange.emit(this.value);
        } finally {
            this.busy = false;
        }
    }

    private stopStream(): void {
        this.stream?.getTracks().forEach((t) => t.stop());
        this.stream = undefined;
    }

    ngOnDestroy(): void {
        this.stopStream();
    }
}

const esc = (v: unknown) =>
    String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

export interface ProofSection {
    label: string;
    images: string[];
}

/** Prints an A4 proof sheet (fields + images) through a hidden iframe. */
export function printProof(title: string, fields: [string, string][], sections: ProofSection[]): void {
    const logo = new URL('assets/logo%20shop.PNG', document.baseURI).href;
    const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
@page { size: A4; margin: 0; }
body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #1E293B; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.sheet { padding: 15mm 16mm; }
.top { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #C81E1E; padding-bottom: 8px; margin-bottom: 14px; }
.top img { height: 60px; }
.top h1 { margin: 0; color: #C81E1E; font-size: 20px; text-align: right; }
table { border-collapse: collapse; margin-bottom: 14px; }
td { padding: 4px 12px 4px 0; font-size: 13px; }
td:first-child { color: #64748B; }
h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 1px; color: #64748B; margin: 12px 0 6px; }
.imgs { display: flex; flex-wrap: wrap; gap: 8px; }
.imgs img { max-width: 48%; max-height: 95mm; border: 1px solid #E2E8F0; object-fit: contain; }
</style></head><body><div class="sheet">
<div class="top"><img src="${logo}" alt=""><h1>${esc(title)}</h1></div>
<table>${fields.map(([k, v]) => `<tr><td>${esc(k)}</td><td><b>${esc(v)}</b></td></tr>`).join('')}</table>
${sections.map((s) => `<h2>${esc(s.label)}</h2><div class="imgs">${s.images.map((i) => `<img src="${esc(i)}" alt="">`).join('')}</div>`).join('')}
</div></body></html>`;
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
    document.body.appendChild(frame);
    const doc = frame.contentDocument!;
    doc.open();
    doc.write(html);
    doc.close();
    const imgs = Array.from(doc.images);
    Promise.all(imgs.map((i) => (i.complete ? null : new Promise((r) => ((i.onload = r), (i.onerror = r)))))).then(() => {
        frame.contentWindow!.focus();
        frame.contentWindow!.print();
        setTimeout(() => frame.remove(), 1000);
    });
}
