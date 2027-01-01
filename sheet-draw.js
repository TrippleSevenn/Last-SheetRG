// Shared by the weekly menu and the staff schedule: turning words into letter
// outlines, then into the picture on the page and the PDF that prints.
((root) => {
  const LETTERS = root.LETTERS;
  const width = (font, size, text) => [...text].reduce((w, c) => w + LETTERS[font][c][0], 0) * size / 1000;
  // Text in letters the font has; bad lists what can't be printed.
  function clean(text, font = "carlitoBold") {
    const bad = [], has = c => LETTERS[font][c];
    const out = [...text.normalize("NFC").replace(/\t/g, " ")].map(c => {
      if (c === "\n" || has(c)) return c;
      const plain = c.normalize("NFD")[0];
      if (has(plain)) return plain;
      bad.push(c);
      return "";
    }).join("");
    return { text: out.split("\n").map(l => l.trim().replace(/ +/g, " ")).join("\n").trim(), bad };
  }
  // text: [{ font, size, text, x, y, color }] with y at the foot of the letters.
  const glyphs = text => text.flatMap(({ font, size, text, x, y, color }) => [...text].map(c => {
    const [w, path] = LETTERS[font][c], at = x;
    x += w * size / 1000;
    return { x: at, y, scale: size / 1000, path, color };
  })).filter(g => g.path);
  // A sheet is { boxes, glyphs }. Boxes: x, y, w, h, fill (or none), line (color), thick.
  const svg = ({ boxes, glyphs }) => boxes.map(b => `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="${b.fill || "none"}" stroke="${b.line || "#444444"}" stroke-width="${b.thick || .6}"/>`).join("") +
    glyphs.map(g => `<path transform="translate(${g.x.toFixed(2)} ${g.y.toFixed(2)}) scale(${g.scale})" fill="${g.color}" d="${g.path}"/>`).join("");
  async function pdf(PDFLib, { boxes, glyphs }, copies, { page: size, title, keep }) {
    const { PDFDocument, Duplex, rgb } = PDFLib;
    const rgbOf = h => rgb(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));
    const one = await PDFDocument.create(), page = one.addPage(size);
    for (const b of boxes) page.drawRectangle({ x: b.x, y: size[1] - b.y - b.h, width: b.w, height: b.h, color: b.fill && rgbOf(b.fill), borderColor: rgbOf(b.line || "#444444"), borderWidth: b.thick || .6 });
    for (const g of glyphs) page.drawSvgPath(g.path, { x: g.x, y: size[1] - g.y, scale: g.scale, color: rgbOf(g.color), borderWidth: 0 });
    const out = await PDFDocument.create();
    const from = await PDFDocument.load(await one.save());
    (await out.copyPages(from, Array(copies).fill(0))).forEach(p => out.addPage(p));
    out.setTitle(title);
    if (keep) out.setKeywords([keep]);
    out.catalog.getOrCreateViewerPreferences().setDuplex(Duplex.Simplex);
    return out.save();
  }
  root.DRAW = { width, clean, glyphs, svg, pdf };
})(globalThis.window || globalThis);
