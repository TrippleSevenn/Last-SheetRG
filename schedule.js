// The Staff Schedule page: tap or type names on the two-week schedule, then print it.
// It starts with full-time staff in their usual places, from schedule-names.js. settings.js
// says where changes are saved: online for everyone, behind a PIN (database.js, "shared"
// here), or in this browser only, and never sent anywhere (keep.js).
(() => {
  const shared = globalThis.SAVE_IN === "database";
  let sheetDoc, staffDoc, lock, openAt; // Only when shared.
  const $ = s => document.querySelector(s), { PAGE, DAYS, TOURS, FIELDS, FOOT, WORDING, sheet, pdf } = window.SCHEDULE, { clean, svg } = window.DRAW;
  const fields = $("#fields"), pic = $("#menu-pic"), days = $("#days"), KEY = "staff-schedule";
  let data = {}, names = { staff: [], sup: [] }, usual = {}, start = "", day = 0, ready = false, typing = false;
  const pct = (n, i) => (n / PAGE[i] * 100).toFixed(3) + "%", ids = Object.keys(FIELDS);
  const DAY_NAMES = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  pic.setAttribute("viewBox", `0 0 ${PAGE.join(" ")}`);
  // A box for retyping printed words; the second week's headings are the first's again.
  const box = p => `--x:${pct(p.x, 0)};--y:${pct(p.y, 1)};--w:${pct(p.w, 0)};--h:${pct(p.h, 1)}`;
  const word = (id, label, week = 0, cls = "") => { const f = WORDING[id]; return `<input class="word ${cls}" data-id="${id}" style="${box(f.places[week] || f.places[0])}" aria-label="${label}" maxlength="${f.max}" autocomplete="off" spellcheck="false" tabindex="-1">`; };
  for (let i = 0; i < 14; i++) fields.insertAdjacentHTML("beforeend", `<div class="top" data-day="${i}">${["day", "date"].map(k => {
    const which = `Week ${(i / 7 | 0) + 1} ${DAY_NAMES[i % 7]}`;
    return `<div>${word(k.toUpperCase(), `${k} column heading`, i / 7 | 0, `head${i % 7 ? " again" : ""}`)}${word(`${k}-${i}`, `${which}, ${k}`)}</div>`;
  }).join("")}</div>`);
  for (let i = 0; i < 14; i++) TOURS.forEach((tour, t) => {
    const w = i / 7 | 0, d = i % 7;
    fields.insertAdjacentHTML("beforeend", `<div class="cell" data-day="${i}"><div class="title">${word(`T${t + 1}`, `Tour ${t + 1} heading`, w, `head${d ? " again" : ""}`)}${word(`H${t + 1}`, `Tour ${t + 1} hours`, w, `head${d ? " again" : ""}`)}</div>${[0, 1, 2, 3, 4].map(s => {
      const id = `${w}-${d}-${t}-${s}`, f = FIELDS[id], who = f.sup ? "Supervisor" : `Staff ${s + 1}`;
      return `<div class="slot${f.sup ? " sup" : ""}" >${word(`n-${id}`, `Week ${w + 1} ${DAY_NAMES[d]}, ${tour}, what line ${s + 1} is called`)}<input class="name" style="${box(f)}" data-id="${id}" aria-label="Week ${w + 1} ${DAY_NAMES[d]}, ${tour}, ${who}" maxlength="${f.max}" autocomplete="off" spellcheck="false" enterkeyhint="next" placeholder="${f.sup ? "Pick supervisor" : "Pick a name"}"></div>`;
    }).join("")}</div>`);
  });
  // What goes in the text with the schedule, unless it's been changed.
  // {time} is the time of day when it's sent: morning until noon, evening from 5.
  // {week} is "weekend" from Friday to Sunday, and "week" on other days.
  const MESSAGE = `Good {time} Team,

Below you will find the schedule for the next two weeks. Kindly be reminded that no individual is authorized to make any additions or deletions to the schedule without my prior knowledge and approval.

Wishing you all a safe and wonderful {week}.`;
  const TIMES = ["Morning", "Afternoon", "Evening"], WEEK = ["week", "weekend"];
  // Both as one number: the time of day, plus 3 on a weekend.
  const timeNow = () => { const d = new Date(), h = d.getHours(); return (h < 12 ? 0 : h < 17 ? 1 : 2) + ([5, 6, 0].includes(d.getDay()) ? 3 : 0); };
  const say = (words, time) => {
    const t = [0, 1, 2, 3, 4, 5].includes(time) ? time : timeNow();
    return (words ?? MESSAGE).replace("{time}", TIMES[t % 3]).replace("{week}", WEEK[t / 3 | 0]);
  };
  let shown = 0;
  function greet(typing) {
    if (typing && document.activeElement === $("#message")) return;
    shown = timeNow();
    $("#message").value = say(data.message, shown);
  }
  const inputs = [...document.querySelectorAll("input[data-id]")], lines = inputs.filter(t => FIELDS[t.dataset.id]);
  // What a box holds: what was typed, or for printed words, what they say already.
  const auto = id => id.startsWith("date-") ? dates()[id.slice(5)] : WORDING[id]?.text || "", now = id => data[id] ?? auto(id);

  // Schedules run two weeks from a Saturday, counted from the one that began 12/19/26.
  const iso = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-");
  const dateOf = (s, i = 0) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d + i); };
  const period = n => {
    const now = new Date(), gone = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(2026, 11, 19)) / 864e5);
    return iso(new Date(2026, 11, 19 + 14 * (Math.floor(gone / 14) + n)));
  };
  const write = d => `${d.getMonth() + 1}/${d.getDate()}/${String(d.getFullYear()).slice(2)}`;
  const dates = (from = start) => DAYS.concat(DAYS).map((_, i) => write(dateOf(from, i)));

  function draw() {
    const all = dates();
    pic.innerHTML = svg(sheet(data, all));
    days.innerHTML = all.map((date, i) => `<button type="button" data-day="${i}" aria-pressed="${i === day}">${DAY_NAMES[i % 7].slice(0, 3)}<small>${date.split("/").slice(0, 2).join("/")}</small></button>`).join("");
    $("#first-words").hidden = data.message === undefined;
    for (const cell of fields.children) cell.classList.toggle("away", +cell.dataset.day !== day);
    document.querySelectorAll("[data-period]").forEach(b => b.setAttribute("aria-pressed", start === period(+b.dataset.period)));
    const bad = [...new Set(Object.entries(data).filter(([id]) => id !== "message").flatMap(([id, t]) => clean(t, FOOT[id] ? "hankenBold" : WORDING[id]?.font).bad))];
    $("#menu-note").textContent = bad.length ? `The schedule can't print: ${bad.join(" ")}` : "";
    remember();
  }
  // Puts data back into the boxes after something other than typing changed it. typing: leaves
  // the box that's being typed in alone.
  function fill(typing) {
    inputs.forEach(t => { if (!typing || t !== document.activeElement) t.value = now(t.dataset.id); });
    $("#start").value = start;
    greet(typing);
    draw();
  }
  function remember() {
    if (!ready) return;
    if (shared) { staffDoc.changed(); sheetDoc.changed(); return; }
    const all = { data, names, usual, extra, start, day, qty: bar.copies, ...timer.saved() };
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch {}
  }
  // Keeps only what belongs on the schedule, whatever was stored or linked.
  function take(old) {
    const text = (t, max) => typeof t === "string" ? t.slice(0, max) : "", list = l => Array.isArray(l) ? l.map(n => text(n, 40).trim()).filter(Boolean).slice(0, 200) : [];
    data = {};
    for (const id of [...ids, ...Object.keys(FOOT)]) { const t = text(old?.data?.[id], (FIELDS[id] || FOOT[id]).max); if (t.trim()) data[id] = t; }
    // Printed words may be emptied, so an empty one counts.
    for (const id in WORDING) if (typeof old?.data?.[id] === "string") data[id] = text(old.data[id], WORDING[id].max);
    if (typeof old?.data?.message === "string") data.message = text(old.data.message, 700);
    names = { staff: list(old?.names?.staff), sup: list(old?.names?.sup) };
    usual = {};
    for (const id of [...ids, "per"]) { const t = text(old?.usual?.[id], (FIELDS[id] || FOOT[id]).max); if (t.trim()) usual[id] = t; }
    if (typeof old?.usual?.message === "string") usual.message = text(old.usual.message, 700);
    start = /^\d{4}-\d\d-\d\d$/.test(old?.start) ? iso(dateOf(old.start)) : period(0);
    // A schedule nobody has filled in is no use with old dates.
    if (!shared && !ids.some(id => data[id] && data[id] !== usual[id]) && start < period(0)) start = period(0);
    day = old?.day >= 0 && old.day < 14 ? Math.floor(old.day) : 0;
    bar.copies = old?.qty >= 1 ? Math.min(100, Math.floor(old.qty)) : 1;
  }
  // Staff who can be picked but are never in place on a new schedule.
  let extra = [];
  const isExtra = name => typeof name === "string" && extra.some(n => same(n, bare(name)));
  const stored = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  function load() {
    if (shared) return void openAt(period(0));
    ready = false;
    const old = timer.take(stored());
    extra = Array.isArray(old?.extra) ? old.extra.filter(n => typeof n === "string") : (window.STAFF?.extra || "").split(",").filter(Boolean);
    // Saved before the site took someone off full-time: they leave the usual schedule, and
    // this one too if nobody has changed it yet.
    if (old?.usual && !old.extra) {
      const fresh = old.data && !ids.some(id => (old.data[id] || "") !== (old.usual[id] || ""));
      for (const id of ids) if (isExtra(old.usual[id])) { delete old.usual[id]; if (fresh) delete old.data[id]; }
    }
    take(old);
    // A browser without a usual schedule gets the site's, around anything already typed.
    if (window.STAFF && !Object.keys(usual).length) use(new Map(Object.entries(window.STAFF)));
    // Its time was up: start a new one, with full-time staff in place.
    else if (timer.wiped) place();
    fill();
    ready = true;
    remember();
  }

  // Dates. Picking other weeks writes them all again, over any that were retyped. Shared,
  // each 2 weeks is a schedule of its own, so it opens that one.
  const cycle = to => iso(new Date(2026, 11, 19 + 14 * Math.floor(Math.round((dateOf(to) - new Date(2026, 11, 19)) / 864e5) / 14)));
  function move(to) {
    if (shared) return void openAt(cycle(to));
    start = to;
    for (const id in data) if (id.startsWith("date-")) delete data[id];
    fill();
  }
  $(".week").addEventListener("click", e => {
    const b = e.target.closest("[data-period]");
    if (b) move(period(+b.dataset.period));
  });
  $("#start").addEventListener("change", e => {
    if (!(+e.target.value.slice(0, 4) > 1999)) return;
    const d = dateOf(e.target.value);
    move(iso(dateOf(e.target.value, -((d.getDay() + 1) % 7))));
  });
  $("#copy").addEventListener("click", () => {
    const one = ids.filter(id => id[0] === "0"), two = id => "1" + id.slice(1);
    if (!one.some(id => data[id])) return void toast("Week 1 is empty.");
    if (one.some(id => data[two(id)] && data[two(id)] !== data[id]) && !confirm("Replace the names in week 2 with week 1's?")) return;
    for (const id of one) if (data[id]) data[two(id)] = data[id]; else delete data[two(id)];
    fill();
    toast("Week 1 copied to week 2.");
  });

  // The usual schedule: where full-time staff and supervisors always work. They're put in
  // place on a new schedule, leaving the other lines open for per-diems.
  const bare = t => t.replace(/\s*(@.*|\bOC\b.*)$/i, "").trim();
  // Only fills open lines, and never puts someone on the same tour twice.
  function place() {
    const there = id => [0, 1, 2, 3, 4].map(s => id.slice(0, -1) + s).some(o => data[o] && same(bare(data[o]), bare(usual[id])));
    for (const id in usual) if (id === "message" ? data.message === undefined : !data[id] && (!FIELDS[id] || !there(id))) data[id] = usual[id];
  }
  $("#usual").addEventListener("click", () => {
    // Compared by their letters, so "Antoinette" and "Antionette" are the same person.
    const letters = n => [...n.toLowerCase().replace(/[^\p{L}]/gu, "")].sort().join("");
    const per = (data.per || "").split(",").map(letters).filter(Boolean), full = ids.filter(id => data[id] && !isExtra(data[id]) && !per.includes(letters(bare(data[id]))));
    if (!full.length) return void toast("Put your full-time staff on the schedule first.");
    const out = [...new Set(ids.filter(id => data[id] && isExtra(data[id])).map(id => bare(data[id])))].join(", ");
    if (!confirm(`Save this as the usual schedule? Everyone here who isn't in the per-diems line will be in these places whenever you start a new one.${out ? ` Not full-time, so left out: ${out}. You can change that in "Edit full-time staff".` : ""}`)) return;
    usual = Object.fromEntries(full.map(id => [id, data[id]]));
    if (data.per) usual.per = data.per;
    if (data.message !== undefined) usual.message = data.message;
    remember();
    toast("Saved as the usual schedule.");
  });

  // Names to pick from: ones used before, or from a setup link. Notes after a name, like OC or @6, aren't part of it.
  const listOf = id => names[FIELDS[id]?.sup ? "sup" : "staff"];
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  function learn(id) {
    if (!FIELDS[id] || shared && !lock.open) return;
    const name = bare(data[id] || ""), list = listOf(id);
    if (name.length < 2 || list.some(n => same(n, name))) return;
    list.push(FIELDS[id].sup ? name.toUpperCase() : name);
    list.sort((a, b) => a.localeCompare(b));
    remember();
  }
  const picks = document.createElement("div");
  picks.className = "picks";
  function offer(t) {
    const id = t.dataset.id, f = FIELDS[id];
    picks.remove();
    if (FOOT[id]) return offerMore(t);
    if (!f) return;
    const list = listOf(id), now = t.value.trim(), others = [0, 1, 2, 3].map(s => `${f.week}-${f.d}-${f.t}-${s}`).filter(o => o !== id);
    // All of them until something's typed; not anyone already on this tour.
    const found = list.filter(n => (!typing || n.toLowerCase().includes(now.toLowerCase())) && !(typing && same(n, now)) && (f.sup || !others.some(o => (data[o] || "").toLowerCase().split(/ @| oc\b/)[0] === n.toLowerCase())));
    picks.innerHTML = "";
    const add = (parent, text, cls, act, label) => {
      const b = document.createElement("button");
      b.type = "button"; b.tabIndex = -1; b.className = cls; b.textContent = text; b.dataset.act = act;
      if (label) b.setAttribute("aria-label", label);
      parent.append(b);
    };
    for (const n of found) {
      const row = document.createElement("div");
      row.className = "pick"; row.dataset.name = n;
      add(row, n, "", "pick"); add(row, "×", "forget", "forget", `Take ${n} off this list`);
      picks.append(row);
    }
    if (now) {
      if (!f.sup && !/\bOC\b/i.test(now)) add(picks, "+ On call (OC)", "extra", "oc");
      add(picks, "Empty this line", "extra", "empty");
    }
    if (!list.length && !now) picks.innerHTML = "<p>Type a name. Next time, it'll be here to tap.</p>";
    if (picks.children.length) show(t);
  }
  // Per-diems and vacation take several names.
  function offerMore(t) {
    const has = t.value.split(",").map(n => n.trim().toLowerCase());
    picks.innerHTML = "";
    for (const n of names.staff) if (!has.includes(n.toLowerCase())) {
      const b = document.createElement("button");
      b.type = "button"; b.tabIndex = -1; b.textContent = n; b.dataset.act = "more";
      picks.append(b);
    }
    if (picks.children.length) show(t);
  }
  function show(t) {
    t.after(picks);
    if (!FIELDS[t.dataset.id] || matchMedia("(max-width: 1100px)").matches) return void picks.scrollIntoView({ block: "nearest" });
    // Right of the line, or left when there's no room; higher when the print bar is in the way.
    const line = t.getBoundingClientRect(), page = fields.getBoundingClientRect(), { width: w, height: h } = picks.getBoundingClientRect();
    const right = line.right + 10 + w < innerWidth - 8, end = $(".dock").getBoundingClientRect().top - 8;
    picks.style.setProperty("--px", (right ? line.right + 10 : line.left - w - line.width * .4) - page.left + "px");
    picks.style.setProperty("--py", Math.max(8, Math.min(line.top, end - h)) - page.top + "px");
  }
  picks.addEventListener("mousedown", e => e.preventDefault()); // Keep the line open while choosing.
  picks.addEventListener("click", e => {
    const b = e.target.closest("button"), t = picks.previousElementSibling;
    if (!b || !t) return;
    if (b.dataset.act === "more") { set(t, [t.value.trim().replace(/,$/, ""), b.textContent].filter(Boolean).join(", ")); return offer(t); }
    const id = t.dataset.id, name = b.parentElement.dataset.name;
    if (b.dataset.act === "forget") {
      const list = listOf(id);
      list.splice(list.indexOf(name), 1);
      remember();
      return offer(t);
    }
    set(t, { pick: name, oc: `${t.value.trim()} OC`, empty: "" }[b.dataset.act]);
    typing = false;
    if (b.dataset.act === "empty") offer(t); else goNext(t);
  });
  function set(t, value) {
    t.value = value;
    const id = t.dataset.id, word = WORDING[id];
    if (word ? value !== auto(id) : value.trim()) data[id] = value; else delete data[id];
    // The same heading in the other week.
    if (word) inputs.forEach(x => { if (x !== t && x.dataset.id === id) x.value = value; });
    draw();
  }
  document.addEventListener("focusin", e => {
    if (!e.target.dataset?.id || shared && !lock.open) return;
    typing = false;
    if (!FOOT[e.target.dataset.id]) e.target.select();
    offer(e.target);
  });
  document.addEventListener("focusout", e => { if (e.target.dataset?.id) { picks.remove(); learn(e.target.dataset.id); } });
  document.addEventListener("input", e => {
    const t = e.target;
    if (!t.dataset.id) return;
    typing = !!t.value.trim();
    set(t, t.value);
    offer(t);
  });
  document.addEventListener("keydown", e => {
    if (!e.target.dataset?.id) return;
    if (e.key === "Escape") picks.remove();
    if (e.key !== "Enter" || e.isComposing) return;
    e.preventDefault();
    goNext(e.target);
  });
  function goNext(t) {
    if (!FIELDS[t.dataset.id]) return void t.blur();
    const seen = lines.filter(x => x.offsetParent), next = seen[seen.indexOf(t) + 1];
    // In the list, a finished day goes on to the next one.
    if (matchMedia("(max-width: 1100px)").matches && t.dataset.id.endsWith("-2-4") && day < 13) {
      learn(t.dataset.id);
      day++;
      draw();
      return lines[day * 15].focus();
    }
    if (next) return next.focus();
    t.blur();
    $("#print").focus();
  }
  days.addEventListener("click", e => {
    const b = e.target.closest("[data-day]");
    if (!b) return;
    day = +b.dataset.day;
    draw();
    days.children[day].focus({ preventScroll: true });
  });

  $("#message").addEventListener("input", e => {
    // Its greeting and "wonderful week" keep following the clock, unless they're typed differently.
    data.message = e.target.value.replace(new RegExp(`^(\\s*Good )${TIMES[shown % 3]}\\b`), "$1{time}").replace(new RegExp(`(wonderful )${WEEK[shown / 3 | 0]}\\b`), "$1{week}");
    if (data.message === MESSAGE) delete data.message;
    draw();
  });
  const again = () => { if (shown !== timeNow() && document.activeElement !== $("#message")) greet(); };
  setInterval(again, 30000);
  for (const on of ["visibilitychange", "focusout", "click"]) document.addEventListener(on, () => setTimeout(again));
  $("#first-words").addEventListener("click", () => {
    delete data.message;
    fill();
    $("#message").focus();
  });

  const bar = dock({
    pdf: n => { const { message, ...rest } = data; return pdf(PDFLib, sheet(data, dates()), n, { data: rest, start }); },
    // Names as one letter a line, which makes the code to scan much simpler.
    pack() {
      const who = [...new Set(ids.map(id => data[id]).filter(Boolean))], rest = Object.entries(data).filter(([id]) => !FIELDS[id]);
      return { d: Object.fromEntries(rest), w: who, l: ids.map(id => data[id] ? String.fromCharCode(48 + who.indexOf(data[id])) : ".").join(""), a: start, t: timeNow() };
    },
    art({ d, w, l, a }) {
      const all = { ...d };
      ids.forEach((id, i) => { const name = w[l.charCodeAt(i) - 48]; if (name) all[id] = String(name).slice(0, 40); });
      return { inner: svg(sheet(all, dates(a))), page: PAGE };
    },
    name: () => `staff-schedule-${start}`,
    subject: () => `Staff Schedule ${dates()[0]} - ${dates()[13]}`,
    message: s => say(s.d.message, s.t),
    thing: "staff schedule",
    changed: remember,
    clear() {
      if (!confirm(Object.keys(usual).length ? "Clear the schedule and start over? Full-time staff go back in their usual places." : "Clear the whole schedule and start over? Your list of names stays.")) return;
      if (shared) { data = {}; place(); return fill(); }
      const keep = names, places = usual, apart = extra;
      try { localStorage.removeItem(KEY); } catch {}
      load();
      // Only this browser's own full-time staff, not the ones the site started with.
      data = {};
      names = keep;
      usual = places;
      extra = apart;
      place();
      fill();
    },
  });
  const timer = keeping({
    thing: "schedule",
    parts: ["data", "start"],
    contents: () => ({ data, start }),
    filled: () => [...ids, "per", "vac"].some(id => (data[id] || "") !== (usual[id] || "")) || Object.keys(data).some(id => WORDING[id]) || data.message !== usual.message,
    save: remember,
    load,
    restore(sheet) {
      take({ ...sheet, names, usual, day, qty: bar.copies });
      fill();
    },
  });
  if (shared) share();
  load();
  // Saving online. Each 2 weeks is one sheet, and the full-time staff and names are another.
  function share() {
    const sheetOf = to => `schedule-${to}`, touched = () => ids.some(id => (data[id] || "") !== (usual[id] || ""));
    const words = t => { t.readOnly = !lock.open; };
    start = period(0);
    lock = pinLock({ panel: $("#pin-bar"), changed: () => { picks.remove(); [...inputs, $("#message")].forEach(words); } });
    lock.draw();
    [...inputs, $("#message")].forEach(t => {
      words(t);
      t.addEventListener("click", () => { if (!lock.open) lock.ask(() => t.focus()); });
    });
    staffDoc = savedSheet({
      lock,
      now: () => ({ names, usual, extra }),
      show(s) {
        names = { staff: [...s.names?.staff || []], sup: [...s.names?.sup || []] };
        usual = { ...s.usual };
        extra = [...s.extra || []];
      },
    });
    sheetDoc = savedSheet({ lock, now: () => data, show(d) { take({ data: d, names, usual, start, day, qty: bar.copies }); fill(true); } });
    // What a schedule nobody has changed yet looks like.
    const blank = () => { data = {}; place(); return data; };
    // The full-time staff the site begins with, until they're changed.
    function siteStaff() {
      extra = (window.STAFF?.extra || "").split(",").filter(Boolean);
      names = { staff: [], sup: [] };
      usual = {};
      use(new Map(Object.entries(window.STAFF || {})));
      return { names, usual, extra };
    }
    openAt = openingSheets(async to => {
      const name = sheetOf(to), got = await readSheets("staff", name);
      return () => {
        ready = false;
        start = to;
        staffDoc.begin("staff", got.staff, got.staff.data ? null : siteStaff());
        sheetDoc.begin(name, got[name], blank());
        ready = true;
      };
    });
    keepFresh(async () => {
      if (!ready || document.documentElement.classList.contains("loading")) return;
      const at = start, name = sheetOf(at), got = await readSheets("staff", name);
      if (at !== start) return;
      const was = staffDoc.version, idle = !sheetDoc.waiting();
      staffDoc.update(got.staff);
      if (sheetDoc.version || got[name].version) sheetDoc.update(got[name]);
      else if (idle && staffDoc.version !== was) sheetDoc.begin(name, got[name], blank());
    });
    $("#last").addEventListener("click", async () => {
      const at = start, name = sheetOf(iso(dateOf(at, -14)));
      let got;
      try { got = (await readSheets(name))[name]; } catch { return void toast("That didn't load. Check your internet and try again."); }
      if (at !== start) return;
      if (!got.data) return void toast("Nothing was saved for the 2 weeks before.");
      if (touched() && !confirm("Replace the names here with the ones from the 2 weeks before?")) return;
      const { message } = data;
      data = Object.fromEntries(Object.entries(got.data).filter(([id]) => id !== "message" && !id.startsWith("date-")));
      if (message !== undefined) data.message = message;
      fill();
      toast("Copied from the 2 weeks before.");
    });
    // One this browser kept from before schedules were saved online.
    const old = stored(), MOVED = "staff-schedule-moved", older = $("#older");
    try { older.hidden = !(old?.at > 0 && old.data && /^\d{4}-\d\d-\d\d$/.test(old.start)) || !!localStorage.getItem(MOVED); } catch {}
    older.addEventListener("click", async () => {
      const to = cycle(old.start);
      if (!await openAt(to)) return;
      if (sheetDoc.version && !confirm("These 2 weeks already have a saved schedule. Replace it with the one from this computer?")) return;
      // Its own full-time staff too, if nobody has saved any yet.
      if (!staffDoc.version && old.usual && Array.isArray(old.extra)) { ({ names, usual } = old); extra = old.extra.filter(n => typeof n === "string" && n.length <= 40); }
      take({ data: old.data, names, usual, start: to, day, qty: bar.copies });
      ids.forEach(learn);
      fill();
      try { localStorage.setItem(MOVED, "1"); } catch {}
      older.hidden = true;
      toast("The schedule from this computer is in.");
    });
  }
  editingStaff({
    button: $("#staff"),
    bare,
    current: () => ({ usual, names }),
    save({ usual: next, renamed, added, gone }) {
      const was = usual, now = text => { const r = renamed.find(([old]) => same(old, bare(text))); return r ? r[1] + text.slice(bare(text).length) : text; };
      for (const id of ids) {
        // Lines on this schedule that are still as usual follow along; the others stay, renamed.
        if ((data[id] || "") === (was[id] || "")) { if (next[id]) data[id] = next[id]; else delete data[id]; }
        else if (data[id]) data[id] = now(data[id]);
      }
      for (const k of ["per", "vac"]) if (data[k]) data[k] = data[k].split(", ").map(now).join(", ");
      usual = { ...next, ...(was.per && { per: was.per.split(", ").map(now).join(", ") }), ...(was.message !== undefined && { message: was.message }) };
      for (const k in names) names[k] = [...new Set(names[k].map(now))];
      extra = [...extra, ...gone].filter((n, i, all) => !added.some(a => same(a, n)) && all.findIndex(o => same(o, n)) === i);
      ids.forEach(id => { const name = usual[id] && bare(usual[id]), list = listOf(id); if (name && !list.some(n => same(n, name))) list.push(name); });
      for (const k in names) names[k].sort((a, b) => a.localeCompare(b));
      fill();
      toast("Full-time staff saved.");
    },
  });
  uploading({
    button: $("#upload"),
    names: () => names,
    // Shared, it goes on the schedule for its own dates, so that one is opened first.
    async started(read) {
      if (shared && read.start && cycle(read.start) !== read.start) read.start = "";
      if (shared && read.start && read.start !== start && !await openAt(read.start)) return null;
      return ids.some(id => data[id] && data[id] !== usual[id]);
    },
    noDates: () => shared ? `The dates weren't clear, so this went on the schedule for ${dates()[0]} - ${dates()[13]}. If that's wrong, click Clear, pick the right 2 weeks and upload it again.` : "The dates weren't clear. Pick the 2 weeks at the top of the page.",
    apply(read) {
      const { message, per, vac } = data, old = read.foot ? {} : { per, vac };
      take({ data: { ...old, ...read.data, message }, names, usual, start: read.start || start, day, qty: bar.copies });
      fill();
    },
    done(checked) {
      for (const [id, text] of checked) if (text.trim()) data[id] = text.trim(); else delete data[id];
      ids.forEach(learn);
      fill();
    },
  });
  // A link can carry a filled-in schedule after its #, which browsers don't send to the site.
  // "#staff=Ann,Bob&sup=MS. LEE" is a setup link: it only adds names to pick from. With
  // "&per=Bob&usual=A_a_A.B" it also sets the usual schedule. That's the 42 tours in order,
  // each with a letter per line for the name's place in its list, _ for open, small for on call.
  function setup() {
    // Some apps send the link with its = and & written as codes.
    let raw = location.hash.slice(1);
    if (/^\w+%3D/i.test(raw)) try { raw = decodeURIComponent(raw); } catch {}
    const from = new URLSearchParams(raw);
    if (!from.has("staff") && !from.has("sup")) return;
    history.replaceState(null, "", location.pathname);
    toast(use(from, true) ? "Your full-time staff are in place." : "Your names are ready. Click any line to pick one.");
  }
  // Takes in names, and the usual schedule if it's there. ask: offer to start over.
  function use(from, ask) {
    for (const k of ["staff", "sup"]) for (const n of (from.get(k) || "").split(",").map(n => n.trim().slice(0, 40)))
      if (n && !names[k].some(o => same(o, n))) names[k].push(n);
    for (const k in names) names[k].sort((a, b) => a.localeCompare(b));
    const tours = (from.get("usual") || "").split(".");
    if (tours.length === 42) {
      usual = {};
      if (from.get("per")) usual.per = from.get("per").split(",").join(", ").slice(0, FOOT.per.max);
      tours.forEach((tour, i) => [...tour].slice(0, 5).forEach((c, s) => {
        const name = (from.get(s === 4 ? "sup" : "staff") || "").split(",")[c.toUpperCase().charCodeAt(0) - 65];
        if (name) usual[`${i / 21 | 0}-${(i / 3 | 0) % 7}-${i % 3}-${s}`] = name.slice(0, 36) + (c > "Z" && c !== "_" ? " OC" : "");
      }));
      // Other names here already: offer a fresh start, or fill in around them.
      if (ask && ids.some(id => data[id] && data[id] !== usual[id]) && confirm("There's already a schedule here. Start a new one with only full-time staff in place? Cancel keeps it.")) data = {};
      place();
      fill();
    }
    remember();
    return tours.length === 42;
  }
  function linked() {
    if (shared) return; // Anyone can make a link, and the PIN is what lets people change things.
    setup();
    const m = location.hash.match(/^#fill=([\w-]+)$/);
    if (!m) return;
    history.replaceState(null, "", location.pathname);
    let old;
    try { old = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)))); } catch { return void toast("That link didn't work."); }
    if (ids.some(id => data[id]) && !confirm("Replace the schedule that's here with the one in the link?")) return;
    take({ ...old, usual: old.usual || usual });
    fill();
  }
  linked();
  addEventListener("hashchange", linked);
  draw();
  // A refresh puts the browser's own old text back in the boxes, so fill them again after it.
  addEventListener("pageshow", () => fill());
  // The schedule open in two tabs stays the same in both.
  addEventListener("storage", e => { if (!shared && (e.key === KEY || e.key === null)) load(); });
})();
