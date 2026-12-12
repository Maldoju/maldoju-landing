const PALETTE = ['#081a20', '#86b4e8', '#81d3cf', '#f0ce84', '#ef996e', '#c4a4e8'];
const RGB = [[8,26,32],[134,180,232],[129,211,207],[240,206,132],[239,153,110],[196,164,232]];
const between = (x, a, b) => Math.min(b, Math.max(a, x));

export class LivingScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d', { alpha: false });
    this.pointer = null;
    this.ripples = [];
    this.size = { width: 0, height: 0, ratio: 1 };
    this.resize();
  }

  resize() {
    const box = this.canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, box.width);
    const height = Math.max(1, box.height);
    if (width === this.size.width && height === this.size.height && ratio === this.size.ratio) return;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    this.size = { width, height, ratio };
  }

  shock(x, y, radius, time) {
    this.ripples.push({ x, y, radius, time });
    if (this.ripples.length > 10) this.ripples.shift();
  }

  render(world, measure, time, options = {}) {
    this.resize();
    const ctx = this.context;
    const { width, height, ratio } = this.size;
    const cw = width / world.width;
    const ch = height / world.height;
    const cell = Math.min(cw, ch);
    const seconds = options.static ? 0 : time / 1000;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#07181e';
    ctx.fillRect(0, 0, width, height);

    const atmosphere = ctx.createRadialGradient(width * .47, height * .48, 10, width * .5, height * .5, width * .7);
    const temp = Number.isFinite(measure.temperature) ? measure.temperature : 0;
    atmosphere.addColorStop(0, temp > .65 ? '#2b211c' : temp < -.65 ? '#132837' : '#102d2b');
    atmosphere.addColorStop(1, '#06131a');
    ctx.fillStyle = atmosphere;
    ctx.fillRect(0, 0, width, height);

    ctx.lineWidth = .5;
    ctx.strokeStyle = '#c9e8d70a';
    ctx.beginPath();
    for (let x = 0; x <= world.width; x += 8) { ctx.moveTo(x * cw, 0); ctx.lineTo(x * cw, height); }
    for (let y = 0; y <= world.height; y += 8) { ctx.moveTo(0, y * ch); ctx.lineTo(width, y * ch); }
    ctx.stroke();

    // The background dots show local available resources. Only the engine's
    // occupied cells produce a coloured body; decorative particles are hollow.
    const capacity = Math.max(.001, measure.reserveCapacity || 3);
    for (let y = 0; y < world.height; y++) {
      for (let x = 0; x < world.width; x++) {
        const i = y * world.width + x;
        const px = (x + .5) * cw;
        const py = (y + .5) * ch;
        if (world.blocked[i]) {
          ctx.fillStyle = '#26363a';
          ctx.fillRect(x * cw + .5, y * ch + .5, cw - 1, ch - 1);
          continue;
        }
        const type = world.cells[i];
        if (options.layer === 'resources') {
          const level = between(world.resources[i] / 2.6, 0, 1);
          ctx.globalAlpha = .95;
          ctx.fillStyle = `rgb(${Math.round(11 + level * 211)},${Math.round(29 + level * 142)},${Math.round(35 + level * 62)})`;
          ctx.fillRect(x * cw + .35, y * ch + .35, Math.max(.5, cw - .7), Math.max(.5, ch - .7));
          if (type) { ctx.globalAlpha = .45;ctx.fillStyle = '#d7e9d8';ctx.fillRect(px - .65, py - .65, 1.3, 1.3); }
          continue;
        }
        if (!type) {
          const resource = Math.min(1, world.resources[i] / 3);
          if (resource > .03 && (x + y) % 2 === 0) {
            ctx.globalAlpha = .08 + resource * .2;
            ctx.fillStyle = '#71a8a4';
            ctx.fillRect(px - .55, py - .55, 1.1, 1.1);
          }
          continue;
        }
        const energy = between(world.energy[i] / capacity, 0, 1);
        const alive = .53 + energy * .47;
        const r = RGB[type] || RGB[3];
        ctx.globalAlpha = .10 + energy * .11;
        ctx.fillStyle = PALETTE[type] || PALETTE[3];
        ctx.fillRect(px - cw * .85, py - ch * .85, cw * 1.7, ch * 1.7);

        // Local links are only drawn between neighbouring living cells.
        ctx.globalAlpha = .13 + energy * .14;
        ctx.strokeStyle = PALETTE[type] || PALETTE[3];
        ctx.lineWidth = Math.max(.7, cell * .15);
        ctx.beginPath();
        if (x + 1 < world.width && world.cells[i + 1]) { ctx.moveTo(px, py); ctx.lineTo(px + cw, py); }
        if (y + 1 < world.height && world.cells[i + world.width]) { ctx.moveTo(px, py); ctx.lineTo(px, py + ch); }
        ctx.stroke();

        const size = cell * (.44 + .24 * energy);
        ctx.globalAlpha = alive;
        ctx.fillStyle = `rgb(${r[0]},${r[1]},${r[2]})`;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(px - size / 2, py - size / 2, size, size, Math.min(1.7, size / 3));
        else ctx.rect(px - size / 2, py - size / 2, size, size);
        ctx.fill();
        if (energy > .6) {
          ctx.fillStyle = '#f5f1d8';
          ctx.globalAlpha = (energy - .6) * .8;
          ctx.fillRect(px - .65, py - .65, 1.3, 1.3);
        }
        if (world.lastBirths?.[i]) {
          ctx.globalAlpha = .28;
          ctx.strokeStyle = '#fff6db';
          ctx.lineWidth = .7;
          ctx.beginPath();
          ctx.arc(px, py, cell * .68, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;

    // Moving rings represent the incoming flow, never additional organisms.
    if (!options.static && measure.flow > 0) {
      const count = between(Math.round(measure.flow / 30), 6, 24);
      ctx.strokeStyle = '#a1d5ce';
      ctx.lineWidth = .7;
      for (let p = 0; p < count; p++) {
        const k = p / count;
        const x = ((k * 1.618 + Math.sin(k * 23) * .09 + 2) % 1) * width;
        const y = ((seconds * .045 + k * 3.17) % 1) * height;
        ctx.globalAlpha = .10 + .09 * Math.sin(Math.PI * y / height);
        ctx.beginPath(); ctx.arc(x, y, .7, 0, Math.PI * 2); ctx.stroke();
      }
    }

    this.ripples = this.ripples.filter(r => time - r.time < 1100);
    for (const ripple of this.ripples) {
      const progress = (time - ripple.time) / 1100;
      ctx.globalAlpha = Math.max(0, .8 * (1 - progress));
      ctx.strokeStyle = '#f5c2a8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc((ripple.x + .5) * cw, (ripple.y + .5) * ch, (ripple.radius + 3 * progress) * cw, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (this.pointer) {
      ctx.globalAlpha = .55;
      ctx.setLineDash([3, 5]);
      ctx.lineWidth = .8;
      ctx.strokeStyle = '#f3e4cf';
      ctx.beginPath(); ctx.arc(this.pointer.x * cw, this.pointer.y * ch, 5 * cw, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;
    const shade = ctx.createLinearGradient(0, 0, 0, height);
    shade.addColorStop(0, '#020b1040'); shade.addColorStop(.15, '#020b1000'); shade.addColorStop(.85, '#020b1000'); shade.addColorStop(1, '#020b1070');
    ctx.fillStyle = shade; ctx.fillRect(0, 0, width, height);
  }
}

export function drawHistory(canvas, history, events = []) {
  const box = canvas.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(260, box.width), h = Math.max(130, box.height);
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const margin = { left: 37, right: 12, top: 12, bottom: 28 };
  const width = w - margin.left - margin.right, height = h - margin.top - margin.bottom;
  const maxTick = Math.max(120, history.at(-1)?.tick || 0);
  const minTick = Math.max(0, maxTick - 600);
  const x = tick => margin.left + (tick - minTick) / (maxTick - minTick) * width;
  const y = value => margin.top + (1 - value) * height;
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillStyle = '#8da6a5';
  ctx.textAlign = 'right';
  for (const value of [0, .5, 1]) {
    ctx.fillText(`${Math.round(value * 100)} %`, margin.left - 7, y(value) + 3);
    ctx.strokeStyle = '#accbc018'; ctx.lineWidth = .7;
    ctx.beginPath();ctx.moveTo(margin.left, y(value));ctx.lineTo(w - margin.right, y(value));ctx.stroke();
  }
  ctx.textAlign = 'center';
  for (let i = 0; i <= 4; i++) {
    const tick = minTick + (maxTick - minTick) * i / 4;
    ctx.fillText(String(Math.round(tick)), x(tick), h - 9);
  }
  for (const event of events) {
    if (event.tick < minTick || event.tick > maxTick) continue;
    ctx.strokeStyle = '#dec8ad55';ctx.setLineDash([2,4]);
    ctx.beginPath();ctx.moveTo(x(event.tick), margin.top);ctx.lineTo(x(event.tick), h - margin.bottom);ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const [field, color] of [['fast', '#edc57d'], ['robust', '#8dd8c5']]) {
    ctx.strokeStyle = color;ctx.lineWidth = 2;ctx.lineJoin = 'round';ctx.beginPath();let started = false;
    for (const entry of history) {
      if (entry.tick < minTick) continue;
      if (!started) { ctx.moveTo(x(entry.tick), y(entry[field]));started = true; }
      else ctx.lineTo(x(entry.tick), y(entry[field]));
    }
    ctx.stroke();
    const last = history.at(-1);
    if (last) {ctx.fillStyle = color;ctx.beginPath();ctx.arc(x(last.tick), y(last[field]), 2.8, 0, Math.PI * 2);ctx.fill();}
  }
}
