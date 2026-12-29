// The forms page: the list, the selected sheet, downloads and printing.
(() => {
  const $ = s => document.querySelector(s), FORMS = window.FORMS;
  const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const COLORS = { Overnight: ["#C23A57", "#F8DFE4"], "Front door": ["#34498A", "#DFE5F5"], Safety: ["#E8743B", "#FCE4D6"], Daily: ["#C98A12", "#FDEDC8"], Office: ["#2F7D6B", "#DCEFEA"] };
  const url = f => "forms/" + encodeURIComponent(f.file);
  const toastEl = $("#toast");
  const color = f => COLORS[f.group] || COLORS.Daily;
  const GROUPS = ["All", ...Object.keys(COLORS).filter(g => FORMS.some(f => f.group === g))];
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const grid = $("#grid"), groups = $("#groups"), tray = $("#tray"), find = $("#find");
  let group = "All", sel = FORMS[0], copies = 1;
  let day = "";   // The date to write on the form, or "" to leave it blank.
  let shift = ""; // The shift to write on a contraband log, or "all" for one sheet per shift.
  // Youth names to write on bed check sheets, one sheet each, or null for none.
  // They stay in this page's memory only: never saved, never sent anywhere.
  let dept = null; // The department name to write on the form, or null for none.
  let end = null;  // The "Period Ended" date as { m, d, y }, d "" until typed, or null for none.
  let names = null, shown = 0; // shown: which of them the picture shows

  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 4000);
  }

  // Find out up front which PDFs are really there, so a missing one gives a
  // clear message rather than a broken download.
  const missing = new Set();
  if (location.protocol !== "file:") FORMS.forEach(async f => {
    try {
      const r = await fetch(url(f), { method: "HEAD" });
      if (r.status === 404 || (r.ok && /text\/html/.test(r.headers.get("content-type") || ""))) { missing.add(f.id); if (f === sel) showTray(); }
    } catch {}
  });

  // What the tick box writes on each kind of form. Positions are in points from
  // the top left of the page; y is the line the letters sit on.
  const FILLS = {
    timeAccrual: {
      timesheet: true,
      page: [612, 792],
      lines: ({ dept, end }) => {
        return [
          ...(dept ? [fit("liberation", 11, 240, { x: 60, y: 133.4, text: dept })] : []),
          // With no day typed there's a gap, so it can be written in by hand.
          ...(!end ? [] : end.d ? [{ font: "liberation", size: 11, x: 378, y: 112, text: `${end.m}/${end.d}/${end.y}` }]
            : [[378, `${end.m}/`], [418, `/${end.y}`]].map(([x, text]) => ({ font: "liberation", size: 11, x, y: 112, text }))),
        ];
      },
    },
    bedCheck: {
      label: "Fill in the date and “12-8am Overnight”",
      page: [612, 792],
      youths: true,
      lines: ({ date, name }) => [
        ...(date ? [{ font: "hanken", size: 11.4, x: 78.7, y: 331.9, text: `Date: ${date.m}/${date.d}/${date.y}     12-8am Overnight` }] : []),
        // Resident Name, then the Name of Youth column for all 17 times.
        ...(name ? [fit("hanken", 11.4, 132, { x: 166, y: 305.6, text: name }),
          ...Array.from({ length: 17 }, (_, i) => fit("hanken", 11.2, 106, { x: 155.9, y: 471.4 + i * 14.785, text: name }))] : []),
      ],
    },
    contraband: {
      label: "Fill in the date and shift",
      page: [792, 612],
      shifts: ["12-8am", "8-4pm", "4-12am"],
      lines: ({ date, shift }) => {
        if (!date) return [];
        const { m, d, y } = date;
        const right = `${m}/${d}/${y}     ${shift}`, x = 738 - width("carlito", 10.87, right);
        const top = [{ font: "carlito", size: 10.87, x, y: 134.5, text: right },
          { font: "carlitoBold", size: 10.87, x: x - width("carlitoBold", 10.87, "Date: "), y: 134.5, text: "Date: " }];
        // The seven "Date of Search" boxes already have their slashes printed.
        const boxes = [241.5, 284.1, 326.7, 369.2, 411.8, 454.4, 497].flatMap(y0 =>
          [[59.3, m], [74.1, d], [89.1, y.slice(2)]].map(([mid, text]) =>
            ({ font: "carlito", size: 10, x: mid - width("carlito", 10, text) / 2, y: y0, text })));
        return [...top, ...boxes];
      },
    },
  };
  const width = (font, size, text) => [...text].reduce((w, c) => w + LETTERS[font][c][0], 0) * size / 1000;
  // Long names get smaller letters rather than running over the line.
  const fit = (font, size, room, line) => ({ ...line, font, size: Math.min(size, size * room / width(font, size, line.text)) });
  // A name in letters the form's font has. Rare accents are dropped; bad lists what can't be written.
  function clean(name, font = "hanken") {
    const bad = [], has = c => LETTERS[font][c];
    const text = [...name.normalize("NFC").trim().replace(/\s+/g, " ")].map(c => {
      if (has(c)) return c;
      const plain = c.normalize("NFD")[0];
      if (has(plain)) return plain;
      bad.push(c);
      return "";
    }).join("").trim();
    return { text, bad };
  }
  // What to write on each sheet of one copy: one entry per sheet.
  function sheets() {
    const shifts = shift === "all" ? FILLS[sel.fill].shifts : [shift];
    const youths = (names || []).map(n => clean(n).text).filter(Boolean);
    return shifts.flatMap(shift => (youths.length ? youths : [""]).map(name => ({ day, shift, name, dept: clean(dept || "", "liberation").text, end: end && { ...end, d: endDay() } })));
  }
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  // The day typed for "Period Ended", or "" if there isn't one or that month doesn't have it.
  const lastDay = () => new Date(end.y, end.m, 0).getDate();
  const endDay = () => /^\d+$/.test(end.d) && +end.d >= 1 && +end.d <= lastDay() ? +end.d : "";
  const written = set => set.some(s => s.day || s.name || s.dept || s.end);
  const today = () => { const d = new Date(), two = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
  const shiftNow = f => { const s = FILLS[f.fill].shifts; return s ? s[Math.floor(new Date().getHours() / 8)] : ""; };
  // The writing as letter outlines, so the preview and the PDF come out the same.
  function marks(f, { day, shift, name, dept, end }) {
    const [y, m, d] = day.split("-");
    return FILLS[f.fill].lines({ date: day && { y, m: String(+m), d: String(+d) }, shift, name, dept, end }).flatMap(({ font, size, x, y, text }) => [...text].map(c => {
      const [w, path] = LETTERS[font][c], at = x;
      x += w * size / 1000;
      return { x: at, y, scale: size / 1000, path };
    })).filter(g => g.path);
  }

  async function download(f, set) {
    const { day, shift } = set[0], filled = written(set);
    let href = url(f), name = f.file;
    if (filled) {
      try { href = await printable(f, 1, set); }
      catch { return void toast("That didn't load. Check your connection and try again."); }
      name = name.replace(/\.pdf$/, `${day && "-" + day}${shift && "-" + (set.length > 1 ? "all-shifts" : shift)}${set.some(s => s.name) ? "-with-names" : ""}${set[0].dept ? "-with-department" : ""}${set[0].end ? "-period-ended-" + [set[0].end.y, set[0].end.m, set[0].end.d].filter(Boolean).map(n => String(n).padStart(2, "0")).join("-") : ""}.pdf`);
    }
    const a = document.createElement("a");
    a.href = href;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
  }
  const loadScript = src => new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = src; s.onload = ok; s.onerror = no;
    document.head.append(s);
  });
  // A web page can't set the copy count in the print window, so more than one
  // copy is made by repeating the pages in the PDF that gets printed.
  async function printable(f, copies, set) {
    const filled = written(set);
    if (copies < 2 && !filled) return url(f);
    if (!window.PDFLib) await loadScript("assets/vendor/pdf-lib.min.js");
    const r = await fetch(url(f));
    if (!r.ok) throw new Error(r.status);
    const bytes = await r.arrayBuffer(), out = await PDFLib.PDFDocument.create(), sets = [];
    for (const s of set) {
      const src = await PDFLib.PDFDocument.load(bytes);
      if (filled) for (const page of src.getPages()) for (const g of marks(f, s))
        page.drawSvgPath(g.path, { x: g.x, y: page.getHeight() - g.y, scale: g.scale, color: PDFLib.rgb(0, 0, 0), borderWidth: 0 });
      const n = src.getPageCount();
      const pages = await out.copyPages(src, Array.from({ length: copies }, () => src.getPageIndices()).flat());
      sets.push(Array.from({ length: copies }, (_, i) => pages.slice(i * n, (i + 1) * n)));
    }
    // Whole sets in order: every shift or youth once, then again for the next copy.
    for (let i = 0; i < copies; i++) for (const set of sets) set[i].forEach(p => out.addPage(p));
    // Ask the print window for one-sided pages, so copies never share a sheet.
    out.catalog.getOrCreateViewerPreferences().setDuplex(PDFLib.Duplex.Simplex);
    return URL.createObjectURL(new Blob([await out.save()], { type: "application/pdf" }));
  }
  async function print(f, copies, set) {
    // Phones and tablets can't print a PDF from a hidden frame: open it instead.
    if (location.protocol === "file:") return void window.open(url(f), "_blank");
    const tab = matchMedia("(pointer: coarse)").matches && window.open("", "_blank");
    let src;
    try { src = await printable(f, copies, set); }
    catch { tab && tab.close(); return void toast("That didn't load. Check your connection and try again."); }
    if (tab) return void (tab.location = src);
    $("#print-frame")?.remove();
    const frame = document.createElement("iframe");
    frame.id = "print-frame";
    frame.title = "Print";
    frame.onload = () => {
      try { frame.contentWindow.focus(); frame.contentWindow.print(); }
      catch { window.open(src, "_blank"); }
    };
    frame.src = src;
    document.body.append(frame);
  }
  function use(f, act, copies) {
    if (missing.has(f.id)) { toast(`${f.name} hasn't been added yet.`); return; }
    act === "print" ? print(f, copies, sheets()) : download(f, sheets());
  }

  function list() {
    const words = find.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const shown = FORMS.filter(f => (group === "All" || f.group === group) &&
      words.every(w => `${f.name} ${f.note || ""}`.toLowerCase().includes(w)));
    groups.innerHTML = GROUPS.map(g => `<button type="button" data-l2="group" data-id="${g}" aria-pressed="${g === group}">${g}</button>`).join("");
    grid.innerHTML = shown.map(f => {
      const [c, tint] = color(f), on = f === sel, i = FORMS.indexOf(f), col = [17, 29, 22, 44][i % 4];
      return `<article class="item${on ? " on" : ""}">
        <div class="pic" aria-hidden="true" style="--tint:${tint}"><div class="p3"><div class="box" style="--w:108px;--h:140px;--d:${[34, 44, 26, 38, 20][i % 5]}px;--c:${c}">
          <i class="s"></i><i class="f"></i><i class="l"></i><i class="t"></i>
          <div class="lift">${esc(f.name)}<div class="lines" style="background:repeating-linear-gradient(90deg,transparent 0 ${col}px,#8C99BF ${col}px ${col + 1}px),repeating-linear-gradient(transparent 0 10px,#8C99BF 10px 11px)"></div></div>
        </div></div></div>
        <div class="about"><div><h3>${esc(f.name)}</h3><p>${esc(f.note || "")}</p></div>
        <button type="button" data-l2="pick" data-id="${f.id}" aria-label="${on ? "Selected: " : "Get "}${esc(f.name)}">${on ? "Selected" : "Get this sheet"}</button></div>
      </article>`;
    }).join("") || `<p class="nothing" style="grid-column:1/-1">No sheet matches that. Try another word.</p>`;
  }
  function showTray() {
    const gone = missing.has(sel.id), fill = FILLS[sel.fill], off = gone ? "disabled" : "";
    tray.innerHTML = `<div><h2>${esc(sel.name)}</h2><p>${esc(sel.note || "")}</p></div>
      ${gone ? `<div class="paper none" style="--c:${color(sel)[0]}">This sheet hasn't been added yet.</div>`
        : `<div class="paper" style="--c:${color(sel)[0]}"><img src="assets/previews/${sel.file.replace(/\.pdf$/, ".webp")}" alt="First page of ${esc(sel.name)}"><svg id="stamp" viewBox="0 0 ${fill ? fill.page.join(" ") : "1 1"}" aria-hidden="true"></svg></div>`}
      ${fill?.timesheet && !gone ? `<div class="fill"><label class="tick"><input type="checkbox" id="dept" ${dept !== null ? "checked" : ""}><span>Fill in department name</span></label>
        <div id="dept-more" ${dept !== null ? "" : "hidden"}><input type="text" id="dept-name" value="${esc(dept || "")}" placeholder="Type department name" aria-label="Department name" maxlength="60" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="done">
        <p id="dept-note" class="note" aria-live="polite"></p></div></div>
        <div class="fill"><label class="tick"><input type="checkbox" id="end" ${end !== null ? "checked" : ""}><span>Fill in period ended</span></label>
        <div id="end-more" ${end !== null ? "" : "hidden"}><div class="mdy"><label><span>Month</span><select id="end-m">${MONTHS.map((n, i) => `<option value="${i + 1}">${n}</option>`).join("")}</select></label>
        <label><span>Day</span><input type="text" id="end-d" inputmode="numeric" maxlength="2" autocomplete="off" enterkeyhint="done"></label>
        <label><span>Year</span><select id="end-y">${[-1, 0, 1].map(n => new Date().getFullYear() + n).map(y => `<option>${y}</option>`).join("")}</select></label></div>
        <p id="end-note" class="note" aria-live="polite"></p></div></div>` : ""}
      ${fill?.label && !gone ? `<div class="fill"><label class="tick"><input type="checkbox" id="fill" ${day ? "checked" : ""}><span>${fill.label}</span></label>
        <div id="fill-more" ${day ? "" : "hidden"}><label class="day"><span>Date</span><input type="date" id="day" value="${day}" required></label>
        ${fill.shifts ? `<fieldset class="shifts"><legend>Shift</legend>${[...fill.shifts, "all"].map(s =>
          `<label><input type="radio" name="shift" value="${s}" ${s === shift ? "checked" : ""}><span>${s === "all" ? "Group print: all 3 shifts" : s}</span></label>`).join("")}</fieldset>
        <p id="group-note" class="note" aria-live="polite"></p>` : ""}</div></div>` : ""}
      ${fill?.youths && !gone ? `<div class="fill"><label class="tick"><input type="checkbox" id="youths" ${names ? "checked" : ""}><span>Fill in resident names</span></label>
        <div id="youths-more" ${names ? "" : "hidden"}><div id="names"></div>
        <button type="button" class="add" data-l2="add">+ Add another resident</button>
        <p id="youth-note" class="note" aria-live="polite"></p></div></div>` : ""}
      <div class="copies"><label for="qty">Quantity</label><div>
        <button type="button" data-l2="less" aria-label="Fewer copies" ${off}>−</button><input type="number" id="qty" min="1" max="100" step="1" inputmode="numeric" enterkeyhint="done" autocomplete="off" value="${copies}" ${off}>
        <button type="button" data-l2="more" aria-label="More copies" ${off}>+</button></div></div>
      <div class="acts"><button type="button" class="now" data-l2="print" ${off}>Print now</button>
        <button type="button" data-l2="download" ${off}>Download PDF</button></div>`;
    showDate();
  }
  function showNames() {
    const box = $("#names");
    if (box) box.innerHTML = (names || []).map((n, i) => `<div class="youth"><input type="text" data-youth="${i}" value="${esc(n)}" placeholder="Resident ${i + 1} name" aria-label="Resident ${i + 1} name" maxlength="60" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="next">
      ${names.length > 1 ? `<button type="button" data-l2="drop" data-id="${i}" aria-label="Remove resident ${i + 1}">×</button>` : ""}</div>`).join("");
  }
  function addYouth() {
    // Go to an empty box if there is one, so blank ones don't pile up.
    let i = names.findIndex(n => !n.trim());
    if (i < 0) i = names.push("") - 1;
    shown = i;
    showNames();
    showDate();
    $(`[data-youth="${i}"]`).focus();
  }
  function showDate() {
    const svg = $("#stamp"), note = $("#group-note"), all = shift === "all", set = sheets();
    // Names and group print already decide how many sheets there are, so the
    // quantity goes away and counts as one.
    const counted = !!names || all;
    tray.querySelector(".copies").hidden = counted;
    if (counted) $("#qty").value = copies = 1;
    const name = names ? clean(names[shown] || "").text : "";
    const now = { ...set[0], name };
    if (svg) svg.innerHTML = day || name || now.dept || now.end ? marks(sel, now).map(g => `<path transform="translate(${g.x} ${g.y}) scale(${g.scale})" d="${g.path}"/>`).join("") : "";
    if (note) note.textContent = all ? "One sheet for each shift. The picture shows the first." : "";
    const deptNote = $("#dept-note"), badDept = [...new Set(clean(dept || "", "liberation").bad)];
    if (deptNote) deptNote.textContent = badDept.length ? `This form can't print: ${badDept.join(" ")}` : "";
    const endNote = $("#end-note");
    if (endNote && end) endNote.textContent = endDay() ? "" : /^0?$/.test(end.d) ? "Type the day." : `${MONTHS[end.m - 1]} ${end.y} has ${lastDay()} days. Check the day.`;
    const youthNote = $("#youth-note"), n = set.filter(s => s.name).length;
    tray.querySelector(".now").textContent = set.length > 1 ? `Print all ${set.length * copies} sheets` : copies > 1 ? `Print ${copies} copies` : "Print now";
    if (!youthNote) return;
    const bad = [...new Set((names || []).flatMap(x => clean(x).bad))];
    youthNote.textContent = bad.length ? `This form can't print: ${bad.join(" ")}` : n > 1 ? "Each resident gets their own sheet." : "";
  }
  const toTray = () => tray.scrollIntoView({ behavior: still.matches ? "auto" : "smooth", block: "start" });
  const setCopies = (n, typing) => {
    copies = Math.min(100, Math.max(1, Math.floor(n) || 1));
    // While someone is typing, leave the box alone; it's tidied when they leave it.
    if (!typing) $("#qty").value = copies;
    showDate();
  };

  document.addEventListener("click", e => {
    const b = e.target.closest("[data-l2]");
    if (!b) return;
    const act = b.dataset.l2, id = b.dataset.id;
    if (act === "group") {
      group = id;
      list();
      groups.querySelector("[aria-pressed=true]").focus();
    } else if (act === "bed") {
      // Show both floors side by side so staff pick the right one.
      group = "Overnight";
      find.value = "";
      sel = FORMS.find(f => f.group === group) || FORMS[0];
      copies = 1;
      day = shift = "";
      names = null;
      dept = end = null;
      list();
      showTray();
      $("#library").scrollIntoView({ behavior: still.matches ? "auto" : "smooth" });
    } else if (act === "pick") {
      sel = FORMS.find(f => f.id === id);
      copies = 1;
      day = shift = "";
      names = null;
      dept = end = null;
      list();
      showTray();
      grid.querySelector(".on button")?.focus({ preventScroll: true });
      // On a phone the sheet sits below the list, so go to it.
      if (matchMedia("(max-width: 1000px)").matches) toTray();
    } else if (act === "less") setCopies(copies - 1);
    else if (act === "more") setCopies(copies + 1);
    else if (act === "add") addYouth();
    else if (act === "drop") {
      names.splice(+id, 1);
      shown = Math.min(+id, names.length - 1);
      showNames();
      showDate();
      $(`[data-youth="${shown}"]`).focus();
    } else use(sel, act, copies);
  });
  tray.addEventListener("input", e => {
    if (e.target.id === "qty") return setCopies(e.target.value, true);
    if (e.target.id === "fill") {
      day = e.target.checked ? today() : "";
      shift = day && shiftNow(sel);
      $("#day").value = day;
      tray.querySelectorAll("[name=shift]").forEach(r => r.checked = r.value === shift);
      $("#fill-more").hidden = !day;
    } else if (e.target.id === "youths") {
      names = e.target.checked ? [""] : null;
      shown = 0;
      showNames();
      $("#youths-more").hidden = !names;
      if (names) $("[data-youth]").focus();
    } else if (e.target.dataset.youth) names[shown = +e.target.dataset.youth] = e.target.value;
    else if (e.target.id === "dept") {
      dept = e.target.checked ? "" : null;
      $("#dept-name").value = "";
      $("#dept-more").hidden = dept === null;
      if (dept !== null) $("#dept-name").focus();
    } else if (e.target.id === "dept-name") dept = e.target.value;
    else if (e.target.id === "end") {
      const now = new Date();
      end = e.target.checked ? { m: now.getMonth() + 1, d: "", y: now.getFullYear() } : null;
      $("#end-more").hidden = !end;
      if (end) {
        for (const k of "mdy") $(`#end-${k}`).value = end[k];
        $("#end-d").focus();
      }
    } else if (/^end-[mdy]$/.test(e.target.id)) end[e.target.id.slice(-1)] = e.target.id === "end-d" ? e.target.value.trim() : +e.target.value;
    else if (e.target.name === "shift") shift = e.target.value;
    else if (e.target.id === "day" && e.target.value) day = e.target.value;
    showDate();
  });
  // The picture follows whichever name is being typed; the quantity is ready to type over.
  tray.addEventListener("focusin", e => { if (e.target.id === "qty") e.target.select(); if (e.target.dataset.youth) { shown = +e.target.dataset.youth; showDate(); } });
  tray.addEventListener("keydown", e => {
    if (e.key === "Enter" && ["qty", "dept-name", "end-d"].includes(e.target.id)) e.target.blur();
    if (e.key === "Enter" && !e.isComposing && e.target.dataset.youth && e.target.value.trim()) { e.preventDefault(); addYouth(); }
  });
  // A cleared date goes back to the last one, so what shows is what prints.
  tray.addEventListener("focusout", e => {
    if (e.target.id === "day" && day) e.target.value = day;
    if (e.target.id === "qty") e.target.value = copies;
  });
  find.addEventListener("input", list);

  const intro = $("#intro"), scene = $("#scene");
  intro.addEventListener("mousemove", e => {
    if (still.matches) return;
    const r = intro.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    scene.style.transform = `rotateX(${54 - y * 12}deg) rotateZ(${-34 + x * 16}deg)`;
  });
  intro.addEventListener("mouseleave", () => scene.style.transform = "");

  list();
  showTray();
})();
