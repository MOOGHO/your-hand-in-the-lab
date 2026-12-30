// The magnifying glass: what the student would see with the eye at the level of the liquid.
// It shows graduations, never the answer.

import { GLASS, capacityOf } from '/shared/bench.js';

const INK = '#16323b';

export class Lens {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    // Without this, an Arabic page writes the numbers over the graduations.
    this.g.direction = 'ltr';
  }

  // Chooses the glass that matters now.
  subject(bench) {
    const held = [...bench.hands.values()].map((h) => h.holds && bench.items.get(h.holds)).filter(Boolean);
    const target = bench.streams[0]?.to && bench.items.get(bench.streams[0].to);
    if (held.some((i) => i.kind === 'pipette')) return bench.items.get('pipette');
    if (target?.kind === 'cylinder') return target;
    if (target?.kind === 'volumetric' || held.some((i) => i.kind === 'wash')) return bench.items.get('volumetric');
    if (held.some((i) => i.kind === 'tap') || bench.added() > 0) return bench.items.get('burette');
    return held.find((i) => i.kind === 'cylinder') ?? null;
  }

  draw(bench) {
    const item = this.subject(bench);
    this.canvas.hidden = !item;
    if (!item) return null;
    const { g, canvas } = this;
    const { width: w, height: h } = canvas;
    const range = { burette: 2.6, pipette: 3.2, cylinder: 7, volumetric: 6 }[item.kind];
    const scale = h / range;
    const down = item.kind === 'burette';
    const volume = item.volume;
    const reading = down ? GLASS.burette.capacity - volume : volume;
    const yOf = (v) => h * 0.5 + (down ? 1 : -1) * (v - reading) * scale;
    g.clearRect(0, 0, w, h);
    g.save();
    g.beginPath();
    g.arc(w / 2, h / 2, w / 2 - 6, 0, 7);
    g.clip();
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    const [left, right] = [w * 0.2, w * 0.62];
    const [r, gr, b, a] = bench.colour(item.id);
    g.fillStyle = `rgba(${r},${gr},${b},${Math.min(0.95, 0.3 + a * 0.75)})`;
    const surface = h * 0.5;
    // The bottom of the curve is the true level.
    g.beginPath();
    g.moveTo(left, surface - 16);
    g.quadraticCurveTo((left + right) / 2, surface + 16, right, surface - 16);
    g.lineTo(right, h);
    g.lineTo(left, h);
    if (volume > 0) g.fill();
    g.strokeStyle = INK;
    g.lineWidth = 2;
    if (volume > 0) {
      g.beginPath();
      g.moveTo(left, surface - 16);
      g.quadraticCurveTo((left + right) / 2, surface + 16, right, surface - 16);
      g.stroke();
    }
    g.lineWidth = 5;
    g.strokeStyle = '#8fa6ae';
    g.beginPath();
    g.moveTo(left, 0);
    g.lineTo(left, h);
    g.moveTo(right, 0);
    g.lineTo(right, h);
    g.stroke();

    g.fillStyle = INK;
    g.strokeStyle = INK;
    g.textBaseline = 'middle';
    g.font = `600 ${Math.round(h * 0.085)}px system-ui, sans-serif`;
    const line = (v, length, text, colour = INK, thick = 2) => {
      const y = yOf(v);
      if (y < -20 || y > h + 20) return;
      g.strokeStyle = colour;
      g.lineWidth = thick;
      g.beginPath();
      g.moveTo(right - length, y);
      g.lineTo(right, y);
      g.stroke();
      if (text) g.fillText(text, right + 10, y);
    };
    if (item.kind === 'burette') {
      for (let i = Math.max(0, Math.floor((reading - 2) * 10)); i <= Math.min(250, (reading + 2) * 10); i++) line(i / 10, i % 10 === 0 ? 62 : i % 5 === 0 ? 44 : 28, i % 10 === 0 ? String(i / 10) : null);
    } else if (item.kind === 'cylinder') {
      for (let i = Math.max(0, Math.floor((reading - 5) * 2)); i <= Math.min(50, (reading + 5) * 2); i++) line(i / 2, i % 2 === 0 ? 50 : 26, i % 4 === 0 ? String(i / 2) : null);
    } else {
      const mark = item.kind === 'pipette' ? item.mark : bench.lab.final_mL;
      const y = yOf(mark);
      const near = Math.max(16, Math.min(h - 16, y));
      line(mark, right - left, String(Number(mark.toFixed(1))), '#d23a2a', 5);
      if (near !== y) {
        g.fillStyle = '#d23a2a';
        g.textAlign = 'center';
        g.fillText(String(Number(mark.toFixed(1))), (left + right) / 2, near === 16 ? h * 0.12 : h * 0.88);
        g.textAlign = 'start';
      }
    }
    g.restore();
    g.lineWidth = 7;
    g.strokeStyle = INK;
    g.beginPath();
    g.arc(w / 2, h / 2, w / 2 - 6, 0, 7);
    g.stroke();
    return { item, full: volume / capacityOf(item) };
  }
}
