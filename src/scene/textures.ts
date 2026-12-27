// Barcha yuzalar uchun teksturalar canvasda yaratiladi (tashqi URL yo'q).
import * as THREE from 'three';

let seed = 7;
export const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat: [number, number] = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  return t;
}

export function wood(base: string, dark: string, planks = 0, repeat: [number, number] = [1, 1]) {
  return canvas(512, 512, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) {
      const y = rnd() * 512, a = 2 + rnd() * 9, ph = rnd() * 6;
      g.strokeStyle = rnd() < 0.7 ? dark : '#a8693a';
      g.globalAlpha = 0.08 + rnd() * 0.28; g.lineWidth = 0.6 + rnd() * 2.6;
      g.beginPath();
      for (let x = 0; x <= 512; x += 16) g.lineTo(x, y + Math.sin((x / 512) * Math.PI * 2 + ph) * a);
      g.stroke();
    }
    g.globalAlpha = 1;
    if (planks) for (let i = 0; i < planks; i++) {
      const y = (i * 512) / planks;
      g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, y, 512, 2.5); g.fillRect((i * 197) % 512, y, 2.5, 512 / planks);
      g.fillStyle = `rgba(0,0,0,${rnd() * 0.22})`; g.fillRect(0, y, 512, 512 / planks);
    }
  }, repeat);
}

export function damask(repeat: [number, number]) {
  return canvas(256, 256, (g) => {
    g.fillStyle = '#2a1216'; g.fillRect(0, 0, 256, 256);
    const motif = (x: number, y: number) => {
      g.save(); g.translate(x, y); g.fillStyle = 'rgba(190,130,80,.13)';
      for (let k = 0; k < 4; k++) {
        g.rotate(Math.PI / 2);
        g.beginPath(); g.ellipse(0, -30, 9, 24, 0, 0, 7); g.fill();
        g.beginPath(); g.ellipse(18, -18, 5, 14, Math.PI / 4, 0, 7); g.fill();
      }
      g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill(); g.restore();
    };
    motif(128, 128); for (const x of [0, 256]) for (const y of [0, 256]) motif(x, y);
    for (let x = 0; x < 256; x += 32) { g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(x, 0, 14, 256); }
  }, repeat);
}

export function rug() {
  return canvas(1024, 1024, (g) => {
    g.translate(512, 512);
    const ring = (r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); };
    ring(512, '#1c0a0c'); ring(495, '#8a6a32'); ring(482, '#3a0f14'); ring(420, '#a07c3a'); ring(412, '#12151f');
    ring(360, '#8a6a32'); ring(353, '#451217');
    for (let i = 0; i < 24; i++) {
      g.save(); g.rotate((i / 24) * Math.PI * 2); g.fillStyle = 'rgba(205,165,90,.55)';
      g.beginPath(); g.ellipse(0, -388, 10, 22, 0, 0, 7); g.fill();
      g.beginPath(); g.ellipse(0, -450, 16, 24, 0, 0, 7); g.stroke(); g.fill();
      g.beginPath(); g.ellipse(0, -250, 14, 80, 0, 0, 7); g.fill(); g.restore();
    }
    ring(120, '#8a6a32'); ring(108, '#1c0a0c');
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.25})`; g.fillRect(rnd() * 1000 - 500, rnd() * 1000 - 500, 3, 3); }
  });
}

export function felt() {
  return canvas(256, 256, (g) => {
    g.fillStyle = '#123224'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.2)' : 'rgba(150,200,160,.08)'; g.fillRect(rnd() * 256, rnd() * 256, 2, 2); }
  }, [3, 3]);
}

export function paper(title: string) {
  return canvas(256, 360, (g) => {
    g.fillStyle = '#d8c8a2'; g.fillRect(0, 0, 256, 360);
    g.fillStyle = '#2b2118'; g.font = 'bold 24px serif'; g.fillText(title, 20, 40);
    for (let y = 70; y < 330; y += 14) g.fillRect(20, y, 90 + rnd() * 125, 3);
    g.strokeStyle = 'rgba(150,20,20,.8)'; g.lineWidth = 4; g.translate(150, 270); g.rotate(-0.3); g.strokeRect(-60, -22, 120, 44);
    g.fillStyle = 'rgba(150,20,20,.85)'; g.font = 'bold 22px serif'; g.fillText('MAXFIY', -46, 8);
  });
}

/** Devor rasmlari — protsedurali tungi manzaralar. */
export function painting(kind: number) {
  return canvas(512, 384, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 384);
    const c = [['#0d1830', '#7a5a3a'], ['#1b0f14', '#8c3b22'], ['#0b1c1c', '#6d7a55']][kind % 3];
    sky.addColorStop(0, c[0]); sky.addColorStop(1, c[1]); g.fillStyle = sky; g.fillRect(0, 0, 512, 384);
    g.fillStyle = '#e8d9ac'; g.beginPath(); g.arc(100 + kind * 120, 90, 28, 0, 7); g.fill();
    for (let layer = 0; layer < 3; layer++) {
      g.fillStyle = `rgba(5,6,10,${0.55 + layer * 0.2})`;
      for (let x = 0; x < 512; ) {
        const w = 22 + rnd() * 48, h = 40 + rnd() * (130 - layer * 30);
        g.fillRect(x, 384 - h - (2 - layer) * 35, w, h + 120); x += w + 2;
      }
    }
    for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(255,200,100,.7)'; g.fillRect(rnd() * 512, 240 + rnd() * 140, 3, 4); }
  });
}

export function nightWindow() {
  return canvas(256, 512, (g) => {
    const s = g.createLinearGradient(0, 0, 0, 512);
    s.addColorStop(0, '#0a1430'); s.addColorStop(1, '#2b4068'); g.fillStyle = s; g.fillRect(0, 0, 256, 512);
    g.fillStyle = '#cfdcff'; g.beginPath(); g.arc(180, 100, 24, 0, 7); g.fill();
    g.fillStyle = '#050810';
    for (let x = 0; x < 256; x += 34) { const h = 90 + rnd() * 140; g.fillRect(x, 512 - h, 32, h); }
    for (let i = 0; i < 70; i++) { g.fillStyle = '#ffcf7a'; g.fillRect(rnd() * 256, 330 + rnd() * 180, 3, 5); }
    g.strokeStyle = 'rgba(190,210,255,.22)';
    for (let i = 0; i < 300; i++) { const x = rnd() * 256, y = rnd() * 512; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y + 14); g.stroke(); }
  });
}

export function glow(inner: string) {
  return canvas(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, inner); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  });
}
