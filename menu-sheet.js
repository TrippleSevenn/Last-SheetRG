// The weekly menu as printed: where everything goes and what is written there.
// The page's picture, the printout and the blank PDF (tools/weekly-menu.js) all
// come from here. Points from the top left of a letter page on its side.
((root) => {
  const LETTERS = root.LETTERS;
  const PAGE = [792, 612], LEFT = 24, TOP = 106, HEAD = 24, SIDE = 74, COL = 96;
  const DAYS = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];
  const ROWS = [
    { id: "breakfast", name: "Breakfast", h: 100, dark: "#1f63b5", pale: "#d3f1f6" },
    { id: "lunch", name: "Lunch", h: 100, dark: "#2f8a3c", pale: "#def2da" },
    { id: "dinner", name: "Dinner", h: 100, dark: "#0a7fd0", pale: "#d3f1f6" },
    { id: "snack", name: "Snack", h: 58, dark: "#c01f8c", pale: "#eedff5" },
    { id: "notes", name: "Notes", h: 86, dark: "#d9650b", pale: "#fde5cd" },
  ];
  // Every place that can be typed in: id -> box, largest letter size, alignment.
  const FIELDS = {
    title: { label: "Name at the top", x: 290, y: 26, w: 212, h: 30, size: 22, max: 40 },
    weekOf: { label: "Week of", x: 634, y: 28, w: 134, h: 20, size: 13, left: true, max: 40 },
    year: { label: "Year", x: 634, y: 52, w: 134, h: 20, size: 13, left: true, max: 12 },
    range: { label: "Dates under the title", x: LEFT, y: 74, w: 330, h: 22, size: 14, left: true, max: 60 },
  };
  DAYS.forEach((d, i) => FIELDS[`date-${i}`] = { label: `Date for ${d}`, day: i, x: LEFT + SIDE + i * COL + 46, y: TOP, w: COL - 46, h: HEAD, size: 13, left: true, max: 8 });
  let y = TOP + HEAD;
  for (const row of ROWS) {
    row.y = y;
    DAYS.forEach((d, i) => FIELDS[`${row.id}-${i}`] = { label: `${row.name}, ${d}`, row, day: i, x: LEFT + SIDE + i * COL, y, w: COL, h: row.h, size: 11.5, pad: 5, max: 160 });
    y += row.h;
  }

  const width = (font, size, text) => [...text].reduce((w, c) => w + LETTERS[font][c][0], 0) * size / 1000;
  // Text in letters the menu's font has; bad lists what can't be printed.
  function clean(text) {
    const bad = [], has = c => LETTERS.carlitoBold[c];
    const out = [...text.normalize("NFC").replace(/\t/g, " ")].map(c => {
      if (c === "\n" || has(c)) return c;
      const plain = c.normalize("NFD")[0];
      if (has(plain)) return plain;
      bad.push(c);
      return "";
    }).join("");
    return { text: out.split("\n").map(l => l.trim().replace(/ +/g, " ")).join("\n").trim(), bad };
  }
  function wrap(text, size, room) {
    const lines = [];
    for (const part of text.split("\n")) {
      let line = "";
      for (const word of part.split(" ")) {
        const next = line ? line + " " + word : word;
        if (line && width("carlitoBold", size, next) > room) { lines.push(line); line = word; } else line = next;
      }
      lines.push(line);
    }
    return lines;
  }
  // Wraps to the box, with smaller letters if that's what it takes to fit.
  function layout(f, text) {
    const pad = f.pad || 0, room = f.w - pad * 2;
    for (let size = f.size; ; size -= .25) {
      const lines = f.row ? wrap(text, size, room) : [text.replace(/\n/g, " ")];
      const fits = lines.length * size * 1.18 <= f.h - pad * 2 && lines.every(l => width("carlitoBold", size, l) <= room);
      if (!fits && size > 2) continue;
      const step = size * 1.18, first = f.y + (f.h - lines.length * step) / 2 + size * .9;
      return lines.map((l, i) => ({ font: "carlitoBold", size, text: l, y: first + i * step, x: f.left ? f.x + pad : f.x + (f.w - width("carlitoBold", size, l)) / 2 }));
    }
  }
  // What to draw. data: field id -> text; red: ids of notes to print in red.
  function sheet(data = {}, red = []) {
    const boxes = [], text = [];
    const say = (t, x, y, size, color = "#111111", font = "carlitoBold") => text.push({ font, size, text: t, x, y, color });
    say("WEEKLY MENU", LEFT - 2, 60, 38, "#e87511", "hankenThin");
    for (const [t, y] of [["WEEK OF:", 42.6], ["YEAR:", 66.6]]) say(t, 628 - width("carlitoBold", 13, t), y, 13);
    boxes.push({ x: LEFT, y: TOP, w: SIDE, h: HEAD, fill: "#ffffff" });
    DAYS.forEach((d, i) => {
      const x = LEFT + SIDE + i * COL, date = clean(data[`date-${i}`] || "").text, t = d.toUpperCase();
      boxes.push({ x, y: TOP, w: COL, h: HEAD, fill: "#ffffff" });
      // The day sits in the middle on its own, or beside its date.
      say(t, date ? x + 42 - width("carlitoBold", 13, t) : x + (COL - width("carlitoBold", 13, t)) / 2, TOP + 16.4, 13);
    });
    for (const r of ROWS) {
      const t = r.name.toUpperCase();
      boxes.push({ x: LEFT, y: r.y, w: SIDE, h: r.h, fill: r.dark });
      say(t, LEFT + (SIDE - width("carlitoBold", 12.5, t)) / 2, r.y + r.h / 2 + 4, 12.5, "#ffffff");
      DAYS.forEach((_, i) => boxes.push({ x: LEFT + SIDE + i * COL, y: r.y, w: COL, h: r.h, fill: r.pale }));
    }
    for (const [id, f] of Object.entries(FIELDS)) {
      const t = clean(data[id] || "").text;
      if (t) text.push(...layout(f, t).map(l => ({ ...l, color: red.includes(id) ? "#d01818" : "#111111" })));
    }
    const glyphs = text.flatMap(({ font, size, text, x, y, color }) => [...text].map(c => {
      const [w, path] = LETTERS[font][c], at = x;
      x += w * size / 1000;
      return { x: at, y, scale: size / 1000, path, color };
    })).filter(g => g.path);
    return { boxes, glyphs };
  }
  const svg = ({ boxes, glyphs }) => boxes.map(b => `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="${b.fill}" stroke="#444" stroke-width=".6"/>`).join("") +
    glyphs.map(g => `<path transform="translate(${g.x.toFixed(2)} ${g.y.toFixed(2)}) scale(${g.scale})" fill="${g.color}" d="${g.path}"/>`).join("");
  async function pdf(PDFLib, { boxes, glyphs }, copies = 1) {
    const { PDFDocument, Duplex, rgb } = PDFLib;
    const rgbOf = h => rgb(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));
    const one = await PDFDocument.create(), page = one.addPage(PAGE);
    for (const b of boxes) page.drawRectangle({ x: b.x, y: PAGE[1] - b.y - b.h, width: b.w, height: b.h, color: rgbOf(b.fill), borderColor: rgb(.27, .27, .27), borderWidth: .6 });
    for (const g of glyphs) page.drawSvgPath(g.path, { x: g.x, y: PAGE[1] - g.y, scale: g.scale, color: rgbOf(g.color), borderWidth: 0 });
    const out = await PDFDocument.create();
    const from = await PDFDocument.load(await one.save());
    (await out.copyPages(from, Array(copies).fill(0))).forEach(p => out.addPage(p));
    out.setTitle("Weekly Menu");
    out.catalog.getOrCreateViewerPreferences().setDuplex(Duplex.Simplex);
    return out.save();
  }
  root.MENU = { PAGE, DAYS, ROWS, FIELDS, clean, sheet, svg, pdf };
})(globalThis.window || globalThis);
