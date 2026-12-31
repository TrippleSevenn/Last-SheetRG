// The Staff Schedule page: tap or type names on the two-week schedule, then print it.
// The names, and the list of names to tap, are saved in this browser only. They're
// never sent anywhere, and never belong in this site's files: the site is public.
(() => {
  const $ = s => document.querySelector(s), { PAGE, DAYS, TOURS, FIELDS, FOOT, sheet, pdf } = window.SCHEDULE, { clean, svg } = window.DRAW;
  const fields = $("#fields"), pic = $("#menu-pic"), days = $("#days"), KEY = "staff-schedule";
  let data = {}, names = { staff: [], sup: [] }, start = "", day = 0, ready = false, typing = false;
  const pct = (n, i) => (n / PAGE[i] * 100).toFixed(3) + "%", ids = Object.keys(FIELDS);
  const DAY_NAMES = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  pic.setAttribute("viewBox", `0 0 ${PAGE.join(" ")}`);
  for (let i = 0; i < 14; i++) TOURS.forEach((tour, t) => {
    const w = i / 7 | 0, d = i % 7;
    fields.insertAdjacentHTML("beforeend", `<div class="cell" data-day="${i}"><h2>${tour}</h2>${[0, 1, 2, 3, 4].map(s => {
      const id = `${w}-${d}-${t}-${s}`, f = FIELDS[id], who = f.sup ? "Supervisor" : `Staff ${s + 1}`;
      return `<div class="slot${f.sup ? " sup" : ""}" style="--x:${pct(f.x, 0)};--y:${pct(f.y, 1)};--w:${pct(f.w, 0)};--h:${pct(f.h, 1)}"><span>${f.sup ? "SUP" : s + 1}</span><input data-id="${id}" aria-label="Week ${w + 1} ${DAY_NAMES[d]}, ${tour}, ${who}" maxlength="${f.max}" autocomplete="off" spellcheck="false" enterkeyhint="next" placeholder="${f.sup ? "Supervisor" : "Name"}"></div>`;
    }).join("")}</div>`);
  });
  const inputs = [...document.querySelectorAll("input[data-id]")];

  // Schedules run two weeks from a Saturday, counted from the one that began 12/19/26.
  const iso = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-");
  const dateOf = (s, i = 0) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d + i); };
  const period = n => {
    const now = new Date(), gone = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(2026, 11, 19)) / 864e5);
    return iso(new Date(2026, 11, 19 + 14 * (Math.floor(gone / 14) + n)));
  };
  const write = d => `${d.getMonth() + 1}/${d.getDate()}/${String(d.getFullYear()).slice(2)}`;
  const dates = () => DAYS.concat(DAYS).map((_, i) => write(dateOf(start, i)));

  function draw() {
    const all = dates();
    pic.innerHTML = svg(sheet(data, all));
    days.innerHTML = all.map((date, i) => `<button type="button" data-day="${i}" aria-pressed="${i === day}">${DAY_NAMES[i % 7].slice(0, 3)}<small>${date.split("/").slice(0, 2).join("/")}</small></button>`).join("");
    for (const cell of fields.children) cell.classList.toggle("away", +cell.dataset.day !== day);
    document.querySelectorAll("[data-period]").forEach(b => b.setAttribute("aria-pressed", start === period(+b.dataset.period)));
    const bad = [...new Set(Object.entries(data).flatMap(([id, t]) => clean(t, FOOT[id] && "hankenBold").bad))];
    $("#menu-note").textContent = bad.length ? `The schedule can't print: ${bad.join(" ")}` : "";
    remember();
  }
  // Puts data back into the boxes after something other than typing changed it.
  function fill() {
    inputs.forEach(t => t.value = data[t.dataset.id] || "");
    $("#start").value = start;
    draw();
  }
  function remember() {
    if (ready) try { localStorage.setItem(KEY, JSON.stringify({ data, names, start, day, qty: bar.copies })); } catch {}
  }
  // Keeps only what belongs on the schedule, whatever was stored or linked.
  function take(old) {
    const text = (t, max) => typeof t === "string" ? t.slice(0, max) : "", list = l => Array.isArray(l) ? l.map(n => text(n, 40).trim()).filter(Boolean).slice(0, 200) : [];
    data = {};
    for (const id of [...ids, ...Object.keys(FOOT)]) { const t = text(old?.data?.[id], (FIELDS[id] || FOOT[id]).max); if (t.trim()) data[id] = t; }
    names = { staff: list(old?.names?.staff), sup: list(old?.names?.sup) };
    start = /^\d{4}-\d\d-\d\d$/.test(old?.start) ? iso(dateOf(old.start)) : period(0);
    // An empty schedule from before is no use with old dates.
    if (!ids.some(id => data[id]) && start < period(0)) start = period(0);
    day = old?.day >= 0 && old.day < 14 ? Math.floor(old.day) : 0;
    bar.copies = old?.qty >= 1 ? Math.min(100, Math.floor(old.qty)) : 1;
  }
  const stored = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  function load() {
    ready = false;
    take(stored());
    fill();
    ready = true;
  }

  // Dates
  $(".week").addEventListener("click", e => {
    const b = e.target.closest("[data-period]");
    if (b) { start = period(+b.dataset.period); fill(); }
  });
  $("#start").addEventListener("change", e => {
    if (!(+e.target.value.slice(0, 4) > 1999)) return;
    const d = dateOf(e.target.value);
    start = iso(dateOf(e.target.value, -((d.getDay() + 1) % 7)));
    fill();
  });
  $("#copy").addEventListener("click", () => {
    const one = ids.filter(id => id[0] === "0"), two = id => "1" + id.slice(1);
    if (!one.some(id => data[id])) return void toast("Week 1 is empty.");
    if (one.some(id => data[two(id)] && data[two(id)] !== data[id]) && !confirm("Replace the names in week 2 with week 1's?")) return;
    for (const id of one) if (data[id]) data[two(id)] = data[id]; else delete data[two(id)];
    fill();
    toast("Week 1 copied to week 2.");
  });

  // Names used before, to tap. Notes after a name, like OC or @6, aren't part of it.
  const listOf = id => names[FIELDS[id].sup ? "sup" : "staff"];
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  function learn(id) {
    if (!FIELDS[id]) return;
    const name = (data[id] || "").replace(/\s*(@.*|\bOC\b.*)$/i, "").trim(), list = listOf(id);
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
    if (!picks.children.length) return;
    t.after(picks);
    picks.classList.remove("end");
    picks.style.marginTop = "";
    if (matchMedia("(max-width: 1100px)").matches) return;
    // To the left when there's no room on the right, and higher when the print bar is in the way.
    const box = picks.getBoundingClientRect(), over = box.bottom + 8 - $(".dock").getBoundingClientRect().top;
    picks.classList.toggle("end", box.right > innerWidth - 8);
    if (over > 0) picks.style.marginTop = -Math.min(over, box.top - 8) + "px";
  }
  picks.addEventListener("mousedown", e => e.preventDefault()); // Keep the line open while choosing.
  picks.addEventListener("click", e => {
    const b = e.target.closest("button"), t = picks.parentElement?.querySelector("input");
    if (!b || !t) return;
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
    if (value.trim()) data[t.dataset.id] = value; else delete data[t.dataset.id];
    draw();
  }
  document.addEventListener("focusin", e => {
    if (!FIELDS[e.target.dataset?.id]) return;
    typing = false;
    e.target.select();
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
    const seen = inputs.filter(x => x.offsetParent), next = seen[seen.indexOf(t) + 1];
    // In the list, a finished day goes on to the next one.
    if (matchMedia("(max-width: 1100px)").matches && t.dataset.id.endsWith("-2-4") && day < 13) {
      learn(t.dataset.id);
      day++;
      draw();
      return inputs[day * 15].focus();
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

  const bar = dock({
    pdf: n => pdf(PDFLib, sheet(data, dates()), n),
    name: () => `staff-schedule-${start}`,
    subject: () => `Staff Schedule ${dates()[0]} - ${dates()[13]}`,
    thing: "staff schedule",
    changed: remember,
    clear() {
      if (!confirm("Clear every name on the schedule and start over? The names stay in the list to tap.")) return;
      const keep = names;
      try { localStorage.removeItem(KEY); } catch {}
      load();
      names = keep;
      remember();
    },
  });
  load();
  // A link can carry a filled-in schedule after its #, which browsers don't send to the site.
  function linked() {
    const m = location.hash.match(/^#fill=([\w-]+)$/);
    if (!m) return;
    history.replaceState(null, "", location.pathname);
    let old;
    try { old = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)))); } catch { return void toast("That link didn't work."); }
    if (ids.some(id => data[id]) && !confirm("Replace the schedule that's here with the one in the link?")) return;
    take(old);
    fill();
  }
  linked();
  addEventListener("hashchange", linked);
  // A refresh puts the browser's own old text back in the boxes, so fill them again after it.
  addEventListener("pageshow", () => fill());
  // The schedule open in two tabs stays the same in both.
  addEventListener("storage", e => { if (e.key === KEY || e.key === null) load(); });
})();
