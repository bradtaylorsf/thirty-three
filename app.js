"use strict";
(function () {
  const C = window.CONFIG;
  const $ = (id) => document.getElementById(id);
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const MIN = 60e3;

  /* ------------------------------------------------------------------ *
   * Time. Doors open at a wall-clock hour in one timezone, whatever the
   * phone thinks its own timezone is.
   * ------------------------------------------------------------------ */
  const zoneParts = new Intl.DateTimeFormat("en-US", {
    timeZone: C.timezone, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  function wallClock(ms) {
    const p = {};
    zoneParts.formatToParts(new Date(ms)).forEach((x) => { p[x.type] = x.value; });
    return p;
  }
  function zoneOffset(ms) {
    const p = wallClock(ms);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
  }
  function instantOf(ymd, hour) {
    const [y, m, d] = ymd.split("-").map(Number);
    const wall = Date.UTC(y, m - 1, d, hour);
    const guess = wall - zoneOffset(wall);
    return wall - zoneOffset(guess);
  }
  function todayInZone() {
    const p = wallClock(Date.now());
    return `${p.year}-${p.month}-${p.day}`;
  }
  function dateWords(ymd, opts) {
    return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...opts }).format(new Date(ymd + "T12:00:00Z"));
  }
  const weekday = (ymd) => dateWords(ymd, { weekday: "long" });
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  function untilWords(ms) {
    const s = Math.max(1, Math.ceil(ms / 1000));
    const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
    if (d) return plural(d, "day") + (h ? " " + plural(h, "hour") : "");
    if (h) return plural(h, "hour") + (m ? ` ${m} min` : "");
    if (m) return `${m} min ${s % 60} sec`;
    return `${s} sec`;
  }

  /* ------------------------------------------------------------------ *
   * Memory (works, forgetfully, if storage is blocked)
   * ------------------------------------------------------------------ */
  let preview = false;
  const memory = {
    data: {},
    load() { try { this.data = JSON.parse(localStorage.getItem("thirty-three") || "{}") || {}; } catch (e) { this.data = {}; } },
    save() { if (!preview) try { localStorage.setItem("thirty-three", JSON.stringify(this.data)); } catch (e) { /* fine */ } },
    watched(n) { return !!(this.data.watched && this.data.watched[n]); },
    setWatched(n) { (this.data.watched = this.data.watched || {})[n] = 1; this.save(); },
    get code() { return !!this.data.code; },
    setCode() { this.data.code = true; this.save(); },
  };

  /* ------------------------------------------------------------------ *
   * Paper: everything is cut from slightly wobbly outlines.
   * ------------------------------------------------------------------ */
  const INK = { cream: "#FFF8E9", coral: "#E4614A", coralDk: "#B8422F", gold: "#F0B53F", goldDk: "#C5861A",
    teal: "#2A8C8A", tealDk: "#1B6163", navy: "#1B2A49", navyLt: "#34507F", blush: "#F7BDA6", sky: "#BFDDD6" };

  function rng(seed) {
    let a = (seed * 2654435761) >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const f1 = (v) => Math.round(v * 10) / 10;
  const toPath = (pts, closed) => "M" + pts.map((p) => f1(p[0]) + " " + f1(p[1])).join("L") + (closed ? "Z" : "");

  // Walk the outline with scissors: add points along each edge, nudge them a little.
  function snip(pts, amp, seed, closed = true, step = 26) {
    const r = rng(seed), out = [];
    const n = closed ? pts.length : pts.length - 1;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const k = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
      for (let j = 0; j < k; j++) {
        const t = j / k;
        out.push([a[0] + (b[0] - a[0]) * t + (r() - .5) * 2 * amp, a[1] + (b[1] - a[1]) * t + (r() - .5) * 2 * amp]);
      }
    }
    if (!closed) out.push(pts[pts.length - 1]);
    return out;
  }
  function arc(cx, cy, rx, ry, a0, a1, n = 14) {
    const o = [];
    for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; o.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
    return o;
  }
  // Soft stacked shadow without filters (filters go blurry on iPhones).
  const SHADOW = [[1, 0, .2], [2, 1.5, .07], [3, 3, .055], [4.2, 5, .045], [5.6, 7.5, .035], [7.2, 10.5, .025], [9, 14, .018]];
  function shadow(d, depth, base = 0, fill = true) {
    return SHADOW.map(([y, w, o]) =>
      `<path d="${d}" transform="translate(0 ${f1(y * depth)})" fill="${fill ? "#14203A" : "none"}" stroke="#14203A" stroke-width="${f1(base + w * depth)}" stroke-linejoin="round" stroke-linecap="round" opacity="${o}"/>`).join("");
  }
  function cut(pts, fill, { depth = 1, amp = 1, seed = 1, step = 26, extra = "" } = {}) {
    const d = toPath(snip(pts, amp, seed, true, step), true);
    return shadow(d, depth) + `<path d="${d}" fill="${fill}" ${extra}/>`;
  }
  const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  function star(cx, cy, R, r, n = 5, rot = -90) {
    const o = [];
    for (let i = 0; i < n * 2; i++) { const a = (rot + i * 180 / n) * Math.PI / 180, q = i % 2 ? r : R; o.push([cx + q * Math.cos(a), cy + q * Math.sin(a)]); }
    return o;
  }
  const svg = (w, h, body, cls = "", extra = "") =>
    `<svg class="${cls}" viewBox="0 0 ${w} ${h}" ${extra} aria-hidden="true" focusable="false">${body}</svg>`;

  /* Chunky numbers, 100 units tall. Each is one or more strips of paper. */
  const GLYPHS = {
    "0": { w: 60, s: [[arc(30, 50, 25, 46, -90, 262, 24), true]] },
    "3": { w: 58, s: [[[...arc(29, 26, 22, 22, 205, 440), ...arc(29, 74, 26, 26, 285, 515)]]] },
    "4": { w: 62, s: [[[[46, 100], [46, 2], [4, 68], [64, 68]]]] },
    "5": { w: 58, s: [[[[52, 3], [12, 3], [9, 45], ...arc(28, 69, 26, 29, 232, 500)]]] },
    "6": { w: 60, s: [[[[45, 2], [28, 18], [12, 42], ...arc(30, 71, 25, 27, 190, 545, 20)]]] },
    "7": { w: 58, s: [[[[4, 4], [54, 4], [38, 48], [22, 100]]]] },
    "8": { w: 58, s: [[arc(29, 25, 20, 22, 90, 450, 18), true], [arc(29, 74, 26, 26, -90, 270, 20), true]] },
    "9": { w: 60, s: [[[[15, 98], [32, 82], [48, 58], ...arc(30, 29, 25, 27, 10, 365, 20)]]] },
    "!": { w: 26, s: [[[[13, 2], [13, 60]]], [[[13, 97], [13, 99]]]] },
    "♥": { w: 104, fill: true, s: [[[[52, 98], [8, 52], ...arc(27, 28, 25, 24, 165, 345), ...arc(77, 28, 25, 24, 195, 375), [96, 52]], true]] },
  };
  function glyph(ch, x, y, color, { seed = 1, sw = 24, depth = 1.5, edge = INK.cream, tilt = 0, amp = .9, top = "" } = {}) {
    const g = GLYPHS[ch];
    if (!g) return `<text x="${x + 30}" y="${y + 84}" text-anchor="middle" font-size="110" font-weight="700" fill="${color}">${ch.replace(/[<&]/g, "")}</text>`;
    const d = g.s.map(([pts, closed], i) => toPath(snip(pts, amp, seed + i * 7, !!closed, 60), closed)).join("");
    const w = g.fill ? 10 : sw, fill = g.fill ? color : "none";
    const line = (c, width, dy = 0, f = "none") =>
      `<path d="${d}" fill="${f}" stroke="${c}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 ${dy})"/>`;
    return `<g transform="translate(${x} ${y}) rotate(${tilt} ${g.w / 2} 50)">` +
      shadow(d, depth, w + 9, !!g.fill) + line(edge, w + 9, 0, g.fill ? edge : "none") + line(color, w, 0, fill) +
      (top ? line(top, w * .28, -w * .2) : "") + `</g>`;
  }
  function word(label, color, opts = {}) {
    let x = 22, out = "";
    [...label].forEach((ch, i) => {
      out += glyph(ch, x, 20, color, { seed: (opts.seed || 1) + i * 3, tilt: i % 2 ? 4 : -4, ...opts });
      x += (GLYPHS[ch] ? GLYPHS[ch].w : 60) + 27;
    });
    return svg(f1(x + 17 - 22 + 4), 150, out, opts.cls || "number");
  }

  /* 33: two threes, one face, a bow tie and a clipboard. */
  function thirtyThree({ body = true, seed = 5 } = {}) {
    const threes = (s) => glyph("3", 12, 0, INK.coral, { seed: s, sw: 27, depth: 1.6, tilt: -3, amp: 1 }) +
      glyph("3", 66, 0, INK.coral, { seed: s + 4, sw: 27, depth: 1.6, tilt: 3, amp: 1 });
    const limb = (d, w, c) => `<path d="${d}" fill="none" stroke="${INK.navy}" stroke-opacity=".16" stroke-width="${w + 3}" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 3)"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const eye = (x, y, r) =>
      `<g class="eye" style="transform-origin:${x}px ${y}px"><ellipse cx="${x}" cy="${y + 1.5}" rx="${r}" ry="${r + 1.5}" fill="${INK.navy}" opacity=".2"/>` +
      `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r + 1.5}" fill="#FFFDF6"/><g class="pupil"><circle cx="${x + 1.5}" cy="${y + 1.5}" r="${r * .52}" fill="${INK.navy}"/><circle cx="${x + 3.6}" cy="${y - 1}" r="${r * .18}" fill="#fff"/></g></g>`;
    const face =
      `<g class="face">${eye(52, 23, 11.5)}${eye(81, 23, 11.5)}` +
      `<path class="brow" d="M40 7 L58 9" stroke="${INK.navy}" stroke-width="5" stroke-linecap="round" fill="none"/>` +
      `<path class="brow b2" d="M74 5 L92 0" stroke="${INK.navy}" stroke-width="5" stroke-linecap="round" fill="none"/>` +
      `<ellipse cx="37" cy="40" rx="6.5" ry="4.2" fill="${INK.blush}" opacity=".85"/><ellipse cx="98" cy="39" rx="6.5" ry="4.2" fill="${INK.blush}" opacity=".85"/>` +
      `<path d="M56 43 Q67 51 80 41" fill="none" stroke="${INK.navy}" stroke-width="4.5" stroke-linecap="round"/></g>`;
    const tie = `<g class="tie">` +
      cut([[67, 66], [45, 55], [43, 79]], INK.gold, { depth: .8, amp: .7, seed: 3 }) +
      cut([[67, 66], [90, 55], [92, 79]], INK.gold, { depth: .8, amp: .7, seed: 4 }) +
      cut(arc(67.5, 66.5, 6.5, 7, 0, 340, 8), INK.goldDk, { depth: .5, amp: .4, seed: 5 }) + `</g>`;
    if (!body) return svg(140, 116, `<g transform="translate(3 14)">${threes(seed)}${face}${tie}</g>`, "mini33");
    const clipboard = `<g class="clip"><g transform="translate(122 46) rotate(9)">` +
      cut(box(0, 0, 46, 58), "#9A6238", { depth: 1.2, amp: .7, seed: 8 }) +
      cut(box(4, 6, 38, 48), INK.cream, { depth: .4, amp: .5, seed: 9 }) +
      cut(box(13, -4, 20, 10), INK.gold, { depth: .5, amp: .5, seed: 10 }) +
      `<g font-family="Fredoka,sans-serif" text-anchor="middle" fill="${INK.navy}" font-weight="700"><text x="23" y="17" font-size="6.6">ALLOWED</text><text x="23" y="24.5" font-size="6.6">AGES:</text><text x="25" y="43" font-size="18" fill="${INK.coral}">33</text></g>` +
      `<path d="M10 49 L36 48" stroke="${INK.sky}" stroke-width="2.4" stroke-linecap="round"/></g>` +
      `<circle cx="117" cy="86" r="9" fill="${INK.navy}" opacity=".18"/><circle cx="117" cy="84" r="8" fill="${INK.coral}" stroke="${INK.cream}" stroke-width="2.5"/></g>`;
    return svg(190, 172,
      `<g transform="translate(8 22)"><ellipse cx="68" cy="146" rx="62" ry="5" fill="#0B1428" opacity=".35"/>` +
      `<g class="legs">${limb("M44 104 L42 138", 9, INK.navyLt)}${limb("M92 104 L95 138", 9, INK.navyLt)}` +
      cut([[25, 146], [26, 138], [36, 133], [49, 135], [50, 146]], INK.gold, { depth: .7, amp: .5, seed: 11 }) +
      cut([[88, 146], [89, 135], [101, 133], [111, 138], [113, 146]], INK.gold, { depth: .7, amp: .5, seed: 12 }) + `</g>` +
      `<g class="torso">${limb("M16 72 Q-8 78 -17 56", 9, INK.coralDk)}<g class="palm"><circle cx="-18" cy="46" r="11" fill="#14203A" opacity=".16"/>${limb("M-9 48 L-4 42", 7, INK.coral)}<circle cx="-18" cy="43" r="10.5" fill="${INK.coral}" stroke="${INK.cream}" stroke-width="2.5"/></g>${limb("M112 70 L122 82", 9, INK.coralDk)}` +
      `<g class="boil"><g>${threes(seed)}</g><g>${threes(seed + 20)}</g><g>${threes(seed + 40)}</g></g>${tie}${face}${clipboard}</g></g>`, "full33");
  }

  /* ------------------------------------------------------------------ *
   * Hero
   * ------------------------------------------------------------------ */
  function drawLights() {
    const W = 390, r = rng(12), cols = [INK.gold, INK.coral, INK.teal, "#FFF1C9", INK.navyLt];
    let wires = "", bulbs = "", k = 0;
    const swags = [[-14, 10, 132, 6, 42], [132, 6, 262, 8, 40], [262, 8, 404, 10, 44]];
    if (window.innerWidth > 520) for (let i = 1; i <= 5; i++) swags.push([404 + (i - 1) * 135, 10, 404 + i * 135, 10, 42], [-14 - i * 135, 10, -14 - (i - 1) * 135, 10, 42]);
    swags.forEach(([x0, y0, x1, y1, sag]) => {
      const at = (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)];
      wires += toPath(Array.from({ length: 16 }, (_, i) => at(i / 15))) ;
      for (let i = 0; i < 5; i++) {
        const [x, y] = at((i + .5) / 5), c = cols[k % cols.length];
        bulbs += `<g class="bulb" style="transform-origin:${f1(x)}px ${f1(y)}px;animation-delay:-${f1(r() * 4)}s">` +
          `<circle class="glow" cx="${f1(x)}" cy="${f1(y + 15)}" r="20" fill="url(#g${k % cols.length})" style="animation-delay:-${f1(r() * 5)}s"/>` +
          cut(box(x - 3.2, y - 1, 6.4, 7), INK.navy, { depth: .3, amp: .3, seed: k + 1 }) +
          cut([[x - 3.5, y + 5], [x + 3.5, y + 5], [x + 7.5, y + 14], [x + 5.5, y + 22], [x, y + 25], [x - 5.5, y + 22], [x - 7.5, y + 14]], c, { depth: .6, amp: .7, seed: k + 30 }) +
          `<path d="M${f1(x - 3.4)} ${f1(y + 12)}l1 6" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/></g>`;
        k++;
      }
    });
    const defs = cols.map((c, i) => `<radialGradient id="g${i}"><stop offset="0" stop-color="${c === INK.navyLt ? "#7FA5E0" : c}" stop-opacity=".75"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join("");
    $("lights").innerHTML = svg(W, 84, `<defs>${defs}</defs><path d="${wires}" fill="none" stroke="${INK.navy}" stroke-width="2.2" stroke-linejoin="round"/>${bulbs}`);
  }

  // Nested arches, like looking into a paper shadow box.
  function drawScene(openLabels) {
    const W = 390, H = 372, floor = 318;
    const arch = (x, top, s) => {
      const w = W - 2 * x;
      return toPath(snip([[x, H + 10], ...arc(W / 2, top + w * .42, w / 2, w * .42, 180, 360, 16), [W - x, H + 10]], 1.3, s, true, 34), true);
    };
    const layers = [[10, 6, INK.gold], [25, 22, INK.coral], [41, 39, INK.teal], [58, 57, INK.navy]];
    let out = "", defs = "";
    layers.forEach(([x, t, c], i) => {
      const d = arch(x, t, i + 3);
      defs += `<clipPath id="a${i}"><path d="${d}"/></clipPath>`;
      out += `<path d="${d}" fill="${c}"/>` +
        `<g clip-path="url(#a${i})" fill="none" stroke="#0D1730">` +
        Array.from({ length: 12 }, (_, j) => [2 + j * .8, 2 + j * 3.6, .055 - j * .0025]).map(([y, w, o]) => `<path d="${d}" transform="translate(0 ${y})" stroke-width="${w}" opacity="${o}"/>`).join("") + `</g>` + (i === 0 ? `<path d="${d}" fill="none" stroke="${INK.cream}" stroke-width="4"/>` : "");
    });
    // little stars in the night behind the door
    const r = rng(77);
    let stars = "";
    for (let i = 0; i < 16; i++) {
      const x = 80 + r() * 230, y = 84 + r() * 120;
      stars += `<path class="tw" style="animation-delay:-${f1(r() * 5)}s" d="${toPath(star(x, y, 2.5 + r() * 3, 1.3, 4), true)}" fill="${INK.gold}"/>`;
    }
    const floorArt = `<g clip-path="url(#a3)">${cut([[40, floor - 24], [350, floor - 24], [350, 400], [40, 400]], "#3B3A66", { depth: 1, amp: 1.2, seed: 21 })}` +
      cut([[128, floor - 22], [262, floor - 22], [300, 400], [90, 400]], INK.coralDk, { depth: .6, amp: 1, seed: 22 }) + `</g>`;
    const door = `<g>` +
      cut([[118, floor - 22], ...arc(195, 190, 77, 66, 180, 360, 12), [272, floor - 22]], INK.goldDk, { depth: 1.4, amp: 1, seed: 23 }) +
      cut([[127, floor - 22], ...arc(195, 192, 68, 58, 180, 360, 12), [263, floor - 22]], INK.cream, { depth: .5, amp: 1, seed: 24 }) +
      `<path d="${toPath([[195, floor - 22], [195, 136]])}" stroke="${INK.goldDk}" stroke-width="2.5" opacity=".7"/>` +
      [[139, 158], [204, 158]].map(([x, y], i) => cut(box(x, y + 12, 47, 46), "#F4DDB4", { depth: .4, amp: .8, seed: 25 + i }) + cut(box(x, y + 72, 47, 58), "#F4DDB4", { depth: .4, amp: .8, seed: 27 + i })).join("") + `</g>`;
    const post = (x, s) => cut(box(x - 4, floor - 64, 8, 72), INK.gold, { depth: 1, amp: .6, seed: s }) +
      cut(arc(x, floor - 69, 8, 8, 0, 330, 9), INK.gold, { depth: .8, amp: .5, seed: s + 1 }) +
      cut([[x - 15, floor + 12], [x - 9, floor + 4], [x + 9, floor + 4], [x + 15, floor + 12]], INK.goldDk, { depth: .8, amp: .5, seed: s + 2 });
    const rope = (x0, x1, y, sag) => {
      const d = toPath(Array.from({ length: 12 }, (_, i) => { const t = i / 11; return [x0 + (x1 - x0) * t, y + sag * 4 * t * (1 - t)]; }));
      return shadow(d, .9, 8, false) + `<path d="${d}" fill="none" stroke="${INK.coral}" stroke-width="8.5" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${INK.blush}" stroke-width="2" stroke-linecap="round" stroke-dasharray="5 7" transform="translate(0 -1.6)"/>`;
    };
    const front = rope(30, 88, floor - 56, 20) + rope(302, 360, floor - 56, 20) + post(88, 40) + post(302, 50);
    // The queue: everyone else, waiting. They get their colours when their day comes.
    const tint = [INK.teal, INK.gold, INK.coral, INK.sky, INK.gold, INK.coral, INK.teal];
    let queue = "";
    C.videos.filter((v) => /^\d\d$/.test(v.number_label) && v.number_label !== "33").forEach((v, i) => {
      const on = openLabels.has(v.n), x = 4 + i * 55, y = 30 + (i % 2 ? 6 : 0);
      const col = on ? tint[i] : "#33456F", edge = on ? INK.cream : "#4C6192";
      let g = "", cx = 22;
      [...v.number_label].forEach((ch, j) => { g += glyph(ch, cx, 0, col, { seed: 60 + i * 5 + j, sw: 26, edge, depth: 1.6, tilt: j ? 5 : -5 }); cx += GLYPHS[ch] ? GLYPHS[ch].w + 24 : 70; });
      const eyes = [cx / 2 - 11, cx / 2 + 17].map((ex) => `<ellipse cx="${ex}" cy="26" rx="13" ry="14.5" fill="#FFFDF6"/><circle cx="${ex + (i < 3 ? 4 : -4)}" cy="20" r="6.8" fill="${INK.navy}"/>`).join("");
      queue += `<g class="guest" style="transform-origin:${x + 24}px 70px;animation-delay:-${f1(i * .43)}s"><g transform="translate(${x} ${y}) scale(.275)">${g}<g class="eye" style="transform-origin:${cx / 2}px 26px;animation-delay:-${f1(i * 1.3)}s">${eyes}</g></g></g>`;
    });
    $("scene-art").innerHTML = svg(W, 410, `<defs>${defs}</defs>${out}${stars}${floorArt}${door}${front}`, "box") +
      svg(W, 98, `<g>${cut([[-900, 10], [-450, 14], [-12, 14], [60, 7], [150, 13], [240, 6], [330, 12], [402, 8], [800, 13], [1290, 9], [1290, 120], [-900, 120]], INK.navy, { depth: 1.5, amp: 1.5, seed: 70 })}${queue}</g>`, "queue");
  }

  /* ------------------------------------------------------------------ *
   * The street of doors
   * ------------------------------------------------------------------ */
  const BANDS = ["#F8DFB0", "#F5CC96", "#F3B795", "#EDA08A", "#E9B7A8", "#A9D0C4", "#6FB0A8", "#3E8589", "#27506F", "#17284A"];
  const DARK_INK = { [INK.gold]: INK.navy };
  const WALLS = [INK.coral, INK.teal, INK.navyLt, INK.gold, INK.teal, INK.coral, INK.gold, INK.coral, INK.gold, INK.coral];
  const LEAVES = [INK.teal, INK.gold, INK.coral, INK.navyLt, INK.coral, INK.gold, INK.navyLt, INK.teal, INK.teal, "#C94A55"];
  const NUMS = [INK.coral, INK.teal, INK.navyLt, INK.coral, INK.teal, INK.coral, INK.navyLt, INK.coral, INK.teal, "#D8434F"];
  const ROOFS = ["awning", "gable", "arch", "steps", "waves", "gable", "awning", "steps", "arch", "waves"];

  function roof(kind, wall, accent, seed) {
    const W = 360, o = (p) => ({ amp: 1.2, seed, ...p });
    let s = "";
    if (kind === "awning") {
      s += cut([[28, 18], [332, 18], [346, 66], [14, 66]], wall, o({ depth: 1.2 }));
      for (let i = 0; i < 9; i++) {
        const a = 28 + i * 304 / 9, b = a + 304 / 9, c = 10 + i * 340 / 9, d = c + 340 / 9;
        s += cut([[a, 18], [b, 18], [d, 60], ...arc((c + d) / 2, 60, 340 / 18, 15, 0, 180, 7), [c, 60]], i % 2 ? INK.cream : accent, o({ depth: .5, amp: .6, seed: seed + i }));
      }
    } else if (kind === "gable") {
      s += cut([[4, 76], [180, 4], [356, 76]], accent, o({ depth: 1.5 }));
      s += cut([[40, 76], [180, 19], [320, 76]], wall, o({ depth: .6, seed: seed + 1 }));
    } else if (kind === "arch") {
      s += cut([[8, 78], ...arc(180, 74, 172, 66, 180, 360, 16)], accent, o({ depth: 1.5 }));
      s += cut([[24, 78], ...arc(180, 76, 156, 54, 180, 360, 16)], wall, o({ depth: .6, seed: seed + 1 }));
    } else if (kind === "steps") {
      const st = (k) => [[10 + k, 78], [10 + k, 54 + k * .5], [58 + k, 54 + k * .5], [58 + k, 30 + k * .6], [112 + k, 30 + k * .6], [112 + k, 8 + k * .8], [248 - k, 8 + k * .8], [248 - k, 30 + k * .6], [302 - k, 30 + k * .6], [302 - k, 54 + k * .5], [350 - k, 54 + k * .5], [350 - k, 78]];
      s += cut(st(0), accent, o({ depth: 1.5 })) + cut(st(10), wall, o({ depth: .6, seed: seed + 1 }));
    } else {
      const wave = (y, r) => { const p = [[352, 80], [8, 80]]; for (let i = 0; i < 6; i++) p.push(...arc(36.7 + i * 57.3, y, 28.6, r, 180, 360, 8)); return p; };
      s += cut(wave(46, 34), accent, o({ depth: 1.5, amp: .8 })) + cut(wave(64, 30), wall, o({ depth: .6, amp: .8, seed: seed + 1 }));
    }
    return svg(W, 80, s, "roof", 'preserveAspectRatio="none"');
  }

  // Wobbly rectangle as a CSS clip-path
  function rough(seed, amp = 1.6) {
    const r = rng(seed), p = [], j = () => (r() * amp).toFixed(1) + "px";
    const far = () => `calc(100% - ${j()})`;
    for (let i = 0; i <= 7; i++) p.push(`${i === 7 ? far() : i === 0 ? j() : f1(i * 100 / 7) + "%"} ${j()}`);
    for (let i = 1; i <= 6; i++) p.push(`${far()} ${f1(i * 100 / 7)}%`);
    for (let i = 7; i >= 0; i--) p.push(`${i === 7 ? far() : i === 0 ? j() : f1(i * 100 / 7) + "%"} ${far()}`);
    for (let i = 6; i >= 1; i--) p.push(`${j()} ${f1(i * 100 / 7)}%`);
    return `polygon(${p.join(",")})`;
  }

  const rays = svg(400, 400, Array.from({ length: 12 }, (_, i) => {
    const a = i * 30 * Math.PI / 180, b = (i * 30 + 13) * Math.PI / 180, R = 198 - (i % 2) * 22;
    return cut([[200, 200], [200 + R * Math.cos(a), 200 + R * Math.sin(a)], [200 + R * Math.cos(b), 200 + R * Math.sin(b)]], i % 2 ? "#FFE7A8" : INK.gold, { depth: .5, amp: 1.2, seed: i + 1, step: 60 });
  }).join(""), "rays");

  const gift = (a, b, s) => svg(70, 70, cut(box(8, 26, 54, 40), a, { depth: 1.2, amp: .8, seed: s }) + cut(box(4, 18, 62, 13), a, { depth: .7, amp: .8, seed: s + 1 }) +
    cut(box(30, 18, 10, 48), b, { depth: .3, amp: .5, seed: s + 2 }) + cut([[35, 18], [16, 4], [12, 17]], b, { depth: .7, amp: .8, seed: s + 3 }) + cut([[35, 18], [54, 4], [58, 17]], b, { depth: .7, amp: .8, seed: s + 4 }), "prop");
  const balloons = (a, b, s) => svg(70, 130, `<path d="M24 46Q34 90 36 128M48 58Q40 92 36 128" fill="none" stroke="${INK.navy}" stroke-width="1.8" opacity=".7"/>` +
    cut(arc(48, 38, 17, 20, 0, 345, 14), b, { depth: 1.2, amp: .6, seed: s, step: 60 }) + cut(arc(23, 25, 18, 22, 0, 345, 14), a, { depth: 1.2, amp: .6, seed: s + 1, step: 60 }) +
    `<path d="M14 18Q16 11 22 9M41 32Q43 26 47 25" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".7"/>`, "prop tall");
  const PROPS = [gift(INK.teal, INK.gold, 3), balloons(INK.gold, INK.coral, 8), gift(INK.coral, INK.cream, 13), balloons(INK.teal, INK.gold, 18), gift(INK.gold, INK.coral, 23)];

  const padlock = svg(80, 96, `<path d="M22 46V31a18 18 0 0 1 36 0v15" fill="none" stroke="${INK.navy}" stroke-opacity=".2" stroke-width="13" transform="translate(0 3)"/><path d="M22 46V31a18 18 0 0 1 36 0v15" fill="none" stroke="#D9DEE6" stroke-width="10"/>` +
    cut([[10, 42], [70, 42], [72, 86], [8, 86]], INK.gold, { depth: 1.2, amp: .9, seed: 4 }) + `<path d="M15 47L65 47" stroke="#FFE3A0" stroke-width="3" stroke-linecap="round"/><circle cx="40" cy="60" r="6.5" fill="${INK.navy}"/><path d="M40 60L37 76H43Z" fill="${INK.navy}" stroke="${INK.navy}" stroke-width="3" stroke-linejoin="round"/>`, "padlock");
  const goldStar = svg(64, 64, cut(star(32, 32, 27, 13), INK.gold, { depth: 1.1, amp: .8, seed: 6, step: 40 }) + `<path d="${toPath(star(32, 32, 17, 8.5), true)}" fill="#FFD777"/>`, "star");
  const pencil = svg(220, 112,
    cut([[30, 10], [186, 14], [182, 106], [26, 102]], INK.cream, { depth: 1.2, amp: 1, seed: 3 }) +
    `<g fill="none" stroke="${INK.coral}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path class="scribble" pathLength="100" d="M58 38q16-14 27 0 8 17-13 21 24 1 17 21-13 14-33 1"/><path class="scribble two" pathLength="100" d="M112 38q16-14 27 0 8 17-13 21 24 1 17 21-13 14-33 1"/></g>` +
    `<g class="pencil"><g transform="rotate(38)">` + cut(box(-6, -62, 12, 48), INK.gold, { depth: .8, amp: .5, seed: 5 }) + cut(box(-6, -72, 12, 11), INK.blush, { depth: .3, amp: .5, seed: 6 }) +
    `<path d="M-6-14L0 0L6-14Z" fill="#F4DDB4"/><path d="M-2.4-5.6L0 0L2.4-5.6Z" fill="${INK.navy}"/></g></g>`, "pencil-art");
  const playIcon = svg(88, 88, cut(arc(44, 43, 34, 34, 0, 345, 18), INK.coral, { depth: 1.3, amp: .9, seed: 9, step: 60 }) + cut([[35, 27], [35, 59], [62, 43]], INK.cream, { depth: .5, amp: .5, seed: 2 }), "play");

  function leafArt(side, i, color) {
    const heart = C.videos[i].number_label === "♥", r = rng(i * 9 + side + 1);
    const winPath = toPath(snip([[24, 66], ...arc(50, 40, 26, 24, 180, 360, 9), [76, 66]], .8, i + side * 3 + 1), true);
    const win = heart
      ? `<path d="M50 64C20 44 20 18 36 18 45 18 50 27 50 30 50 27 55 18 64 18 80 18 80 44 50 64Z" fill="${INK.navy}"/>`
      : `<path d="${winPath}" fill="${INK.navy}"/>`;
    const peeker = (i + side) % 2 === 0 || i % 4 === 1;
    const eyes = heart || !peeker ? "" :
      `<clipPath id="w${i}-${side}"><path d="${winPath}"/></clipPath><g clip-path="url(#w${i}-${side})"><g class="eye" style="transform-origin:50px 46px;animation-delay:-${f1(r() * 6)}s"><g class="peep" style="animation-delay:-${f1(r() * 5)}s"><ellipse cx="41" cy="46" rx="7.5" ry="8.5" fill="#FFFDF6"/><ellipse cx="59" cy="46" rx="7.5" ry="8.5" fill="#FFFDF6"/><circle cx="42" cy="47" r="3.8" fill="${INK.navy}"/><circle cx="60" cy="47" r="3.8" fill="${INK.navy}"/></g></g></g>`;
    const knobX = side ? 12 : 88;
    return `<div class="leaf ${side ? "right" : "left"}" style="--leaf:${color}">` +
      svg(100, 120, `<path d="${toPath(snip(box(12, 8, 76, 104), .9, i * 4 + side + 2), true)}" fill="#fff" opacity=".16"/>` +
        win + eyes +
        `<path d="${toPath(snip(box(24, 78, 52, 26), .9, i + side + 8), true)}" fill="#0D1730" opacity=".16"/>` +
        `<g class="knob"><circle cx="${knobX}" cy="72" r="5.4" fill="#0D1730" opacity=".25"/><circle cx="${knobX}" cy="70" r="5" fill="${INK.cream}"/></g>`, "leaf-art", 'preserveAspectRatio="xMidYMid meet"') + `</div>`;
  }

  const doors = C.videos.map((v, i) => ({ v, i, held: !!C.held && (C.held_doors || []).includes(v.n), opensAt: !!C.held && (C.held_doors || []).includes(v.n) ? Infinity : instantOf(v.unlock_date, C.unlock_hour), state: "", media: "", el: null, video: null }));

  function buildStreet() {
    $("street").innerHTML = doors.map(({ v, i, held }) => {
      const r = rng(i + 40), seg = 9, pts = [];
      for (let k = 0; k <= seg; k++) pts.push([k * 400 / seg, 16 + Math.sin(k * 1.3 + i * 2) * 8 + r() * 4]);
      const edge = toPath([...pts, [400, 60], [0, 60]], true);
      const clip = `polygon(${pts.map(([x, y]) => `${f1(x / 4)}% ${f1(y)}px`).join(",")},100% 100%,0 100%)`;
      const night = i === 9 ? Array.from({ length: 26 }, () => `<i class="tw" style="left:${f1(r() * 98)}%;top:${f1(6 + r() * 90)}%;animation-delay:-${f1(r() * 5)}s"></i>`).join("") : "";
      return `<li class="stop" id="stop-${v.n}" style="--band:${BANDS[i % 10]}">` +
        `<div class="edge" aria-hidden="true">${svg(400, 60, SHADOW.map(([y, w, o]) => `<path d="${edge}" transform="translate(0 ${-f1(y * .9)})" stroke="#14203A" stroke-width="${w}" opacity="${o}"/>`).join(""), "", 'preserveAspectRatio="none"')}<div style="clip-path:${clip}"></div></div>` + night +
        `<div class="sun" aria-hidden="true" style="clip-path:${clip}"><div class="ray-wrap">${rays}</div></div>` +
        `<article class="house${DARK_INK[WALLS[i % 10]] ? " ink" : ""}" style="--wall:${WALLS[i % 10]};--on-wall:${DARK_INK[WALLS[i % 10]] || "#fff"};--tilt:${i % 2 ? .5 : -.5}deg" aria-labelledby="title-${v.n}">` +
        `<div class="top">${roof(ROOFS[i % 10], WALLS[i % 10], LEAVES[i % 10], i * 13 + 5)}${word(v.number_label, NUMS[i % 10], { seed: i * 11 + 2 })}<span class="pennant" aria-hidden="true"></span><span class="badge">${goldStar}<span class="sr">Watched</span></span></div>` +
        `<div class="sheet wall"><div class="cutout" style="clip-path:${rough(i + 3, 2.4)}"></div>` +
        `<h3 id="title-${v.n}"><span class="sr">${v.number_label === "♥" ? "Heart" : v.number_label}: </span>${v.title}</h3>` +
        `<p class="date">${held ? C.hold_date : dateWords(v.unlock_date, { weekday: "long", month: "short", day: "numeric" })}</p>` +
        `<div class="doorway"><div class="inside"></div><div class="leaves">${leafArt(0, i, LEAVES[i % 10])}${leafArt(1, i, LEAVES[i % 10])}</div><div class="front"></div></div>` +
        `<div class="sheet mat"><div class="cutout" style="clip-path:${rough(i + 23, 2)}"></div><p>${v.teaser}</p></div>` +
        `</div><div class="prop-spot ${i % 2 ? "l" : "r"}" aria-hidden="true">${PROPS[i % 5]}</div></article></li>`;
    }).join("");
    doors.forEach((d) => { d.el = $("stop-" + d.v.n); });
  }

  /* What should each door be doing right now? */
  function wanted(d, now) {
    if (!preview) {
      if (now < d.opensAt) return "locked";
      if (d.v.needs_code && !memory.code) return "code";
    }
    if (d.media === "missing") return "missing";
    if (d.media === "ok" || d.media === "unknown") return "ready";
    return "checking";
  }

  function setState(d, state) {
    if (d.state === state) return;
    d.state = state;
    const el = d.el, front = el.querySelector(".front"), inside = el.querySelector(".inside");
    el.dataset.state = state;
    const name = d.v.title;
    front.innerHTML = ""; d.sign = null;
    if (state !== "ready") { inside.innerHTML = ""; d.video = null; }

    if (state === "locked") {
      front.innerHTML = `<button class="knock" type="button">${padlock}<span class="sign"></span></button>`;
      const b = front.querySelector("button");
      if (d.held) {
        front.querySelector(".sign").textContent = C.hold_sign;
        b.setAttribute("aria-label", `${name.replace(/\.$/, "")}. Opens ${C.hold_sign}. Knock.`);
        b.addEventListener("click", () => { jolt(el.querySelector(".doorway")); say(C.hold_lines[heldTurn++ % C.hold_lines.length]); });
        return el.classList.remove("open");
      }
      d.sign = front.querySelector(".sign");
      b.setAttribute("aria-label", `${name.replace(/\.$/, "")}. Locked until ${weekday(d.v.unlock_date)} at 6 AM Pacific. Knock.`);
      b.addEventListener("click", () => { jolt(el.querySelector(".doorway")); say(nextLockedLine(d)); });
    } else if (state === "code") {
      buildKeypad(d, front);
    } else if (state === "checking") {
      front.innerHTML = `<p class="sign opening">Opening...</p>`;
      probe(d);
    } else if (state === "missing") {
      inside.innerHTML = `<div class="drawing">${pencil}<p>Still being animated.<br>Check back later today.</p></div>`;
    } else if (state === "ready") {
      buildPoster(d, inside);
    }
    if (state === "ready") inside.addEventListener("focusin", () => el.classList.add("open"), { once: true });
    if (state === "missing" || state === "ready") watchForOpen(d);
    else el.classList.remove("open");
  }

  // Doors swing when you can actually see them.
  const seen = "IntersectionObserver" in window ? new IntersectionObserver((list) => {
    list.forEach((e) => { if (e.isIntersecting) { seen.unobserve(e.target); const li = e.target.closest(".stop"); setTimeout(() => { if (/ready|missing/.test(li.dataset.state)) li.classList.add("open"); }, 250); } });
  }, { threshold: .35 }) : null;
  // Off-screen paper holds still, which keeps the phone cool.
  function restOffscreen() {
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((list) => list.forEach((e) => e.target.classList.toggle("resting", !e.isIntersecting)), { rootMargin: "80px" });
    document.querySelectorAll(".hero, .stop").forEach((el) => io.observe(el));
  }
  function watchForOpen(d) {
    if (d.el.classList.contains("open")) return;
    if (seen) seen.observe(d.el.querySelector(".doorway")); else d.el.classList.add("open");
  }

  /* Is the file there yet? "No" (404) and "can't tell" (no signal) are different answers. */
  async function probe(d) {
    if (d.probing) return;
    d.probing = true;
    const stop = "AbortController" in window ? new AbortController() : null;
    const timer = setTimeout(() => stop && stop.abort(), 7000);
    let media = "unknown";
    try {
      const res = await fetch(d.v.file, { method: "HEAD", cache: "no-store", signal: stop ? stop.signal : undefined });
      if (res.status === 404 || res.status === 410) media = "missing";
      else if (res.ok) media = "ok";
    } catch (e) { /* offline or timed out: leave it unknown */ }
    clearTimeout(timer);
    d.probing = false;
    // A failed lookup should not hide a video we already know about, or promise one we know is absent.
    if (!(media === "unknown" && d.media)) d.media = media;
    refresh();
  }
  function recheck() {
    doors.forEach((d) => { if (d.media === "missing" || d.media === "unknown") if (d.state === "missing" || d.state === "ready") probe(d); });
  }

  function buildPoster(d, inside, note) {
    d.video = null;
    inside.innerHTML = `<button class="poster" type="button" aria-label="Play ${d.v.title}">` +
      `<span class="drawn" aria-hidden="true">${word(d.v.number_label, NUMS[d.i % 10], { seed: d.i + 70 })}</span>${playIcon}<span class="hint"></span></button>`;
    const b = inside.querySelector("button");
    b.querySelector(".hint").textContent = note || "Tap to play";
    b.classList.toggle("again", !!note);
    const img = new Image();
    img.alt = ""; img.decoding = "async"; img.className = "poster-img";
    img.onload = () => { b.querySelector(".drawn").after(img); b.classList.add("has-img"); };
    img.src = d.v.poster;
    b.addEventListener("click", () => play(d, inside));
  }

  function play(d, inside) {
    const v = document.createElement("video");
    v.playsInline = true; v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", "");
    v.controls = true; v.preload = "metadata";
    if (inside.querySelector(".poster-img")) v.poster = d.v.poster;
    v.setAttribute("aria-label", d.v.title);
    v.src = d.v.file;
    v.addEventListener("play", () => doors.forEach((o) => { if (o !== d && o.video && !o.video.paused) o.video.pause(); }));
    const done = () => { if (!memory.watched(d.v.n)) { memory.setWatched(d.v.n); paintBadges(true); } };
    v.addEventListener("ended", done);
    v.addEventListener("timeupdate", () => { if (v.duration && v.currentTime / v.duration >= .9) done(); });
    v.addEventListener("error", () => {
      if (d.video !== v) return;
      buildPoster(d, inside, "Lost the connection. Tap to try again.");
      const b = inside.querySelector("button"); if (b) b.focus({ preventScroll: true });
      d.media = "unknown"; probe(d);
    });
    inside.innerHTML = ""; inside.appendChild(v); d.video = v;
    const p = v.play(); if (p && p.catch) p.catch(() => { /* controls are right there */ });
    v.focus({ preventScroll: true });
  }

  /* ------------------------------------------------------------------ *
   * The keypad
   * ------------------------------------------------------------------ */
  function buildKeypad(d, front) {
    const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "back", "0", "ok"];
    front.innerHTML = `<div class="sheet keypad" role="group" aria-label="Keypad"><div class="cutout" style="clip-path:${rough(d.i + 60, 2)}"></div>` +
      `<p class="ask">Enter the code from your last gift</p><p class="display"><span class="typed" aria-live="polite"></span></p><div class="keys">` +
      keys.map((k, i) => `<button type="button" data-k="${k}" style="--r:${f1(((i * 37) % 7 - 3) * .5)}deg" ${k === "back" ? 'aria-label="Delete"' : ""}>${k === "back" ? "&larr;" : k === "ok" ? "OK" : k}</button>`).join("") + `</div></div>`;
    let typed = "", byKeyboard = false;
    const pad = front.querySelector(".keypad"), out = front.querySelector(".typed"), disp = front.querySelector(".display");
    const show = () => { out.textContent = typed; disp.classList.toggle("empty", !typed); };
    const press = (k) => {
      if (k === "back") typed = typed.slice(0, -1);
      else if (k === "ok") { if (typed) { const t = typed; typed = ""; tryCode(t, d, pad); } }
      else if (typed.length < 4) typed += k;
      show();
    };
    show();
    pad.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) press(b.dataset.k); });
    pad.addEventListener("keydown", (e) => {
      if (/^\d$/.test(e.key)) { press(e.key); byKeyboard = true; e.preventDefault(); }
      else if (e.key === "Tab") byKeyboard = false;
      // after typing digits, Enter means OK, not "press the focused key again"
      else if (e.key === "Enter" && byKeyboard && typed) { press("ok"); e.preventDefault(); }
      else if (e.key === "Backspace") { press("back"); e.preventDefault(); }
    });
  }
  function tryCode(typed, d, pad) {
    if (typed === String(C.code)) {
      memory.setCode();
      say("...Fine. You may enter.");
      confetti();
      refresh(); greet();
      d.el.tabIndex = -1; d.el.focus({ preventScroll: true });
      scrollToDoor(doors.find((x) => x.v.needs_code), 0, true);
    } else {
      jolt(pad);
      if (typed === "33") say("Nice try. You know what you did.", "shake"); else say("Nope.");
    }
  }

  function confetti() {
    if (calm.matches) return;
    const c = document.createElement("canvas"); c.className = "confetti"; c.setAttribute("aria-hidden", "true");
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    c.width = W * dpr; c.height = H * dpr; document.body.appendChild(c);
    const x = c.getContext("2d"); x.scale(dpr, dpr);
    const cols = ["#1F9D55", "#2FBF71", "#FFD23F", "#F9B917", "#2566C9", "#4A90E2"];
    const bits = Array.from({ length: 170 }, (_, i) => {
      const side = i % 2, a = (side ? -110 - Math.random() * 45 : -70 + Math.random() * 45) * Math.PI / 180, v = 9 + Math.random() * 13;
      return { x: side ? W + 8 : -8, y: H * .72, vx: Math.cos(a) * v * Math.max(1, W / 700), vy: Math.sin(a) * v, w: 7 + Math.random() * 8, h: 5 + Math.random() * 8, r: Math.random() * 6, vr: (Math.random() - .5) * .3, p: Math.random() * 6, c: cols[i % cols.length] };
    });
    let last = performance.now(), age = 0;
    (function tick(t) {
      const k = Math.min(3, Math.max(0, (t - last) / 16.7)) || 1; last = t; age += k;
      x.clearRect(0, 0, W, H);
      bits.forEach((b) => {
        b.vy += .24 * k; b.vx *= Math.pow(.985, k); if (b.vy > 3.4) b.vy = 3.4;
        b.x += (b.vx + Math.sin(age / 14 + b.p) * .9) * k; b.y += b.vy * k; b.r += b.vr * k;
        x.save(); x.translate(b.x, b.y); x.rotate(b.r); x.scale(1, Math.cos(age / 9 + b.p));
        x.globalAlpha = Math.min(1, Math.max(0, (330 - age) / 50));
        x.fillStyle = "rgba(20,32,58,.18)"; x.fillRect(-b.w / 2 + 1, -b.h / 2 + 2, b.w, b.h);
        x.fillStyle = b.c; x.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); x.restore();
      });
      if (age < 330) requestAnimationFrame(tick); else c.remove();
    })(last);
  }

  /* ------------------------------------------------------------------ *
   * 33 talks
   * ------------------------------------------------------------------ */
  let toastTimer, lockedTurn = 0, heldTurn = 0, helloTurn = 0;
  function say(text, mood) {
    const t = $("toast");
    $("toast-text").textContent = text; $("live").textContent = ""; setTimeout(() => { $("live").textContent = text; }, 30);
    t.classList.add("up");
    $("toast-33").classList.remove("shake", "nod"); void t.offsetWidth; $("toast-33").classList.add(mood || "nod");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("up"), 2400 + text.length * 45);
  }
  function jolt(el) { el.classList.remove("jolt"); void el.offsetWidth; el.classList.add("jolt"); }
  function nextLockedLine(d) {
    const today = todayInZone(), lines = C.locked_lines.filter((l) => !l.only_on || l.only_on === today);
    return lines[lockedTurn++ % lines.length].text.replace(/\{day\}/g, weekday(d.v.unlock_date));
  }
  function greet() {
    const now = Date.now(), first = doors[0], today = todayInZone();
    const last = doors.filter((d) => !d.held).reduce((a, b) => (b.opensAt > a.opensAt ? b : a));
    const openDays = doors.filter((d) => now >= d.opensAt);
    let line;
    if (preview) line = "Oh. It's you. Go on, inspect the place.";
    else if (now < first.opensAt) line = today === first.v.unlock_date ? "You're up early. The door isn't. Six o'clock." : `You're early. I respect it. Still no. Come back ${weekday(first.v.unlock_date)} at 6:00 AM.`;
    else if (today === first.v.unlock_date) line = "There you are! Two doors are open. Start with mine. Obviously.";
    else if (now < last.opensAt) {
      const newest = openDays[openDays.length - 1];
      line = newest.v.unlock_date === today ? `${newest.v.number_label} is at the door. I have concerns.` : "Nobody new until 6:00 AM. I need my beauty sleep.";
    } else if (doors.some((d) => d.held)) line = last.v.unlock_date === today ? `${last.v.number_label} is at the door. I have concerns.` : "That's everyone I know about. The rest comes with Bradley.";
    else if (!memory.code) line = today === last.v.unlock_date ? "It's 40. Act natural." : "The list is full. Two doors still want a code.";
    else line = "Everybody's in. You're still 33 to me.";
    $("greeting").textContent = line;
  }

  /* ------------------------------------------------------------------ *
   * Keeping it all current
   * ------------------------------------------------------------------ */
  function newestDoor() {
    const now = Date.now(), open = doors.filter((d) => now >= d.opensAt);
    if (!open.length) return null;
    const when = Math.max(...open.map((d) => d.opensAt));
    const group = open.filter((d) => d.opensAt === when);
    return group.find((d) => !memory.watched(d.v.n) && !(d.v.needs_code && !memory.code)) ||
      group.find((d) => !memory.watched(d.v.n)) || group[group.length - 1];
  }
  let newest = null;
  function paintBadges(pop) {
    if (!newest || pop !== true) newest = newestDoor();
    const today = todayInZone();
    doors.forEach((d) => {
      d.el.classList.toggle("watched", memory.watched(d.v.n));
      d.el.classList.toggle("newest", d === newest);
      d.el.querySelector(".pennant").textContent = d === newest ? (d.v.unlock_date === today ? "Today!" : "Newest") : "";
    });
  }
  const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  function tickCount(now) {
    const box = $("count"), left = doors[0].opensAt - now;
    if (preview || left <= 0) { box.hidden = true; return; }
    if (!box.firstChild) {
      box.innerHTML = `<p>The door opens in</p><div role="timer">` + ["days", "hours", "min", "sec"].map((u, i) => `<span class="sheet tile" style="--r:${[-2, 1.5, -1, 2][i]}deg"><span class="cutout" style="clip-path:${rough(i + 90, 2)}"></span><b></b><small>${u}</small></span>`).join("") + `</div>`;
      box.hidden = false;
    }
    const s = Math.ceil(left / 1000), vals = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
    box.querySelectorAll("b").forEach((b, i) => setText(b, String(vals[i]).padStart(i ? 2 : 1, "0")));
    box.querySelector(".tile").hidden = !vals[0]; // no "0 days" on the last night
  }
  let stamp = "", openCount = -1;
  function refresh() {
    const now = Date.now();
    doors.forEach((d) => {
      setState(d, wanted(d, now));
      if (d.sign) setText(d.sign, "opens in " + untilWords(d.opensAt - now));
    });
    tickCount(now);
    // Redraw the crowd and the greeting only when something actually changed.
    const key = [preview, memory.code, todayInZone(), doors.filter((d) => preview || now >= d.opensAt).length].join();
    if (key !== stamp) {
      stamp = key;
      const count = doors.filter((d) => now >= d.opensAt).length;
      if (!preview && openCount >= 0 && count > openCount) say("Did you hear that? A door just opened. I'm against it.");
      openCount = count;
      drawScene(new Set(doors.filter((d) => preview || now >= d.opensAt).map((d) => d.v.n)));
      newest = null; paintBadges(); greet();
    }
  }

  /** The birthday song: a paper record that spins while it plays. */
  function buildSong() {
    const s = C.song, box = $("song");
    if (!s) return;
    const disc = Array.from({ length: 4 }, (_, i) => `<circle cx="60" cy="60" r="${52 - i * 7}" fill="none" stroke="#3A4C74" stroke-width="1.4"/>`).join("");
    box.innerHTML = `<div class="sheet song-card"><div class="cutout" style="clip-path:${rough(201, 2)}"></div>` +
      `<button class="record" type="button" aria-label="Play ${s.title}">${svg(120, 120, `<g class="disc"><circle cx="60" cy="60" r="58" fill="#1B2A49"/>${disc}<circle cx="60" cy="60" r="23" fill="#E4614A"/><path d="M60 41v7M60 72v7" stroke="#FFF8E9" stroke-width="4" stroke-linecap="round"/></g>`)}<span class="song-icon" aria-hidden="true"></span></button>` +
      `<div class="song-words"><h2>${s.title}</h2><p>${s.note}</p><div class="song-bar"><input type="range" min="0" max="1000" value="0" aria-label="Place in the song"><span class="song-time"></span></div></div><audio preload="none"></audio></div>`;
    box.hidden = false;
    const a = box.querySelector("audio"), b = box.querySelector(".record"), bar = box.querySelector("input"), time = box.querySelector(".song-time"); let dragging = false;
    const clock = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, "0")}`;
    const paint = () => { const on = !a.paused; box.classList.toggle("playing", on); b.setAttribute("aria-label", `${on ? "Pause" : "Play"} ${s.title}`); if (!dragging && a.duration) bar.value = a.currentTime / a.duration * 1000; time.textContent = a.currentTime ? clock(a.currentTime) : ""; };
    a.src = s.file;
    b.addEventListener("click", () => { if (a.paused) { const p = a.play(); if (p && p.catch) p.catch(() => say("The record skipped. Tap it again.")); } else a.pause(); });
    bar.addEventListener("input", () => { dragging = true; if (a.duration) time.textContent = clock(bar.value / 1000 * a.duration); });
    bar.addEventListener("change", () => { dragging = false; if (a.duration) a.currentTime = bar.value / 1000 * a.duration; });
    ["play", "pause", "ended", "timeupdate"].forEach((e) => a.addEventListener(e, paint));
    // one thing at a time: a video stops the song, and the song stops a video
    document.addEventListener("play", (e) => document.querySelectorAll("audio, video").forEach((m) => { if (m !== e.target && !m.paused) m.pause(); }), true);
  }

  function scrollToDoor(d, delay, jump) {
    if (!d) return;
    let touched = false;
    const cancel = () => { touched = true; };
    const evs = ["touchstart", "wheel", "keydown", "pointerdown"];
    evs.forEach((e) => addEventListener(e, cancel, { passive: true, once: true }));
    setTimeout(() => {
      evs.forEach((e) => removeEventListener(e, cancel));
      if (touched) return;
      const top = d.el.querySelector(".house").getBoundingClientRect().top + scrollY - 26;
      window.scrollTo({ top, behavior: jump || calm.matches ? "auto" : "smooth" });
    }, delay);
  }

  async function matches(text, hash) {
    if (!(window.crypto && crypto.subtle)) return false;
    try {
      const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, "0")).join("") === hash;
    } catch (e) { return false; }
  }
  async function isPreview() {
    const word = new URLSearchParams(location.search).get("peek");
    return !!word && matches(word, C.preview_hash);
  }

  /** The password for the whole page. Asked once, then this phone remembers. */
  async function gate() {
    if (preview || !C.password_hash || memory.data.pass === C.password_hash) return;
    const form = $("gate-form"), input = $("gate-word"), says = $("gate-say"); let tries = 0;
    $("gate-33").innerHTML = thirtyThree();
    $("gate-hint").textContent = C.password_hint;
    $("gate").classList.add("ask");
    await new Promise((done) => form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const word = input.value.replace(/[^a-z0-9]/gi, "").toUpperCase();
      if (!word) return input.focus();
      if (await matches("thirty-three:" + word, C.password_hash)) { memory.data.pass = C.password_hash; memory.save(); input.blur(); return done(); }
      says.textContent = C.password_wrong[tries++ % C.password_wrong.length];
      jolt(form); input.select();
    }));
    window.scrollTo(0, 0);
  }

  async function start() {
    preview = await isPreview();
    memory.load();
    await gate();
    document.body.classList.remove("gated");
    $("gate").remove();
    if (preview) document.body.insertAdjacentHTML("beforeend", `<div class="ribbon">PREVIEW</div>`);
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    drawLights();
    $("bouncer").innerHTML = thirtyThree();
    $("toast-33").innerHTML = thirtyThree({ body: false });
    buildStreet();
    buildSong();
    restOffscreen();
    refresh();
    document.documentElement.classList.add("ready");
    scrollToDoor(newest, calm.matches ? 600 : 2600);

    $("bouncer").addEventListener("click", () => { jolt($("bouncer")); say(C.hello_lines[helloTurn++ % C.hello_lines.length]); });
    $("allegedly").addEventListener("click", () => jolt($("allegedly")));
    setInterval(refresh, 1000);
    setInterval(recheck, 3 * MIN);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) { refresh(); recheck(); } });
    addEventListener("online", recheck);
  }
  start();
})();
