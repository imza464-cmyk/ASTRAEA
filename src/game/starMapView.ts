import type { RealmId } from './spaceRules';

export interface StarMapNode {
  readonly id: string;
  readonly name: string;
  readonly kind: 'planet' | 'gate' | 'wonder';
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
  readonly colorCss: string;
  readonly visited: boolean;
  readonly subtitle: string;
}

export interface StarMapSnapshot {
  readonly realm: RealmId;
  readonly realmTitle: string;
  readonly realmAccent: string;
  readonly shipX: number;
  readonly shipY: number;
  readonly shipZ: number;
  readonly shipYaw: number;
  readonly sunX: number;
  readonly sunY: number;
  readonly sunZ: number;
  readonly nodes: readonly StarMapNode[];
  readonly lockedNodeId: string | null;
}

interface ProjectedHit {
  node: StarMapNode;
  sx: number;
  sy: number;
  hitRadius: number;
}

const GALAXY_REALMS: readonly {
  id: RealmId;
  name: string;
  arm: string;
  x: number;
  z: number;
  color: string;
}[] = [
  { id: 'helios', name: 'HELIOS EŞİĞİ', arm: 'Orion Kolu', x: -0.52, z: 0.48, color: '#f5a623' },
  { id: 'crystal', name: 'ZÜMRÜT BULUTSU', arm: 'Perseus Kolu', x: -0.22, z: -0.58, color: '#2ce6a8' },
  { id: 'forge', name: 'YILDIZ DEMİRHANESİ', arm: 'Yay Kolu', x: 0.44, z: 0.24, color: '#ff6b3d' },
  { id: 'citadel', name: 'ASTRAL HİSAR', arm: 'Galaktik Merkez', x: 0.0, z: 0.0, color: '#d96bff' },
  { id: 'andromeda', name: 'ANDROMEDA YARIĞI', arm: 'Bilinmeyen Galaksi · Solucan Deliği', x: 0.84, z: -0.68, color: '#00f5d4' },
];

export class StarMapController {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly infoEl: HTMLElement;
  private readonly onLockWaypoint: (node: StarMapNode | null) => void;

  private mode: 'system' | 'galaxy' = 'system';
  private yaw = 0.45;
  private pitch = 0.62;
  private zoom = 1.0;
  private dragging = false;
  private dragMoved = false;
  private lastX = 0;
  private lastY = 0;
  private hoveredId: string | null = null;
  private snapshot: StarMapSnapshot | null = null;
  private hits: ProjectedHit[] = [];
  private readonly galaxyStars: { x: number; z: number; size: number; color: string }[] = [];

  constructor(
    canvas: HTMLCanvasElement,
    infoEl: HTMLElement,
    onLockWaypoint: (node: StarMapNode | null) => void,
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.infoEl = infoEl;
    this.onLockWaypoint = onLockWaypoint;

    // Pre-generate 4-arm logarithmic spiral Milky Way points
    let seed = 9187;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const colors = ['#9cc8ff', '#eef5ff', '#ffe2a8', '#b8e8ff', '#d6a4ff'];
    for (let i = 0; i < 650; i++) {
      const arm = i % 4;
      const t = Math.pow(rand(), 0.72);
      const radius = 0.06 + t * 0.88;
      const angle = arm * (Math.PI * 0.5) + radius * 4.4 + (rand() - 0.5) * (0.45 + radius * 0.35);
      this.galaxyStars.push({
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius,
        size: 0.7 + rand() * 1.5,
        color: colors[Math.floor(rand() * colors.length)],
      });
    }

    this.bindEvents();
  }

  setMode(mode: 'system' | 'galaxy'): void {
    this.mode = mode;
    this.render();
  }

  getMode(): 'system' | 'galaxy' {
    return this.mode;
  }

  updateSnapshot(snapshot: StarMapSnapshot): void {
    this.snapshot = snapshot;
    this.render();
  }

  private bindEvents(): void {
    this.canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.dragMoved = false;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.canvas.setPointerCapture?.(e.pointerId);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const mx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * this.canvas.width;
      const my = ((e.clientY - rect.top) / Math.max(1, rect.height)) * this.canvas.height;

      if (this.dragging) {
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        if (Math.hypot(dx, dy) > 3) this.dragMoved = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.yaw += dx * 0.008;
        this.pitch = Math.max(0.18, Math.min(1.42, this.pitch + dy * 0.008));
        this.render();
        return;
      }

      const hit = this.findHit(mx, my);
      const nextHover = hit?.node.id ?? null;
      if (nextHover !== this.hoveredId) {
        this.hoveredId = nextHover;
        this.canvas.style.cursor = nextHover ? 'pointer' : 'grab';
        this.render();
      }
    });

    const endDrag = (e: PointerEvent) => {
      if (!this.dragging) return;
      this.dragging = false;
      if (!this.dragMoved && this.mode === 'system') {
        const rect = this.canvas.getBoundingClientRect();
        const mx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * this.canvas.width;
        const my = ((e.clientY - rect.top) / Math.max(1, rect.height)) * this.canvas.height;
        const hit = this.findHit(mx, my);
        if (hit) {
          this.onLockWaypoint(hit.node);
        }
      }
    };
    this.canvas.addEventListener('pointerup', endDrag);
    this.canvas.addEventListener('pointercancel', endDrag);

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY > 0 ? 0.9 : 1.12;
        this.zoom = Math.max(0.55, Math.min(2.6, this.zoom * factor));
        this.render();
      },
      { passive: false },
    );
  }

  private findHit(mx: number, my: number): ProjectedHit | null {
    let best: ProjectedHit | null = null;
    let bestD = Infinity;
    for (const h of this.hits) {
      const d = Math.hypot(mx - h.sx, my - h.sy);
      if (d <= h.hitRadius && d < bestD) {
        best = h;
        bestD = d;
      }
    }
    return best;
  }

  private project3D(
    x: number,
    y: number,
    z: number,
    scale: number,
    cx: number,
    cy: number,
  ): { sx: number; sy: number; depth: number } {
    const cosY = Math.cos(this.yaw);
    const sinY = Math.sin(this.yaw);
    const rx = x * cosY - z * sinY;
    const rz = x * sinY + z * cosY;

    const cosP = Math.cos(this.pitch);
    const sinP = Math.sin(this.pitch);
    const ry = y * cosP - rz * sinP;
    const rz2 = y * sinP + rz * cosP;

    const persp = 900 / Math.max(240, 900 + rz2 * scale * 0.35);
    return {
      sx: cx + rx * scale * persp,
      sy: cy - ry * scale * persp,
      depth: rz2,
    };
  }

  render(): void {
    const snap = this.snapshot;
    if (!snap) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w * 0.5;
    const cy = h * 0.52;

    ctx.clearRect(0, 0, w, h);
    const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, Math.max(w, h) * 0.65);
    bg.addColorStop(0, '#0d1c3a');
    bg.addColorStop(1, '#040814');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    if (this.mode === 'galaxy') {
      this.renderGalaxyMode(snap, cx, cy, Math.min(w, h) * 0.42);
      return;
    }

    this.hits = [];
    const scale = (Math.min(w, h) * 0.42) / 2600 * this.zoom;

    // Ecliptic grid rings around origin
    ctx.strokeStyle = 'rgba(72, 185, 255, 0.14)';
    ctx.lineWidth = 1;
    for (const r of [700, 1400, 2100, 2800]) {
      ctx.beginPath();
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        const p = this.project3D(Math.cos(a) * r, 0, Math.sin(a) * r, scale, cx, cy);
        if (i === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      }
      ctx.stroke();
    }

    // Orbit rings for planets
    for (const node of snap.nodes) {
      if (node.kind !== 'planet') continue;
      const orbitR = Math.hypot(node.x, node.z);
      ctx.strokeStyle = node.visited ? 'rgba(44, 230, 168, 0.34)' : 'rgba(120, 200, 255, 0.24)';
      ctx.lineWidth = node.id === snap.lockedNodeId ? 1.8 : 1;
      ctx.beginPath();
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        const p = this.project3D(Math.cos(a) * orbitR, node.y * 0.25, Math.sin(a) * orbitR, scale, cx, cy);
        if (i === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      }
      ctx.stroke();
    }

    // Realm Star at sun position (clamped to system rim if distant)
    const sunDist = Math.hypot(snap.sunX, snap.sunZ);
    const clampedSunScale = sunDist > 2600 ? 2500 / sunDist : 1;
    const sunP = this.project3D(
      snap.sunX * clampedSunScale,
      snap.sunY * clampedSunScale,
      snap.sunZ * clampedSunScale,
      scale,
      cx,
      cy,
    );
    const sunGrad = ctx.createRadialGradient(sunP.sx, sunP.sy, 2, sunP.sx, sunP.sy, 26);
    sunGrad.addColorStop(0, '#fffdf0');
    sunGrad.addColorStop(0.35, snap.realmAccent);
    sunGrad.addColorStop(1, 'rgba(245, 166, 35, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunP.sx, sunP.sy, 26, 0, Math.PI * 2);
    ctx.fill();

    // Ship position & heading
    const shipP = this.project3D(snap.shipX, snap.shipY, snap.shipZ, scale, cx, cy);

    // Locked route dashed line
    const lockedNode = snap.nodes.find((n) => n.id === snap.lockedNodeId) ?? null;
    if (lockedNode) {
      const lp = this.project3D(lockedNode.x, lockedNode.y, lockedNode.z, scale, cx, cy);
      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = '#38f2d4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(shipP.sx, shipP.sy);
      ctx.lineTo(lp.sx, lp.sy);
      ctx.stroke();
      ctx.restore();
    }

    // Depth-sorted celestial nodes
    const projected = snap.nodes
      .map((node) => ({
        node,
        p: this.project3D(node.x, node.y, node.z, scale, cx, cy),
        baseP: this.project3D(node.x, 0, node.z, scale, cx, cy),
      }))
      .sort((a, b) => b.p.depth - a.p.depth);

    for (const item of projected) {
      const { node, p, baseP } = item;
      const isHovered = node.id === this.hoveredId;
      const isLocked = node.id === snap.lockedNodeId;

      // Elevation stalk to ecliptic plane
      ctx.strokeStyle = 'rgba(130, 210, 255, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(baseP.sx, baseP.sy);
      ctx.lineTo(p.sx, p.sy);
      ctx.stroke();

      const drawR =
        node.kind === 'planet'
          ? Math.max(7, Math.min(15, (node.radius / 180) * 11 * Math.sqrt(this.zoom)))
          : node.kind === 'gate'
            ? 7.5
            : 5.5;

      this.hits.push({ node, sx: p.sx, sy: p.sy, hitRadius: drawR + 10 });

      if (node.kind === 'planet') {
        ctx.fillStyle = node.colorCss;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, drawR, 0, Math.PI * 2);
        ctx.fill();
        if (node.visited) {
          ctx.strokeStyle = '#2ce6a8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, drawR + 3.5, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (node.kind === 'gate') {
        ctx.strokeStyle = node.colorCss;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, drawR, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = node.colorCss;
        ctx.beginPath();
        ctx.moveTo(p.sx, p.sy - drawR);
        ctx.lineTo(p.sx + drawR, p.sy);
        ctx.lineTo(p.sx, p.sy + drawR);
        ctx.lineTo(p.sx - drawR, p.sy);
        ctx.closePath();
        ctx.fill();
      }

      if (isHovered || isLocked) {
        ctx.strokeStyle = isLocked ? '#38f2d4' : '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, drawR + 7, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.font = isHovered || isLocked ? '700 11px "Chakra Petch", sans-serif' : '600 10px "Space Grotesk", sans-serif';
      ctx.fillStyle = isLocked ? '#7affea' : isHovered ? '#ffffff' : 'rgba(220, 236, 255, 0.84)';
      ctx.textAlign = 'center';
      ctx.fillText(node.name, p.sx, p.sy - drawR - 7);
    }

    // Draw player ship marker on top
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#38d9f5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(shipP.sx, shipP.sy, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = '700 10px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#8de8ff';
    ctx.textAlign = 'center';
    ctx.fillText('ASTRAEA-IX', shipP.sx, shipP.sy + 16);

    // Update info bar
    const focusNode = snap.nodes.find((n) => n.id === this.hoveredId) ?? lockedNode;
    if (focusNode) {
      const distMeters = Math.hypot(
        focusNode.x - snap.shipX,
        focusNode.y - snap.shipY,
        focusNode.z - snap.shipZ,
      );
      const au = (distMeters / 1200).toFixed(2);
      this.infoEl.textContent = `${focusNode.name} · ${focusNode.subtitle} · Mesafe: ${Math.round(distMeters)}m (${au} AU)${focusNode.id === snap.lockedNodeId ? ' · ROTA KİLİTLİ' : ' · Tıkla: Rota Kilitle'}`;
    } else {
      this.infoEl.textContent = `${snap.realmTitle} · Sürükle: 3B Döndür · Tekerlek: Yakınlaştır · Gezegene veya Geçide Tıkla: Rota Kilitle`;
    }
  }

  private renderGalaxyMode(snap: StarMapSnapshot, cx: number, cy: number, radius: number): void {
    const ctx = this.ctx;
    const scale = radius * this.zoom;

    // Galactic core glow
    const core = ctx.createRadialGradient(cx, cy, 4, cx, cy, scale * 0.45);
    core.addColorStop(0, 'rgba(255, 232, 185, 0.85)');
    core.addColorStop(0.4, 'rgba(182, 118, 255, 0.25)');
    core.addColorStop(1, 'rgba(10, 18, 42, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, scale * 0.45, 0, Math.PI * 2);
    ctx.fill();

    // Spiral stars
    for (const s of this.galaxyStars) {
      const p = this.project3D(s.x, 0, s.z, scale, cx, cy);
      ctx.fillStyle = s.color;
      ctx.globalAlpha = 0.72;
      ctx.fillRect(p.sx, p.sy, s.size, s.size);
    }
    ctx.globalAlpha = 1;

    // Jump lane connections
    const realmPts = GALAXY_REALMS.map((r) => ({
      ...r,
      p: this.project3D(r.x, 0, r.z, scale, cx, cy),
    }));
    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = 'rgba(110, 224, 255, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < realmPts.length - 1; i++) {
      ctx.moveTo(realmPts[i].p.sx, realmPts[i].p.sy);
      ctx.lineTo(realmPts[i + 1].p.sx, realmPts[i + 1].p.sy);
    }
    ctx.stroke();
    ctx.restore();

    for (const r of realmPts) {
      const isCurrent = r.id === snap.realm;
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.arc(r.p.sx, r.p.sy, isCurrent ? 9 : 6.5, 0, Math.PI * 2);
      ctx.fill();
      if (isCurrent) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(r.p.sx, r.p.sy, 14, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.font = isCurrent ? '700 12px "Chakra Petch", sans-serif' : '600 11px "Space Grotesk", sans-serif';
      ctx.fillStyle = isCurrent ? '#ffffff' : '#cfe2ff';
      ctx.textAlign = 'center';
      ctx.fillText(r.name, r.p.sx, r.p.sy - 16);
      ctx.font = '500 9.5px "Space Grotesk", sans-serif';
      ctx.fillStyle = 'rgba(165, 200, 240, 0.8)';
      ctx.fillText(isCurrent ? `${r.arm} · BURADASINIZ` : r.arm, r.p.sx, r.p.sy + 21);
    }

    this.infoEl.textContent = `Samanyolu Galaksi Haritası · Aktif Diyar: ${snap.realmTitle} · Sürükle: 3B Döndür · Tekerlek: Yakınlaştır`;
  }
}
