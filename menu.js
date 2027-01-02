// The Weekly Menu page: type on the menu, then print it. settings.js says where what's typed
// is saved: online for everyone (database.js, "shared" here), or in this browser only, until
// Clear is clicked or its timer runs out (keep.js).
(() => {
  const shared = globalThis.SAVE_IN === "database";
  let doc, openWeek; // Only when shared.
  const $ = s => document.querySelector(s), { PAGE, DAYS, ROWS, FIELDS, sheet, pdf } = window.MENU, { clean, svg } = window.DRAW;
  const fields = $("#fields"), pic = $("#menu-pic"), days = $("#days");
  const FOODS = window.FOODS, WITH = window.WITH_MEALS, JUICE = WITH.breakfast;
  let data = { title: "NEW VIEW" }, red = [], day = 0, week = "", ready = false;
  const pct = (n, i) => (n / PAGE[i] * 100).toFixed(3) + "%";
  pic.setAttribute("viewBox", `0 0 ${PAGE.join(" ")}`);
  fields.innerHTML = Object.entries(FIELDS).map(([id, f]) => {
    const date = id.startsWith("date-"), name = f.row ? f.row.name : f.label;
    return `<div class="box-in empty${f.left ? " left" : ""}${date ? " date" : ""}${f.row ? "" : " short"}" data-box="${id}"
      style="--x:${pct(f.x, 0)};--y:${pct(f.y, 1)};--w:${pct(f.w, 0)};--h:${pct(f.h, 1)}${f.row ? `;--dark:${f.row.dark};--pale:${f.row.pale}` : ""}">
      <span>${name}</span><textarea data-id="${id}" aria-label="${f.label}" maxlength="${f.max}" rows="1" autocomplete="off" spellcheck="${!!f.row}" enterkeyhint="next" placeholder="${f.row ? f.row.id === "notes" ? "Note" : "Type food" : ""}"></textarea>
      ${f.row?.id === "notes" ? `<button type="button" class="red" data-red="${id}" aria-pressed="false" aria-label="${f.label}: print in red">Red</button>` : ""}</div>`;
  }).join("");
  const input = id => fields.querySelector(`[data-id="${id}"]`);

  function draw() {
    pic.innerHTML = svg(sheet(data, red));
    for (const box of fields.children) {
      const id = box.dataset.box, f = FIELDS[id];
      box.classList.toggle("empty", !(data[id] || "").trim());
      box.classList.toggle("red-on", red.includes(id));
      box.classList.toggle("away", f.day !== undefined && f.day !== day);
      box.querySelector(".red")?.setAttribute("aria-pressed", red.includes(id));
    }
    days.innerHTML = DAYS.map((d, i) => `<button type="button" data-day="${i}" aria-pressed="${i === day}">${d}<small></small></button>`).join("");
    days.querySelectorAll("small").forEach((el, i) => el.textContent = data[`date-${i}`] || "");
    const bad = [...new Set(Object.values(data).flatMap(t => clean(t).bad))];
    $("#menu-note").textContent = bad.length ? `The menu can't print: ${bad.join(" ")}` : "";
    document.querySelectorAll("[data-week]").forEach(b => b.setAttribute("aria-pressed", week === iso(satOf(b.dataset.week))));
    remember();
  }
  // Puts data back into the boxes after something other than typing changed it. typing: leaves
  // the box that's being typed in alone.
  function fill(typing) {
    fields.querySelectorAll("textarea").forEach(t => { if (!typing || t !== document.activeElement) t.value = data[t.dataset.id] || ""; });
    draw();
  }
  // Saves the menu as it's typed. Storage can be turned off: then it's just not kept.
  const KEY = "weekly-menu";
  function remember() {
    if (!ready) return;
    if (shared) return doc.changed();
    const all = { data, red, day, week, qty: bar.copies, ...timer.saved() };
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch {}
  }
  const typed = () => Object.keys(data).some(id => FIELDS[id]?.row && data[id].trim());
  function recall() {
    let old;
    try { old = JSON.parse(localStorage.getItem(KEY)); } catch {}
    old = timer.take(old);
    ({ data, red, day, week } = old?.data ? old : { data: { title: "NEW VIEW" }, red: [], day: 0, week: "" });
    bar.copies = old?.qty || 1;
    // With no food typed yet, an old week is no use: start on this one.
    if (!week || (!typed() && week < iso(satOf(0)))) return setWeek(satOf(0));
    $("#start").value = week;
    fill();
  }

  // Menu weeks run Saturday to Friday: any date picks the week it falls in. Shared, each week
  // is a menu of its own, so it opens that one.
  function setWeek(date) {
    if (shared) return void openWeek(date);
    writeWeek(date);
    fill();
  }
  function writeWeek(date) {
    const at = i => new Date(date.getFullYear(), date.getMonth(), date.getDate() - (date.getDay() + 1) % 7 + i);
    const long = d => `${d.toLocaleDateString("en-US", { month: "long" })} ${d.getDate()}${[11, 12, 13].includes(d.getDate()) ? "th" : ["th", "st", "nd", "rd"][d.getDate() % 10] || "th"}`;
    const short = d => `${d.getMonth() + 1}/${d.getDate()}`, a = at(0), b = at(6), split = a.getFullYear() !== b.getFullYear();
    DAYS.forEach((_, i) => data[`date-${i}`] = short(at(i)));
    data.range = `${long(a)}${split ? `, ${a.getFullYear()}` : ""} - ${long(b)}, ${b.getFullYear()}`;
    data.weekOf = short(a);
    data.year = split ? `${a.getFullYear()} - ${b.getFullYear()}` : String(a.getFullYear());
    week = iso(a);
    $("#start").value = week;
  }
  const iso = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-");
  // The Saturday that starts this week (0) or next week (1).
  const satOf = n => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 1) % 7 + 7 * n); };
  $(".week").addEventListener("click", e => {
    const b = e.target.closest("[data-week]");
    if (b) setWeek(satOf(b.dataset.week));
  });
  $("#start").addEventListener("change", e => {
    const [y, m, d] = e.target.value.split("-").map(Number);
    if (y > 1999) setWeek(new Date(y, m - 1, d));
  });
  $("#juice").addEventListener("click", () => {
    for (const row of ["breakfast", "lunch"]) DAYS.forEach((_, i) => {
      const id = `${row}-${i}`, t = (data[id] || "").trim();
      if (!t.toLowerCase().includes(JUICE)) data[id] = t ? `${t}\n${JUICE}` : JUICE;
    });
    fill();
    toast("Added to every breakfast and lunch.");
  });

  // A box with only the fruit and juice line opens with the cursor on a new line
  // above it. A click moves the cursor after the box opens, so it's put back.
  fields.addEventListener("click", e => { if (e.target.value === "\n" + JUICE) e.target.setSelectionRange(0, 0); });
  fields.addEventListener("focusin", e => {
    const t = e.target;
    if (t.dataset.id && t.value === JUICE) { t.value = "\n" + JUICE; t.setSelectionRange(0, 0); }
    grow(t);
    offer(t);
  });
  fields.addEventListener("focusout", e => { if (e.target.dataset.id) { e.target.style.height = ""; e.target.scrollTop = 0; picks.remove(); } });

  // The usual foods for the open box, fewer as more is typed.
  const picks = document.createElement("div");
  picks.className = "picks";
  function offer(t) {
    const f = FIELDS[t.dataset.id];
    picks.remove();
    if (!f?.row) return;
    const typed = t.value.replace(JUICE, "").toLowerCase().split(/[\s,]+/).filter(Boolean);
    const found = FOODS[f.row.id].filter(x => typed.every(w => x.toLowerCase().includes(w)));
    if (!found.length || (typed.length && found[0].toLowerCase().split(/[\s,]+/).join() === typed.join())) return;
    picks.innerHTML = found.map(() => `<button type="button" tabindex="-1"></button>`).join("");
    found.forEach((x, i) => picks.children[i].textContent = x);
    t.after(picks);
    // Open upward when there's no room above the print bar.
    picks.classList.remove("up");
    picks.classList.toggle("up", picks.getBoundingClientRect().bottom > $(".dock").getBoundingClientRect().top);
    picks.classList.toggle("end", f.day > 4);
  }
  picks.addEventListener("mousedown", e => e.preventDefault()); // Keep the box open while choosing.
  picks.addEventListener("click", e => {
    const b = e.target.closest("button"), t = picks.parentElement?.querySelector("textarea");
    if (!b || !t) return;
    const also = WITH[FIELDS[t.dataset.id].row.id];
    t.value = data[t.dataset.id] = b.textContent + (also ? "\n" + also : "");
    draw();
    goNext(t);
  });
  // While typing, the box gets taller so nothing is hidden.
  function grow(t) {
    if (!t.dataset.id) return;
    t.style.height = "";
    if (t.scrollHeight > t.clientHeight) t.style.height = t.scrollHeight + 4 + "px";
  }
  fields.addEventListener("input", e => {
    const t = e.target;
    data[t.dataset.id] = t.value;
    grow(t);
    draw();
    offer(t);
  });
  fields.addEventListener("keydown", e => {
    // Enter goes on to the next box; Shift and Enter starts a new line.
    if (e.key === "Escape") picks.remove();
    if (e.key !== "Enter" || e.shiftKey || e.isComposing || !e.target.dataset.id) return;
    e.preventDefault();
    goNext(e.target);
  });
  function goNext(t) {
    const seen = [...fields.querySelectorAll("textarea")].filter(x => x.offsetParent && FIELDS[x.dataset.id].row), next = seen[seen.indexOf(t) + 1];
    if (next) return next.focus();
    if (matchMedia("(max-width: 900px)").matches && day < 6) return goDay(day + 1);
    t.blur();
    $("#print").focus();
  }
  fields.addEventListener("click", e => {
    const id = e.target.dataset.red;
    if (!id) return;
    red = red.includes(id) ? red.filter(r => r !== id) : [...red, id];
    draw();
  });
  function goDay(i) {
    day = i;
    draw();
    input(`breakfast-${i}`).focus();
  }
  days.addEventListener("click", e => {
    const b = e.target.closest("[data-day]");
    if (!b) return;
    day = +b.dataset.day;
    draw();
    days.children[day].focus({ preventScroll: true });
  });

  const bar = dock({
    pdf: n => pdf(PDFLib, sheet(data, red), n),
    pack: () => ({ d: data, r: red }),
    art: s => ({ inner: svg(sheet(s.d, Array.isArray(s.r) ? s.r : [])), page: PAGE }),
    name: () => `weekly-menu${week && "-" + week}`,
    subject: () => `Weekly Menu ${data.range || ""}`.replace(/\s+/g, " ").trim(),
    thing: "weekly menu",
    changed: remember,
    clear() {
      if (!confirm("Clear the whole menu and start over?")) return;
      if (shared) { blank(dateOf(week)); return fill(); }
      try { localStorage.removeItem(KEY); } catch {}
      load();
    },
  });
  // An empty menu for the week with this date in it.
  function blank(date) {
    data = { title: "NEW VIEW" };
    red = [];
    writeWeek(date);
  }
  const dateOf = (s, i = 0) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d + i); };
  // Saving online: each week's menu is one sheet, with the red notes listed in "red".
  function share() {
    const sheetOf = to => `menu-${to}`, pack = () => ({ ...data, ...(red.length && { red: red.join(",") }) });
    doc = savedSheet({ now: pack, show({ red: list, ...rest }) { data = rest; red = list ? list.split(",") : []; fill(true); } });
    openWeek = openingSheets(async date => {
      const to = iso(new Date(date.getFullYear(), date.getMonth(), date.getDate() - (date.getDay() + 1) % 7)), name = sheetOf(to), got = await readSheets(name);
      return () => {
        ready = false;
        blank(dateOf(to));
        doc.begin(name, got[name], pack());
        ready = true;
      };
    });
    keepFresh(async () => {
      if (!ready || document.documentElement.classList.contains("loading")) return;
      const at = week, name = sheetOf(at), got = await readSheets(name);
      if (at === week) doc.update(got[name]);
    });
    // Puts another menu's food on this week, leaving the dates.
    const food = (from, reds) => {
      for (const id in FIELDS) if (FIELDS[id].row || id === "title") { if (from[id]) data[id] = from[id]; else delete data[id]; }
      red = reds;
      fill();
    };
    $("#last").addEventListener("click", async () => {
      const at = week, name = sheetOf(iso(dateOf(at, -7)));
      let got;
      try { got = (await readSheets(name))[name]; } catch { return void toast("That didn't load. Check your internet and try again."); }
      if (at !== week) return;
      if (!got.data) return void toast("Nothing was saved for the week before.");
      if (typed() && !confirm("Replace the food here with the menu from the week before?")) return;
      food(got.data, got.data.red ? got.data.red.split(",") : []);
      toast("Copied from the week before.");
    });
    // One this browser kept from before menus were saved online.
    const MOVED = "weekly-menu-moved", older = $("#older");
    let old;
    try { old = JSON.parse(localStorage.getItem(KEY)); older.hidden = !(old?.at > 0 && old.data && /^\d{4}-\d\d-\d\d$/.test(old.week)) || !!localStorage.getItem(MOVED); } catch {}
    older.addEventListener("click", async () => {
      if (!await openWeek(dateOf(old.week))) return;
      if (typed() && !confirm("This week already has a saved menu. Replace it with the one from this computer?")) return;
      food(old.data, Array.isArray(old.red) ? old.red : []);
      try { localStorage.setItem(MOVED, "1"); } catch {}
      older.hidden = true;
      toast("The menu from this computer is in.");
    });
  }
  function load() {
    if (shared) return void openWeek(satOf(0));
    ready = false;
    recall();
    ready = true;
    remember();
  }
  const timer = keeping({
    thing: "menu",
    parts: ["data", "red", "week"],
    contents: () => ({ data, red, week }),
    filled: typed,
    save: remember,
    load,
    restore(sheet) {
      ({ data, red, week } = sheet);
      $("#start").value = week;
      fill();
    },
  });
  if (shared) share();
  load();
  // A refresh puts the browser's own old text back in the boxes, so fill them again after it.
  addEventListener("pageshow", () => fill());
  // The menu open in two tabs stays the same in both.
  addEventListener("storage", e => { if (!shared && (e.key === KEY || e.key === null)) load(); });
})();
