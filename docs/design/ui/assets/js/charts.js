/* 辰光 Agent · 轻量 SVG 图表（无外部依赖） */
(function () {
  const PALETTE = {
    blue: { line: '#2C80EC', top: 'rgba(62, 145, 242, 0.30)', bottom: 'rgba(62, 145, 242, 0.02)', bars: ['#9CD3F8', '#2E82EC'] },
    sky: { line: '#3BA6DF', top: 'rgba(104, 200, 238, 0.32)', bottom: 'rgba(104, 200, 238, 0.02)', bars: ['#B4E4FA', '#3FA9E2'] },
    teal: { line: '#12A08C', top: 'rgba(38, 184, 164, 0.26)', bottom: 'rgba(38, 184, 164, 0.02)', bars: ['#A7E4DB', '#16A08D'] },
    amber: { line: '#C58318', top: 'rgba(214, 158, 64, 0.26)', bottom: 'rgba(214, 158, 64, 0.02)', bars: ['#EFD3A2', '#C98A22'] }
  };
  let uid = 0;

  function parseValues(str) {
    return String(str || '').split(',').map((v) => parseFloat(v.trim())).filter((v) => !isNaN(v));
  }
  function niceMax(max) {
    if (max <= 0) return 3;
    const raw = max / 3;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const n = raw / mag;
    const steps = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
    let pick = 10;
    for (let i = 0; i < steps.length; i++) { if (n <= steps[i]) { pick = steps[i]; break; } }
    return pick * mag * 3;
  }
  function fmtTick(v) {
    if (v >= 1000000) return (v / 1000000).toFixed(v % 1000000 === 0 ? 0 : 1) + 'M';
    if (v >= 1000) return (v / 1000).toFixed(v % 1000 === 0 ? 0 : 1) + 'k';
    return String(Math.round(v * 100) / 100);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }
  function smoothPath(pts) {
    if (!pts.length) return '';
    if (pts.length === 1) return `M ${pts[0][0]} ${pts[0][1]}`;
    let d = `M ${pts[0][0]} ${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2] || p2;
      const t = 0.18;
      const c1x = p1[0] + (p2[0] - p0[0]) * t;
      const c1y = p1[1] + (p2[1] - p0[1]) * t;
      const c2x = p2[0] - (p3[0] - p1[0]) * t;
      const c2y = p2[1] - (p3[1] - p1[1]) * t;
      d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
    }
    return d;
  }

  function renderArea(el) {
    const W = 720, H = parseInt(el.dataset.height || '220', 10);
    const vals = parseValues(el.dataset.values);
    const vals2 = el.dataset.values2 ? parseValues(el.dataset.values2) : null;
    const labels = (el.dataset.labels || '').split(',').map((s) => s.trim()).filter(Boolean);
    const theme = PALETTE[el.dataset.color || 'blue'] || PALETTE.blue;
    const pad = { l: 40, r: 14, t: 14, b: 26 };
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const all = vals2 ? vals.concat(vals2) : vals;
    const max = niceMax(Math.max.apply(null, all) * 1.08);
    const x = (i) => pad.l + (vals.length <= 1 ? iw / 2 : (i * iw) / (vals.length - 1));
    const lx = (i) => pad.l + (labels.length <= 1 ? iw / 2 : (i * iw) / (labels.length - 1));
    const y = (v) => pad.t + ih - (v / max) * ih;
    const id = 'cg-area-' + (++uid);
    let out = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="趋势图">`;
    out += `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${theme.top}"/><stop offset="100%" stop-color="${theme.bottom}"/></linearGradient></defs>`;
    for (let i = 0; i <= 3; i++) {
      const yv = (max / 3) * i;
      const yy = y(yv);
      out += `<line x1="${pad.l}" y1="${yy.toFixed(1)}" x2="${W - pad.r}" y2="${yy.toFixed(1)}" stroke="#DFEBF4" stroke-width="1" stroke-dasharray="${i === 0 ? '0' : '3 5'}"/>`;
      out += `<text x="${pad.l - 8}" y="${(yy + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#8298AC" font-family="Bahnschrift, Segoe UI, sans-serif">${fmtTick(yv)}</text>`;
    }
    const pts = vals.map((v, i) => [x(i), y(v)]);
    const line = smoothPath(pts);
    out += `<path d="${line} L ${x(vals.length - 1)} ${y(0)} L ${x(0)} ${y(0)} Z" fill="url(#${id})"/>`;
    if (vals2) {
      const pts2 = vals2.map((v, i) => [x(i), y(v)]);
      out += `<path d="${smoothPath(pts2)}" fill="none" stroke="#9CC3E6" stroke-width="1.8" stroke-dasharray="5 5" stroke-linecap="round"/>`;
    }
    out += `<path d="${line}" fill="none" stroke="${theme.line}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
    const every = labels.length > 12 ? 2 : 1;
    labels.forEach((lb, i) => {
      if (i % every !== 0 && i !== labels.length - 1) return;
      out += `<text x="${lx(i).toFixed(1)}" y="${H - 7}" text-anchor="middle" font-size="10.5" fill="#8298AC">${esc(lb)}</text>`;
    });
    pts.forEach((p, i) => {
      if (i === pts.length - 1) {
        out += `<circle cx="${p[0]}" cy="${p[1]}" r="7" fill="rgba(44,128,236,0.16)"/><circle cx="${p[0]}" cy="${p[1]}" r="3.6" fill="#fff" stroke="${theme.line}" stroke-width="2.2"/>`;
      } else if (vals.length <= 14 && i % 2 === 1) {
        out += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.2" fill="#fff" stroke="${theme.line}" stroke-width="1.5"/>`;
      }
    });
    out += '</svg>';
    el.innerHTML = out;
  }

  function renderBars(el) {
    const W = 720, H = parseInt(el.dataset.height || '220', 10);
    const vals = parseValues(el.dataset.values);
    const labels = (el.dataset.labels || '').split(',').map((s) => s.trim()).filter(Boolean);
    const theme = PALETTE[el.dataset.color || 'blue'] || PALETTE.blue;
    const pad = { l: 40, r: 12, t: 14, b: 26 };
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const max = niceMax(Math.max.apply(null, vals) * 1.1);
    const band = iw / vals.length;
    const bw = Math.min(30, band * 0.52);
    const gid = 'cg-bar-' + (++uid);
    let out = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="柱状图"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${theme.bars[1]}"/><stop offset="100%" stop-color="${theme.bars[0]}"/></linearGradient></defs>`;
    for (let i = 0; i <= 3; i++) {
      const yv = (max / 3) * i;
      const yy = pad.t + ih - (yv / max) * ih;
      out += `<line x1="${pad.l}" y1="${yy.toFixed(1)}" x2="${W - pad.r}" y2="${yy.toFixed(1)}" stroke="#DFEBF4" stroke-width="1" stroke-dasharray="${i === 0 ? '0' : '3 5'}"/>`;
      out += `<text x="${pad.l - 8}" y="${(yy + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#8298AC" font-family="Bahnschrift, Segoe UI, sans-serif">${fmtTick(yv)}</text>`;
    }
    const maxIdx = vals.indexOf(Math.max.apply(null, vals));
    vals.forEach((v, i) => {
      const bh = Math.max(2, (v / max) * ih);
      const bx = pad.l + i * band + (band - bw) / 2;
      const by = pad.t + ih - bh;
      out += `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="5" fill="${i === maxIdx ? `url(#${gid})` : '#CFE6F8'}"/>`;
      if (i === maxIdx) out += `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="5" fill="url(#${gid})" opacity="0.0"/>`;
      if (labels[i]) out += `<text x="${(bx + bw / 2).toFixed(1)}" y="${H - 7}" text-anchor="middle" font-size="10.5" fill="#8298AC">${esc(labels[i])}</text>`;
    });
    out += '</svg>';
    el.innerHTML = out;
  }

  function renderDonut(el) {
    let segs = [];
    try { segs = JSON.parse(el.dataset.segments || '[]'); } catch (e) { segs = []; }
    const total = segs.reduce((s, x) => s + Number(x.value || 0), 0) || 1;
    const R = 64, C = 2 * Math.PI * R, cx = 100, cy = 100;
    let offset = 0;
    let out = `<svg viewBox="0 0 200 200" role="img" aria-label="占比图"><circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#E7F1F9" stroke-width="22"/>`;
    segs.forEach((s) => {
      const len = (Number(s.value) / total) * C;
      const gap = 2.4;
      out += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${esc(s.color)}" stroke-width="22" stroke-dasharray="${Math.max(0, len - gap).toFixed(2)} ${(C - Math.max(0, len - gap)).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})" stroke-linecap="butt"/>`;
      offset += len;
    });
    out += `<text x="100" y="96" text-anchor="middle" font-size="25" font-weight="700" fill="#0E2439" font-family="Bahnschrift, Segoe UI, sans-serif">${esc(el.dataset.center || '')}</text>`;
    out += `<text x="100" y="115" text-anchor="middle" font-size="10.5" fill="#7B92A8">${esc(el.dataset.centerLabel || '')}</text></svg>`;
    el.innerHTML = out;
  }

  function renderSpark(el) {
    const W = 120, H = parseInt(el.dataset.height || '34', 10);
    const vals = parseValues(el.dataset.values);
    if (!vals.length) return;
    const min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    const span = max - min || 1;
    const pts = vals.map((v, i) => [(i * W) / (vals.length - 1), H - 3 - ((v - min) / span) * (H - 8)]);
    const theme = PALETTE[el.dataset.color || 'blue'] || PALETTE.blue;
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${smoothPath(pts)}" fill="none" stroke="${theme.line}" stroke-width="2" stroke-linecap="round"/><circle cx="${pts[pts.length - 1][0]}" cy="${pts[pts.length - 1][1]}" r="2.6" fill="${theme.line}"/></svg>`;
  }

  function renderAll(root) {
    (root || document).querySelectorAll('[data-chart]').forEach((el) => {
      if (el.dataset.chartRendered === '1') return;
      const type = el.dataset.chart;
      if (type === 'area') renderArea(el);
      else if (type === 'bars') renderBars(el);
      else if (type === 'donut') renderDonut(el);
      else if (type === 'spark') renderSpark(el);
      else return;
      el.dataset.chartRendered = '1';
    });
  }

  window.CGCharts = { renderAll };
})();
