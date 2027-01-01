// The two-week staff schedule as printed: where everything goes and what is written
// there. The page's picture, the printout and the blank PDF (tools/staff-schedule.js)
// all come from here. Points from the top left of a letter page on its side.
((root) => {
  const { width, clean } = root.DRAW, WORDS = root.SCHEDULE_WORDS;
  const PAGE = [792, 612], LEFT = 16, TOP = 40.7, HEAD = 34.8, DAY = 46, DATE = 55, TOUR = 93, WEEK = DAY + DATE + TOUR * 3;
  const BLUE = "#0a66b7", RED = "#c42a12", GREEN = "#17833a", LINE = "#dcc3d6", FRAME = "#1c86d1";
  const DAYS = ["SAT", "SUN", "MON", "TUES", "WED", "THUR", "FRI"], TOURS = ["Tour I, 8am-4pm", "Tour II, 4pm-12am", "Tour III, 12am-8am"];
  const SLOTS = 5, STEP = 13.34; // Four staff, then the supervisor.
  const rowY = d => TOP + HEAD + (d ? 78.2 + (d - 1) * 68.8 : 0), rowH = d => d ? 68.8 : 78.2;
  // Every name that can be typed in: "week-day-tour-slot" -> its place.
  const FIELDS = {};
  for (let w = 0; w < 2; w++) DAYS.forEach((_, d) => TOURS.forEach((_, t) => {
    for (let s = 0; s < SLOTS; s++) {
      const x = LEFT + w * WEEK + DAY + DATE + t * TOUR, sup = s === 4, pad = sup ? 25 : 12.6;
      FIELDS[`${w}-${d}-${t}-${s}`] = { week: w, d, t, s, sup, x: x + pad, y: rowY(d) + 1.6 + s * STEP, w: TOUR - pad - 1, h: STEP, foot: rowY(d) + 12.2 + s * STEP, max: 40 };
    }
  }));
  const FOOT = { per: { label: "Per-diems", max: 200 }, vac: { label: "Vacation", max: 120 } };

  // The printed words, which can be retyped too: id -> what it says until then, its lettering,
  // its places on the page and, for headings, how far its letters stand below its top. A column
  // heading is the same in both weeks; days, dates, numbers and SUP are changed one at a time.
  const WORDING = {}, both = (x, y, w, h) => [0, 1].map(k => ({ x: LEFT + k * WEEK + x, y: TOP + y, w, h }));
  const heading = (id, text, places, base) => WORDING[id] = { text, font: "heading", places, base, max: 24 };
  heading("DAY", "DAY", both(4, 4, DAY - 5, 14), 8.6);
  heading("DATE", "DATE", both(DAY + 3, 4, DATE - 4, 14), 7.9);
  TOURS.forEach((_, t) => {
    const x = DAY + DATE + t * TOUR + 2;
    heading(`T${t + 1}`, ["TOUR I", "TOUR II", "TOUR III"][t], both(x, 4, TOUR - 4, 14), 8);
    heading(`H${t + 1}`, ["8AM-4PM", "4PM-12AM", "12AM-8AM"][t], both(x, 19, TOUR - 4, 14), [9.7, 8.1, 9.7][t]);
  });
  for (let i = 0; i < 14; i++) {
    const d = i % 7, x = LEFT + (i / 7 | 0) * WEEK, y = rowY(d) + 3;
    heading(`day-${i}`, DAYS[d], [{ x: x + 4, y, w: DAY - 5, h: 14 }], d === 4 ? 9.4 : 8);
    WORDING[`date-${i}`] = { text: "", font: "serifBold", places: [{ x: x + DAY + 3, y, w: DATE - 4, h: 14 }], max: 24 };
  }
  for (const [id, f] of Object.entries(FIELDS)) WORDING[`n-${id}`] = { text: f.sup ? "SUP" : String(f.s + 1), font: "carlitoBold", places: [{ x: f.x - (f.sup ? 22 : 9.6), y: f.y, w: f.sup ? 21.5 : 9.4, h: f.h }], max: 8 };
  Object.assign(WORDING, { "per-l": { text: "PER-DIEMS:", font: "hankenBold", max: 30 }, "oc-l": { text: "On Call=OC/", font: "hankenBold", max: 40 }, "vac-l": { text: "Vacation:", font: "hankenBold", max: 30 } });

  // What to draw. data: field or wording id -> text; dates: the 14 days, already written out.
  function sheet(data = {}, dates = []) {
    const boxes = [], text = [], words = [];
    const said = id => clean(WORDING[id].font === "heading" ? data[id].toUpperCase() : data[id], WORDING[id].font).text.replace(/\n/g, " ");
    const wording = id => data[id] === undefined ? WORDING[id].text : said(id);
    const put = (font, size, words, x, y, color, room) => words && text.push({ font, size: Math.min(size, size * room / width(font, size, words)), text: words, x, y, color });
    // Headings as traced from the paper, until they're retyped.
    const word = (id, x, y, room, path = id) => {
      const now = wording(id);
      if (now === WORDING[id].text) words.push({ x, y, scale: 1, path: WORDS[path], color: BLUE });
      else put("heading", 11, now, x, y + WORDING[id].base, BLUE, room);
    };
    const box = (x, y, w, h, line = LINE, thick = .6) => boxes.push({ x, y, w, h, line, thick });
    for (let w = 0; w < 2; w++) {
      const x = LEFT + w * WEEK, tours = x + DAY + DATE;
      box(x, TOP, DAY, HEAD); box(x + DAY, TOP, DATE, HEAD);
      word("DAY", x + 6, TOP + 5.2, DAY - 8); word("DATE", x + DAY + 5, TOP + 6.8, DATE - 7);
      TOURS.forEach((_, t) => {
        box(tours + t * TOUR, TOP, TOUR, HEAD);
        word(`T${t + 1}`, tours + t * TOUR + 4, TOP + 6.8, TOUR - 6);
        word(`H${t + 1}`, tours + t * TOUR + 4, TOP + [20.6, 22.2, 20.6][t], TOUR - 6);
      });
      DAYS.forEach((id, d) => {
        const y = rowY(d), h = rowH(d), i = w * 7 + d;
        box(x, y, DAY, h); box(x + DAY, y, DATE, h);
        TOURS.forEach((_, t) => box(tours + t * TOUR, y, TOUR, h));
        word(`day-${i}`, x + 6, y + (id === "WED" ? 4.2 : 6), DAY - 8, id);
        put("serifBold", 11.6, data[`date-${i}`] === undefined ? dates[i] : said(`date-${i}`), x + DAY + 5, y + 12.9, BLUE, DATE - 6);
      });
    }
    // The heading's blue double frame.
    box(LEFT, TOP, WEEK * 2, HEAD, FRAME, 1); box(LEFT - 1.8, TOP - 1.8, WEEK * 2 + 3.6, HEAD + 3.6, FRAME, 1);

    for (const [id, f] of Object.entries(FIELDS)) {
      const name = clean(data[id] || "").text.replace(/\n/g, " "), color = f.sup ? RED : BLUE, font = "carlitoBold";
      put(font, 11, wording(`n-${id}`), f.x - (f.sup ? 21 : 8.3), f.foot, color, f.sup ? 19.5 : 7);
      if (!name) continue;
      const shown = f.sup ? clean(name.toUpperCase()).text : name;
      const size = Math.min(11, 11 * (f.w - 2) / width(font, 11, shown));
      // "OC", on call, is always red, as it is in the line at the bottom.
      let x = f.x;
      for (const part of shown.split(/(\bOC\b)/)) {
        text.push({ font, size, text: part, x, y: f.foot, color: part === "OC" ? RED : color });
        x += width(font, size, part);
      }
    }

    // The line at the bottom, with room to write by hand where nothing's typed.
    const [per, vac] = ["per", "vac"].map(id => clean(data[id] || "", "hankenBold").text.replace(/\n/g, " "));
    const parts = [[wording("per-l") + " " + per + "/", BLUE], [wording("oc-l") + " ", RED], [wording("vac-l") + " " + vac, GREEN]];
    const font = "hankenBold", full = parts.reduce((n, [t]) => n + width(font, 9, t), 0), size = Math.min(9, 9 * (WEEK * 2) / full);
    let x = Math.min(75, LEFT + WEEK * 2 - full * size / 9);
    parts.forEach(([t, color], i) => {
      if (i === 0 && !per) t = wording("per-l");
      if (i === 1 && !per) x = 345;
      text.push({ font, size, text: t, x, y: 578.5, color });
      x += width(font, size, t);
    });
    return { boxes, glyphs: [...words, ...root.DRAW.glyphs(text)] };
  }
  // keep: what's on it, carried inside the file so it can be uploaded again.
  const pdf = (PDFLib, sheet, copies = 1, keep) => root.DRAW.pdf(PDFLib, sheet, copies, { page: PAGE, title: "Staff Schedule", keep: keep && "schedule:" + JSON.stringify(keep) });
  root.SCHEDULE = { PAGE, DAYS, TOURS, FIELDS, FOOT, WORDING, sheet, pdf };
})(globalThis.window || globalThis);
