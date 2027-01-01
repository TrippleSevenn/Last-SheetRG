// Reads a printed staff schedule back from a scan or a photo, all in the browser: the picture
// is never sent anywhere. It finds the form in the picture, lines it up with the one this site
// prints, then compares every line with names drawn in the same letters. A name that isn't on
// the list is spelled out letter by letter. Lines it can't be sure of are handed back to check.
//   readSchedule(canvas, { staff, sup, today }) ->
//     { data, start, unsure: [{ id, guess, picture }] }, or null if it isn't a schedule
(() => {
  const { PAGE, FIELDS, sheet } = window.SCHEDULE, { width, clean } = window.DRAW, LETTERS = window.LETTERS;
  const K = 4, wait = () => new Promise(r => setTimeout(r)); // K: dots per point when reading.

  // ---- Pictures as darkness, 0 (paper) to 1 (ink). Any color of ink counts as dark.
  function darkness(canvas) {
    const { width: w, height: h } = canvas, px = canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    const low = new Uint8Array(w * h);
    for (let i = 0; i < low.length; i++) low[i] = Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
    // The paper's own brightness nearby, so shadows in a photo don't look like ink.
    const B = 40, gw = Math.ceil(w / B) + 1, gh = Math.ceil(h / B) + 1, paper = new Float32Array(gw * gh);
    for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
      const seen = new Uint32Array(256);
      let n = 0;
      for (let y = Math.max(0, gy * B - B); y < Math.min(h, gy * B + B); y += 3) for (let x = Math.max(0, gx * B - B); x < Math.min(w, gx * B + B); x += 3) { seen[low[y * w + x]]++; n++; }
      let v = 255, left = n * .2;
      while (v > 0 && (left -= seen[v]) > 0) v--;
      paper[gy * gw + gx] = Math.max(60, v);
    }
    const ink = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const fx = x / B, fy = y / B, ix = fx | 0, iy = fy | 0, a = fx - ix, b = fy - iy, k = iy * gw + ix;
      const p = (paper[k] * (1 - a) + paper[k + 1] * a) * (1 - b) + (paper[k + gw] * (1 - a) + paper[k + gw + 1] * a) * b;
      ink[y * w + x] = Math.min(1, Math.max(0, (p * .96 - low[y * w + x]) / (p * .8)));
    }
    return { w, h, ink };
  }
  // Softens like a scanner does.
  function soften({ w, h, ink }) {
    for (let pass = 0; pass < 2; pass++) for (const [step, count, lines, next] of [[1, w, h, w], [w, h, w, 1]]) for (let l = 0; l < lines; l++) {
      let at = l * next, before = ink[at];
      for (let i = 0; i < count; i++, at += step) {
        const now = ink[at], after = i + 1 < count ? ink[at + step] : now;
        ink[at] = before * .25 + now * .5 + after * .25;
        before = now;
      }
    }
    return { w, h, ink };
  }
  function paint(w, h, draw) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.fillStyle = "#000";
    draw(g);
    const px = g.getImageData(0, 0, w, h).data, ink = new Float32Array(w * h);
    for (let i = 0; i < ink.length; i++) ink[i] = px[i * 4 + 3] / 255;
    return soften({ w, h, ink });
  }
  const letter = (g, glyph, x, y, scale) => { g.setTransform(scale, 0, 0, scale, x, y); g.fill(new Path2D(glyph)); };

  // ---- Lining up: a 3x3 table that turns places on the form into places in the picture.
  function solve(rows, n) {
    for (let i = 0; i < n; i++) {
      let p = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(rows[r][i]) > Math.abs(rows[p][i])) p = r;
      [rows[i], rows[p]] = [rows[p], rows[i]];
      if (Math.abs(rows[i][i]) < 1e-12) return null;
      for (let r = 0; r < n; r++) if (r !== i) { const f = rows[r][i] / rows[i][i]; for (let c = i; c <= n; c++) rows[r][c] -= f * rows[i][c]; }
    }
    return rows.map((r, i) => r[n] / r[i]);
  }
  // pairs: [x, y on the form, x, y in the picture]. tilt: allow for a photo taken at an angle.
  function fit(pairs, tilt, big) {
    const n = tilt ? 8 : 6, m = Array.from({ length: n }, () => new Float64Array(n + 1));
    for (const [x, y, u, v] of pairs) {
      const a = x / PAGE[0], b = y / PAGE[0], U = u / big, V = v / big;
      for (const row of [[a, b, 1, 0, 0, 0, -a * U, -b * U, U], [0, 0, 0, a, b, 1, -a * V, -b * V, V]]) {
        const r = tilt ? row : [...row.slice(0, 6), row[8]];
        for (let i = 0; i < n; i++) for (let j = 0; j <= n; j++) m[i][j] += r[i] * r[j];
      }
    }
    const s = solve(m, n);
    if (!s) return null;
    const [a, b, c, d, e, f, g = 0, h = 0] = s, P = PAGE[0];
    return [a * big / P, b * big / P, c * big, d * big / P, e * big / P, f * big, g / P, h / P];
  }
  const place = ([a, b, c, d, e, f, g, h], x, y) => { const k = g * x + h * y + 1; return [(a * x + b * y + c) / k, (d * x + e * y + f) / k]; };
  // A piece of the form, cut out of the picture and straightened.
  function cut(pic, map, x0, y0, w, h, k = K) {
    const W = Math.round(w * k), H = Math.round(h * k), ink = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const [u, v] = place(map, x0 + (x + .5) / k, y0 + (y + .5) / k), a = u - .5, b = v - .5, i = Math.floor(a), j = Math.floor(b);
      if (i < 0 || j < 0 || i >= pic.w - 1 || j >= pic.h - 1) continue;
      const s = a - i, t = b - j, at = j * pic.w + i;
      ink[y * W + x] = (pic.ink[at] * (1 - s) + pic.ink[at + 1] * s) * (1 - t) + (pic.ink[at + pic.w] * (1 - s) + pic.ink[at + pic.w + 1] * s) * t;
    }
    return { w: W, h: H, ink };
  }
  // How alike two pieces are, 1 being the same, with b moved by dx, dy.
  // every: look at one dot in so many; b.only: the dots of b that count.
  function alike(a, b, dx, dy, every = 1) {
    let n = 0, sa = 0, sb = 0, aa = 0, bb = 0, ab = 0;
    for (let y = Math.max(0, dy); y < Math.min(a.h, b.h + dy); y += every) {
      const v = y - dy;
      for (let x = Math.max(0, dx); x < Math.min(a.w, b.w + dx); x += every) {
        const u = x - dx;
        if (b.only && !b.only(u, v)) continue;
        const p = a.ink[y * a.w + x], q = b.ink[v * b.w + u];
        n++; sa += p; sb += q; aa += p * p; bb += q * q; ab += p * q;
      }
    }
    const va = aa - sa * sa / n, vb = bb - sb * sb / n;
    return va * every * every > .5 && vb * every * every > .5 ? (ab - sa * sb / n) / Math.sqrt(va * vb) : 0;
  }
  function best(a, b, reach, step = 1, cx = 0, cy = 0, every = 1) {
    let top = { score: -1, dx: 0, dy: 0 };
    for (let dy = cy - reach; dy <= cy + reach; dy += step) for (let dx = cx - reach; dx <= cx + reach; dx += step) {
      const score = alike(a, b, dx, dy, every);
      if (score > top.score) top = { score, dx, dy };
    }
    return top;
  }

  // The header's double frame is the widest shape on the form; some scans join the whole table to it.
  const FRAME = [14.2, 38.9, 777.8, 77.3], TABLE = [14.2, 38.9, 777.8, 566.5];
  function shapes({ w, h, ink }) {
    const S = Math.max(1, Math.round(Math.max(w, h) / 1100)), W = Math.ceil(w / S), H = Math.ceil(h / S), on = new Uint8Array(W * H);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (ink[y * w + x] > .33) on[(y / S | 0) * W + (x / S | 0)] = 1;
    const found = [], todo = [];
    for (let s = 0; s < on.length; s++) {
      if (on[s] !== 1) continue;
      const q = [[Infinity], [-Infinity], [Infinity], [-Infinity]]; // Least and most of x+y, then of x-y.
      on[s] = 2; todo.push(s);
      while (todo.length) {
        const at = todo.pop(), x = at % W, y = at / W | 0;
        if (x + y < q[0][0]) q[0] = [x + y, x, y];
        if (x + y > q[1][0]) q[1] = [x + y, x, y];
        if (x - y < q[2][0]) q[2] = [x - y, x, y];
        if (x - y > q[3][0]) q[3] = [x - y, x, y];
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          const a = x + dx, b = y + dy;
          if (a >= 0 && b >= 0 && a < W && b < H && on[b * W + a] === 1) { on[b * W + a] = 2; todo.push(b * W + a); }
        }
      }
      // Corners in turn: top left, top right, bottom right, bottom left.
      const c = [q[0], q[3], q[1], q[2]].map(([, x, y]) => [(x + .5) * S, (y + .5) * S]), side = i => Math.hypot(c[i][0] - c[(i + 1) % 4][0], c[i][1] - c[(i + 1) % 4][1]);
      const a = (side(0) + side(2)) / 2, b = (side(1) + side(3)) / 2;
      if (Math.max(a, b) > Math.max(w, h) * .35) found.push({ c, a, b });
    }
    return found.sort((p, q) => Math.max(q.a, q.b) - Math.max(p.a, p.b)).slice(0, 6);
  }
  function guesses(pic) {
    const out = [], big = Math.max(pic.w, pic.h);
    const add = (c, [x0, y0, x1, y1], turn, tilt) => {
      const on = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
      const map = fit(on.map((p, i) => [...p, ...c[(i + turn) % 4]]), tilt, big);
      if (map) out.push(map);
    };
    for (const { c, a, b } of shapes(pic)) {
      const ratio = Math.max(a, b) / Math.max(1, Math.min(a, b)), wide = a > b ? [0, 2] : [1, 3];
      for (const turn of wide) {
        if (ratio > 9) { add(c, FRAME, turn, false); add(c, FRAME, turn, true); }
        if (ratio < 2.6) add(c, TABLE, turn, true);
      }
    }
    // Or the picture is just the page.
    const page = [[0, 0], [pic.w, 0], [pic.w, pic.h], [0, pic.h]];
    for (const turn of pic.w > pic.h ? [0, 2] : [1, 3]) add(page, [0, 0, ...PAGE], turn, false);
    return out;
  }

  // ---- What's printed on every schedule: 1 2 3 4 SUP in each tour, and the days.
  let marks;
  function landmarks() {
    if (marks) return marks;
    const { glyphs } = sheet({}, []), k = 2;
    const at = (x, y, w, h) => ({ x, y, w, h, look: paint(w * k, h * k, g => glyphs.forEach(q => { if (q.x > x - 30 && q.x < x + w && q.y > y - 16 && q.y < y + h + 16) letter(g, q.path, (q.x - x) * k, (q.y - y) * k, q.scale * k); })) });
    marks = [];
    for (const [id, f] of Object.entries(FIELDS)) if (f.s === 0) {
      // The names beside the numbers don't count.
      const m = { id: id.slice(0, -2), row: f.d, ...at(Math.round(f.x - 11), Math.round(f.y - 1), 24, 68) };
      m.look.only = (x, y) => x < 20 || y > 110;
      marks.push(m);
    }
    for (let w = 0; w < 2; w++) for (let d = 0; d < 7; d++) { const f = FIELDS[`${w}-${d}-0-0`]; marks.push({ row: d, ...at(Math.round(f.x - 111), Math.round(f.y), 40, 18) }); }
    return marks;
  }
  // Finds the landmarks near where they should be, a day further down at a time, and lines up on them.
  function lineUp(pic, map) {
    const all = landmarks(), k = 2, big = Math.max(pic.w, pic.h);
    let hits = [];
    const look = (m, reach) => {
      const around = cut(pic, map, m.x - reach, m.y - reach, m.w + reach * 2, m.h + reach * 2, k), r = reach * k;
      let top = best(around, m.look, r, 2, r, r, 2);
      top = best(around, m.look, 1, 1, top.dx, top.dy);
      const dx = (top.dx - r) / k, dy = (top.dy - r) / k;
      return { ...m, score: top.score, pair: [m.x + m.w / 2, m.y + m.h / 2, ...place(map, m.x + m.w / 2 + dx, m.y + m.h / 2 + dy)] };
    };
    const refit = tilt => {
      let pairs = hits.filter(h => h.score > .5).map(h => h.pair);
      for (let i = 0; i < 3 && pairs.length > 5; i++) {
        const next = fit(pairs, tilt, big);
        if (!next) return;
        map = next;
        const off = p => { const [u, v] = place(map, p[0], p[1]); return Math.hypot(u - p[2], v - p[3]); }, mid = pairs.map(off).sort((a, b) => a - b)[pairs.length >> 1];
        pairs = pairs.filter(p => off(p) < mid * 3 + big / 800);
      }
    };
    for (let d = 0; d < 7; d++) {
      hits = all.filter(m => m.row <= d && m.row >= d - 2).map(m => look(m, d ? 5 : 6)).concat(hits.filter(h => h.row < d - 2));
      if (!d && hits.filter(h => h.score > .45).length < 3) return { score: 0 };
      refit(d > 2);
    }
    for (const reach of [4, 2]) { hits = all.map(m => look(m, reach)); refit(true); }
    return { map, score: hits.reduce((n, h) => n + Math.max(0, h.score), 0) / hits.length };
  }

  // ---- Reading a line of letters.
  const ROOM = { up: 10.5, down: 3.5 }; // Above and below the foot of the letters, in points at size 11.
  function drawn(font, size, text, w, h, x0, foot) {
    let x = x0;
    return paint(w, h, g => { for (const c of text) { const [adv, path] = LETTERS[font][c]; if (path) letter(g, path, x, foot, size * K / 1000); x += adv * size * K / 1000; } });
  }
  const inkIn = ({ w, ink }, from) => ink.reduce((n, v, i) => n + (v > .4 && i % w > from ? v : 0), 0);
  // Spells out a line: the run of letters that, drawn side by side, looks most like the strip.
  function spell(strip, font, size, foot, letters, x0) {
    const { w, h, ink } = strip, END = w, cost = new Float64Array(END + 1).fill(Infinity), from = new Int32Array(END + 1), by = new Array(END + 1);
    const blank = new Float64Array(w + 1);
    for (let x = 0; x < w; x++) { let n = 0; for (let y = 0; y < h; y++) n += ink[y * w + x] ** 2; blank[x + 1] = blank[x] + n; }
    const shapes = letters.map(c => {
      const [adv, path] = LETTERS[font][c], wide = Math.max(2, Math.round(adv * size * K / 1000)), look = path && paint(wide + 4, h, g => letter(g, path, 2, foot, size * K / 1000));
      const fee = /[a-z ]/.test(c) ? .6 : /[A-Z,]/.test(c) ? 1 : /[0-9.@/:=-]/.test(c) ? 1.6 : 3;
      return { c, wide, look, fee: fee * K * K / 8 };
    });
    for (let x = 0; x <= Math.min(END, x0 * 2); x++) cost[x] = blank[x] + Math.abs(x - x0) * .3;
    for (let x = 0; x < END; x++) {
      if (cost[x] === Infinity) continue;
      for (const s of shapes) {
        if (x + s.wide > END || (s.c === " " && (!by[x] || by[x] === " "))) continue;
        const last = by[x] || " ", low = /[a-z]/.test(last);
        // Capitals and numbers don't turn up inside a name, nor a small letter at its start.
        let diff = cost[x] + s.fee + (low && /[A-Z0-9.]/.test(s.c) ? 4 : last === " " && /[a-z]/.test(s.c) ? 2 : 0);
        const limit = cost[Math.min(END, x + s.wide + 1)];
        if (!s.look) diff += blank[x + s.wide] - blank[x];
        else for (let y = 0; y < h && diff < limit + 40; y++) for (let i = 0; i < s.wide; i++) { const d = ink[y * w + x + i] - s.look.ink[y * s.look.w + i + 2]; diff += d * d; }
        for (const j of [-1, 0, 1]) {
          const to = x + s.wide + j, c = diff + Math.abs(j) * .4;
          if (to > x && to <= END && c < cost[to]) { cost[to] = c; from[to] = x; by[to] = s.c; }
        }
      }
    }
    let end = 0, least = Infinity;
    for (let x = 0; x <= END; x++) if (cost[x] + blank[w] - blank[x] < least) { least = cost[x] + blank[w] - blank[x]; end = x; }
    let text = "";
    for (let x = end; by[x]; x = from[x]) text = by[x] + text;
    return text.trim();
  }
  const ALPHABET = font => [..." ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,-'’@/&()=:+ñéáíóú"].filter(c => LETTERS[font][c]);
  // How many letters apart two words are.
  function apart(a, b) {
    let row = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = next; }
    return row[b.length];
  }

  const looks = new Map();
  function readLine(pic, map, f, names, shift) {
    const size = 11, pad = 3, x0 = f.x - pad + shift.x, y0 = f.foot - ROOM.up + shift.y, w = f.w + pad - 1.5, strip = cut(pic, map, x0, y0, w, ROOM.up + ROOM.down);
    if (inkIn(strip, pad * K) < 14) return { text: "", score: 1 };
    const foot = ROOM.up * K, cap = t => f.sup ? t.toUpperCase() : t;
    const draw = text => {
      const shown = clean(cap(text)).text, key = shown + strip.w;
      if (!looks.has(key)) looks.set(key, drawn("carlitoBold", Math.min(size, size * (f.w - 2) / width("carlitoBold", size, shown)), shown, strip.w, strip.h, pad * K, foot));
      return looks.get(key);
    };
    const near = text => ({ text, ...best(strip, draw(text), 4, 2, 0, 0, 2) });
    const judge = (text, { dx, dy } = near(text)) => ({ text, ...best(strip, draw(text), 1, 1, dx, dy) });
    const tries = [];
    for (const t of names.map(near).sort((a, b) => b.score - a.score).slice(0, 4)) {
      tries.push(judge(t.text, t));
      if (f.sup || t.score < .5) continue;
      // More after the name: on call, or a time like @6.
      const end = (pad + width("carlitoBold", size, t.text) + 1.5) * K;
      if (inkIn(strip, end) <= 20) continue;
      // Only the note itself is compared, or the name would drown it out.
      const after = ["OC", ...Array.from({ length: 12 }, (_, i) => `@${i + 1}`)].map(note => {
        const text = `${t.text} ${note}`;
        return { text, score: best(strip, { ...draw(text), only: x => x > end }, 2, 1, t.dx, t.dy).score };
      }).sort((a, b) => b.score - a.score);
      tries.push(judge(after[0].text, t));
    }
    // Ink where that name has none: a pen has been here.
    const extra = ({ text, dx, dy }) => {
      const look = draw(text);
      const clear = (x, y) => { for (let j = -2; j <= 2; j++) for (let i = -3; i <= 3; i++) if (look.ink[(y + j) * look.w + x + i] > .15) return false; return true; };
      let n = 0;
      for (let y = 5; y < strip.h - 5; y++) for (let x = pad * K; x < strip.w - 8; x++) if (strip.ink[y * strip.w + x] > .5 && clear(x - dx, y - dy)) n++;
      return n;
    };
    tries.sort((a, b) => b.score - a.score);
    const [one, two] = tries;
    if (one && one.score > .8 && !(two?.score > one.score - .04)) return { ...one, extra: extra(one) };
    // Not one of the names: spell it out, at the size a name of its length is printed.
    let found = one || { text: "", score: 0 };
    for (const s of [11, 9.5, 8]) {
      const raw = spell(strip, "carlitoBold", s, foot + (one?.score > .5 ? one.dy : 0), ALPHABET("carlitoBold"), pad * K);
      if (!raw) continue;
      const [, word, rest] = raw.match(/^(.*?)(\s*(?:@.*|OC))?$/), like = names.find(n => word.length > 3 && apart(n.toLowerCase(), word.toLowerCase()) <= (word.length > 6 ? 2 : 1));
      for (const text of new Set([raw, like && like + (rest ? " " + rest.trim() : "")].filter(Boolean))) {
        const t = judge(text);
        if (t.score > found.score + (text === raw ? .03 : 0)) found = t;
      }
      if (found.score > .8) break;
    }
    return { ...found, extra: found.text ? extra(found) : 0 };
  }

  // The dates: the two weeks whose days, written out, look most like the ones printed.
  function readStart(pic, map, shifts, today) {
    const strips = [], seen = new Map();
    for (let i = 0; i < 14; i++) {
      const f = FIELDS[`${i / 7 | 0}-${i % 7}-0-0`], s = shifts[`${i / 7 | 0}-${i % 7}-0`];
      strips.push(cut(pic, map, f.x - 12.6 - 53 + s.x, f.foot + .7 - 11 + s.y, 51, 15));
    }
    const score = (i, text) => {
      const key = i + text;
      if (!seen.has(key)) seen.set(key, best(strips[i], drawn("serifBold", 11.6, text, strips[i].w, strips[i].h, 3 * K, 11 * K), 4, 2, 0, 0, 2).score);
      return seen.get(key);
    };
    const tries = [], from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (today.getDay() + 1) % 7);
    for (let n = -78; n <= 78; n++) {
      let sum = 0;
      for (let i = 0; i < 14; i++) { const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + n * 7 + i); sum += score(i, `${d.getMonth() + 1}/${d.getDate()}/${String(d.getFullYear()).slice(2)}`); }
      tries.push({ date: new Date(from.getFullYear(), from.getMonth(), from.getDate() + n * 7), score: sum / 14 });
    }
    tries.sort((a, b) => b.score - a.score);
    const { date, score: top } = tries[0];
    return top > .5 && top > tries[1].score + .015 ? [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, "0")).join("-") : null;
  }

  // The line at the bottom.
  function readFoot(pic, map, names) {
    const known = t => names.find(n => apart(n.toLowerCase(), t.toLowerCase()) <= (t.length > 6 ? 2 : 1)) || t;
    // Long lines are printed smaller. Its first word tells the size and the place.
    const title = "PER-DIEMS:", around = cut(pic, map, 8, 560, 150, 30);
    let at = { score: 0 };
    for (const size of [9, 8.2, 7.4, 6.6, 6]) {
      const look = drawn("hankenBold", size, title, Math.ceil(width("hankenBold", size, title) * K) + 8, Math.round(size * 1.3 * K), 4, size * K);
      for (let dy = 0; dy < around.h - look.h; dy += 2) for (let dx = 0; dx < around.w - look.w; dx += 2) { const score = alike(around, look, dx, dy, 3); if (score > at.score) at = { score, dx, dy, size, look }; }
    }
    if (at.score < .4) return null;
    at = { ...at, ...best(around, at.look, 2, 1, at.dx, at.dy) };
    const { size } = at, x0 = 8 + at.dx / K, strip = cut(pic, map, x0, 560 + at.dy / K - .5, 784 - x0, size * 1.3 + 1);
    const text = spell(strip, "hankenBold", size, Math.round((size + .5) * K), ALPHABET("hankenBold"), 4);
    const m = text.match(/^.{6,14}?[:;.]\s*(.*?)[^a-z]*On\s*C.*?V[a-z0-9]{5,9}\s*[:;.]?\s*(.*)$/i);
    if (!m) return null;
    const list = t => t.split(/\s*[,.]\s*/).map(n => n.trim()).filter(n => n.length > 1).map(known).join(", ");
    return { per: list(m[1]), vac: list(m[2]) };
  }

  function photo(canvas, map, f) {
    const c = document.createElement("canvas"), k = 4, w = f.sup ? 96 : 92, x0 = f.sup ? f.x - 24 : f.x - 12, y0 = f.y - 5, h = 24;
    c.width = w * k; c.height = h * k;
    const from = canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height), g = c.getContext("2d"), out = g.createImageData(c.width, c.height);
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
      const [u, v] = place(map, x0 + x / k, y0 + y / k).map(Math.round), i = (y * c.width + x) * 4, j = (v * from.width + u) * 4, inside = u >= 0 && v >= 0 && u < from.width && v < from.height;
      for (let b = 0; b < 3; b++) out.data[i + b] = inside ? from.data[j + b] : 255;
      out.data[i + 3] = 255;
    }
    g.putImageData(out, 0, 0);
    return c.toDataURL("image/png");
  }

  window.readSchedule = async (canvas, { staff, sup, today = new Date() }) => {
    const pic = darkness(canvas);
    let found = { score: 0 };
    for (const map of guesses(pic)) {
      await wait();
      const now = lineUp(pic, map);
      if (now.score > found.score) found = now;
      if (found.score > .75) break;
    }
    if (found.score < .42) return null;
    const { map } = found, shifts = {}, data = {}, unsure = [];
    // Each tour's own small shift, from its 1 2 3 4 SUP.
    for (const m of landmarks()) if (m.id) {
      let r, top;
      for (r of [2, 6]) {
        top = best(cut(pic, map, m.x - r, m.y - r, m.w + r * 2, m.h + r * 2, 2), m.look, r * 2, 1, r * 2, r * 2, 2);
        if (top.score > .75) break;
      }
      shifts[m.id] = top.score > .5 ? { x: top.dx / 2 - r, y: top.dy / 2 - r } : { x: 0, y: 0 };
    }
    for (const [id, f] of Object.entries(FIELDS)) {
      if (f.s === 0 && f.t === 0) await wait();
      const line = readLine(pic, map, f, f.sup ? sup : staff, shifts[id.slice(0, -2)]), text = f.sup ? line.text.toUpperCase() : line.text;
      const known = (f.sup ? sup : staff).some(n => text.replace(/ (OC|@.*)$/, "").toLowerCase() === n.toLowerCase());
      if (text && line.score > .62) data[id] = text;
      // Times like @6 are easy to misread, so they're always shown.
      if (text && (!known || text.includes("@") || line.extra > 8) || line.score < .74) unsure.push({ id, guess: data[id] || "", score: line.score, picture: photo(canvas, map, f) });
    }
    await wait();
    const start = readStart(pic, map, shifts, today);
    await wait();
    const foot = readFoot(pic, map, staff);
    if (foot) for (const k of ["per", "vac"]) if (foot[k]) data[k] = foot[k];
    return { data, start, unsure, foot: !!foot, score: found.score };
  };
})();
