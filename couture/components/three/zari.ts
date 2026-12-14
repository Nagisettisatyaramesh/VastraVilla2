import * as THREE from "three";

/**
 * Zari artwork, drawn once on 2D canvases and used as weave masks by the silk shader
 * (white = gold thread on top, black = silk). Motifs are the traditional vocabulary of a
 * south Indian saree: gopuram (temple) triangles, mango/paisley, butta flowers, rudraksha beads.
 */
type Ctx = CanvasRenderingContext2D;

function canvas(w: number, h: number, draw: (c: Ctx) => void, repeatX: boolean, repeatY = true) {
  const el = document.createElement("canvas"), k = innerWidth < 800 ? 0.5 : 1; // phones get a quarter of the pixels
  el.width = w * k;
  el.height = h * k;
  const c = el.getContext("2d")!;
  c.scale(k, k);
  c.fillStyle = "#000";
  c.fillRect(0, 0, w, h);
  c.fillStyle = c.strokeStyle = "#fff";
  c.lineCap = c.lineJoin = "round";
  draw(c);
  const t = new THREE.CanvasTexture(el);
  t.wrapS = repeatX ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.wrapT = repeatY ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/** A mango (paisley) with an inner echo line, a seed flower and a beaded outline. */
function mango(c: Ctx, x: number, y: number, s: number, flip = 1) {
  c.save();
  c.translate(x, y);
  c.scale(s * flip, s);
  const body = (k: number) => {
    c.beginPath();
    c.moveTo(0, 46 * k);
    c.bezierCurveTo(-40 * k, 46 * k, -44 * k, -2 * k, -16 * k, -24 * k);
    c.bezierCurveTo(0, -38 * k, 4 * k, -52 * k, 30 * k, -50 * k);
    c.bezierCurveTo(14 * k, -42 * k, 22 * k, -26 * k, 32 * k, -4 * k);
    c.bezierCurveTo(44 * k, 24 * k, 26 * k, 46 * k, 0, 46 * k);
    c.closePath();
  };
  body(1);
  c.fill();
  c.fillStyle = "#000";
  body(0.78);
  c.fill();
  c.fillStyle = "#fff";
  body(0.66);
  c.fill();
  c.fillStyle = "#000";
  flower(c, 0, 12, 15, 6);
  c.fillStyle = "#fff";
  c.beginPath();
  c.arc(0, 12, 3.6, 0, 7);
  c.fill();
  for (let i = 0; i < 11; i++) {
    const a = 0.35 + (i / 10) * 2.5;
    c.beginPath();
    c.arc(Math.cos(a) * 50, 4 + Math.sin(a) * 50, 3, 0, 7);
    c.fill();
  }
  c.restore();
}

function flower(c: Ctx, x: number, y: number, r: number, petals: number) {
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    c.beginPath();
    c.ellipse(x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58, r * 0.42, r * 0.22, a, 0, 7);
    c.fill();
  }
}

function beads(c: Ctx, w: number, y: number, n: number, r: number) {
  for (let i = 0; i < n; i++) {
    c.beginPath();
    c.arc(((i + 0.5) / n) * w, y, r, 0, 7);
    c.fill();
  }
}

/** Woven border, tiling along x. y runs from the selvedge (0) up to the temple points (h). */
export const borderTexture = () =>
  canvas(1024, 512, (c) => {
    c.translate(0, 512);
    c.scale(1, -1);
    c.fillRect(0, 0, 1024, 46);
    c.fillStyle = "#000";
    for (let x = 0; x < 1024; x += 32) {
      c.beginPath();
      c.moveTo(x, 23);
      c.lineTo(x + 16, 36);
      c.lineTo(x + 32, 23);
      c.lineTo(x + 16, 10);
      c.fill();
    }
    c.fillStyle = "#fff";
    c.fillRect(0, 56, 1024, 6);
    beads(c, 1024, 76, 32, 6);
    c.fillRect(0, 90, 1024, 6);
    for (let i = 0; i < 4; i++) {
      c.save();
      c.translate(128 + i * 256, 196);
      c.scale(1, -1);
      mango(c, -46, 0, 1.42, 1);
      mango(c, 62, 0, 1.42, -1);
      c.restore();
    }
    c.lineWidth = 4;
    c.beginPath();
    for (let x = 0; x <= 1024; x += 4) c.lineTo(x, 290 + Math.sin((x / 1024) * Math.PI * 16) * 9);
    c.stroke();
    c.fillRect(0, 312, 1024, 12);
    beads(c, 1024, 338, 64, 5);
    c.fillRect(0, 350, 1024, 5);
    // gopuram points, stepped the way a loom builds them
    for (let i = 0; i < 16; i++) {
      const x = i * 64;
      for (let s = 0; s < 9; s++) c.fillRect(x + s * 3.5, 360 + s * 14, 64 - s * 7, 14);
    }
  }, true, false);

/** Small scattered buttas for the body, one half-drop repeat. */
export const bodyTexture = () =>
  canvas(512, 512, (c) => {
    const butta = (x: number, y: number) => {
      flower(c, x, y, 26, 8);
      c.fillStyle = "#000";
      c.beginPath();
      c.arc(x, y, 5, 0, 7);
      c.fill();
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(x, y, 2.4, 0, 7);
      c.fill();
    };
    butta(128, 128);
    butta(384, 384);
  }, true);

/** The pallu: the heavily worked end piece. x runs from the free edge inwards. */
export const palluTexture = () =>
  canvas(1024, 1024, (c) => {
    const band = (x: number, w: number) => c.fillRect(x, 0, w, 1024);
    band(0, 54);
    band(66, 8);
    for (let y = 16; y < 1024; y += 32) {
      c.beginPath();
      c.arc(92, y, 7, 0, 7);
      c.fill();
    }
    band(110, 8);
    for (let i = 0; i < 8; i++) mango(c, 218, 64 + i * 128, 1.12, i % 2 ? -1 : 1);
    band(312, 10);
    band(328, 34);
    c.fillStyle = "#000";
    for (let y = 0; y < 1024; y += 32) {
      c.beginPath();
      c.moveTo(345, y);
      c.lineTo(356, y + 16);
      c.lineTo(345, y + 32);
      c.lineTo(334, y + 16);
      c.fill();
    }
    c.fillStyle = "#fff";
    band(368, 10);
    // diamond lattice with a flower in every cell
    c.lineWidth = 5;
    for (let gx = 0; gx < 3; gx++)
      for (let gy = 0; gy < 8; gy++) {
        const x = 442 + gx * 128, y = 64 + gy * 128;
        c.beginPath();
        c.moveTo(x - 64, y);
        c.lineTo(x, y - 64);
        c.lineTo(x + 64, y);
        c.lineTo(x, y + 64);
        c.closePath();
        c.stroke();
        flower(c, x, y, 34, 8);
      }
    band(772, 10);
    band(790, 22);
    band(820, 6);
    for (let y = 16; y < 1024; y += 32) {
      c.beginPath();
      c.arc(842, y, 5, 0, 7);
      c.fill();
    }
    for (let y = 0; y < 1024; y += 64) for (let s = 0; s < 10; s++) c.fillRect(862 + s * 14, y + s * 3.1, 14, 64 - s * 6.2);
  }, false);
