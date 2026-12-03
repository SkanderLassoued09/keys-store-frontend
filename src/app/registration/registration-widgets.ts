import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, ElementRef, EventEmitter, Input, NgZone, OnDestroy, Output, ViewChild, inject } from '@angular/core';
import { ButtonModule } from 'primeng/button';

/** Downscale a photo to max ~1200px and re-encode as JPEG 0.8 so uploads stay small. */
export function compressImage(file: File, maxSide = 1200, quality = 0.8): Promise<string> {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            const ctx = canvas.getContext('2d')!;
            ctx.fillStyle = '#fff'; // PNG transparency → white, not black, in JPEG
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            URL.revokeObjectURL(url);
            resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('Image illisible'));
        };
        img.src = url;
    });
}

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

/** Large camera / gallery button with a live thumbnail. Emits a compressed data URL. */
@Component({
    selector: 'app-image-picker',
    standalone: true,
    imports: [CommonModule, ButtonModule],
    template: `
        <input #file type="file" accept="image/*" capture="environment" hidden (change)="onFile($event)" />
        <button type="button" class="pick" [class.has]="!!value" (click)="file.click()">
            <img *ngIf="value" [src]="value" alt="" />
            <span *ngIf="!value" class="pick-empty">
                <i class="pi" [ngClass]="busy ? 'pi-spin pi-spinner' : 'pi-camera'"></i>
                {{ label }}
            </span>
        </button>
        <p-button *ngIf="value" label="Reprendre" icon="pi pi-refresh" severity="secondary" [text]="true" styleClass="w-full" (onClick)="file.click()" />
    `,
    styles: [
        `
            .pick { width: 100%; min-height: 200px; border: 2px dashed #94a3b8; border-radius: 12px; background: #f8fafc; display: flex; align-items: center; justify-content: center; overflow: hidden; cursor: pointer; padding: 0; }
            .pick.has { border-style: solid; background: #fff; }
            .pick img { max-width: 100%; max-height: 280px; object-fit: contain; display: block; }
            .pick-empty { display: flex; flex-direction: column; align-items: center; gap: 0.6rem; color: #475569; font-size: 1.05rem; font-weight: 600; }
            .pick-empty .pi { font-size: 2.4rem; color: #c81e1e; }
        `
    ]
})
export class ImagePicker {
    @Input() label = 'Prendre une photo';
    @Input() value: string | null = null;
    @Output() valueChange = new EventEmitter<string | null>();
    busy = false;

    async onFile(e: Event): Promise<void> {
        const input = e.target as HTMLInputElement;
        const f = input.files?.[0];
        input.value = '';
        if (!f) return;
        this.busy = true;
        try {
            this.value = await compressImage(f);
            this.valueChange.emit(this.value);
        } finally {
            this.busy = false;
        }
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
