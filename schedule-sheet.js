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

  // What to draw. data: field id -> text; dates: the 14 days, already written out.
  function sheet(data = {}, dates = []) {
    const boxes = [], text = [], words = [];
    const word = (id, x, y) => words.push({ x, y, scale: 1, path: WORDS[id], color: BLUE });
    const box = (x, y, w, h, line = LINE, thick = .6) => boxes.push({ x, y, w, h, line, thick });
    for (let w = 0; w < 2; w++) {
      const x = LEFT + w * WEEK, tours = x + DAY + DATE;
      box(x, TOP, DAY, HEAD); box(x + DAY, TOP, DATE, HEAD);
      word("DAY", x + 6, TOP + 5.2); word("DATE", x + DAY + 5, TOP + 6.8);
      TOURS.forEach((_, t) => {
        box(tours + t * TOUR, TOP, TOUR, HEAD);
        word(`T${t + 1}`, tours + t * TOUR + 4, TOP + 6.8);
        word(`H${t + 1}`, tours + t * TOUR + 4, TOP + [20.6, 22.2, 20.6][t]);
      });
      DAYS.forEach((id, d) => {
        const y = rowY(d), h = rowH(d), date = dates[w * 7 + d];
        box(x, y, DAY, h); box(x + DAY, y, DATE, h);
        TOURS.forEach((_, t) => box(tours + t * TOUR, y, TOUR, h));
        word(id, x + 6, y + (id === "WED" ? 4.2 : 6));
        if (date) text.push({ font: "serifBold", size: 11.6, text: date, x: x + DAY + 5, y: y + 12.9, color: BLUE });
      });
    }
    // The heading's blue double frame.
    box(LEFT, TOP, WEEK * 2, HEAD, FRAME, 1); box(LEFT - 1.8, TOP - 1.8, WEEK * 2 + 3.6, HEAD + 3.6, FRAME, 1);

    for (const [id, f] of Object.entries(FIELDS)) {
      const name = clean(data[id] || "").text.replace(/\n/g, " "), color = f.sup ? RED : BLUE, font = "carlitoBold";
      text.push({ font, size: 11, text: f.sup ? "SUP" : String(f.s + 1), x: f.x - (f.sup ? 21 : 8.3), y: f.foot, color });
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
    const parts = [["PER-DIEMS: " + per + "/", BLUE], ["On Call=OC/ ", RED], ["Vacation: " + vac, GREEN]];
    const font = "hankenBold", full = parts.reduce((n, [t]) => n + width(font, 9, t), 0), size = Math.min(9, 9 * (WEEK * 2) / full);
    let x = Math.min(75, LEFT + WEEK * 2 - full * size / 9);
    parts.forEach(([t, color], i) => {
      if (i === 0 && !per) t = "PER-DIEMS:";
      if (i === 1 && !per) x = 345;
      text.push({ font, size, text: t, x, y: 578.5, color });
      x += width(font, size, t);
    });
    return { boxes, glyphs: [...words, ...root.DRAW.glyphs(text)] };
  }
  const pdf = (PDFLib, sheet, copies = 1) => root.DRAW.pdf(PDFLib, sheet, copies, { page: PAGE, title: "Staff Schedule" });
  root.SCHEDULE = { PAGE, DAYS, TOURS, FIELDS, FOOT, sheet, pdf };
})(globalThis.window || globalThis);
