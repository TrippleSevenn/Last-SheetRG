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
    bedCheck: {
      label: "Fill in the date and “12-8am Overnight”",
      page: [612, 792],
      lines: ({ m, d, y }) => [{ font: "hanken", size: 11.4, x: 78.7, y: 331.9, text: `Date: ${m}/${d}/${y}     12-8am Overnight` }],
    },
    contraband: {
      label: "Fill in the date and shift",
      page: [792, 612],
      shifts: ["12-8am", "8-4pm", "4-12am"],
      lines: ({ m, d, y }, shift) => {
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
  const today = () => { const d = new Date(), two = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
  const shiftNow = f => { const s = FILLS[f.fill].shifts; return s ? s[Math.floor(new Date().getHours() / 8)] : ""; };
  // The writing as letter outlines, so the preview and the PDF come out the same.
  function marks(f, day, shift) {
    const [y, m, d] = day.split("-");
    return FILLS[f.fill].lines({ y, m: String(+m), d: String(+d) }, shift).flatMap(({ font, size, x, y, text }) => [...text].map(c => {
      const [w, path] = LETTERS[font][c], at = x;
      x += w * size / 1000;
      return { x: at, y, scale: size / 1000, path };
    })).filter(g => g.path);
  }

  async function download(f, day, shift) {
    let href = url(f), name = f.file;
    if (day) {
      try { href = await printable(f, 1, day, shift); }
      catch { return void toast("That didn't load. Check your connection and try again."); }
      name = name.replace(/\.pdf$/, `-${day}${shift && "-" + (shift === "all" ? "all-shifts" : shift)}.pdf`);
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
  async function printable(f, copies, day, shift) {
    if (copies < 2 && !day) return url(f);
    if (!window.PDFLib) await loadScript("assets/vendor/pdf-lib.min.js");
    const r = await fetch(url(f));
    if (!r.ok) throw new Error(r.status);
    const bytes = await r.arrayBuffer(), out = await PDFLib.PDFDocument.create(), sets = [];
    for (const s of shift === "all" ? FILLS[f.fill].shifts : [shift]) {
      const src = await PDFLib.PDFDocument.load(bytes);
      if (day) for (const page of src.getPages()) for (const g of marks(f, day, s))
        page.drawSvgPath(g.path, { x: g.x, y: page.getHeight() - g.y, scale: g.scale, color: PDFLib.rgb(0, 0, 0), borderWidth: 0 });
      const n = src.getPageCount();
      const pages = await out.copyPages(src, Array.from({ length: copies }, () => src.getPageIndices()).flat());
      sets.push(Array.from({ length: copies }, (_, i) => pages.slice(i * n, (i + 1) * n)));
    }
    // Whole sets in order: every shift once, then again for the next copy.
    for (let i = 0; i < copies; i++) for (const set of sets) set[i].forEach(p => out.addPage(p));
    // Ask the print window for one-sided pages, so copies never share a sheet.
    out.catalog.getOrCreateViewerPreferences().setDuplex(PDFLib.Duplex.Simplex);
    return URL.createObjectURL(new Blob([await out.save()], { type: "application/pdf" }));
  }
  async function print(f, copies, day, shift) {
    // Phones and tablets can't print a PDF from a hidden frame: open it instead.
    if (location.protocol === "file:") return void window.open(url(f), "_blank");
    const tab = matchMedia("(pointer: coarse)").matches && window.open("", "_blank");
    let src;
    try { src = await printable(f, copies, day, shift); }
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
    act === "print" ? print(f, copies, day, shift) : download(f, day, shift);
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
      ${fill && !gone ? `<div class="fill"><label class="tick"><input type="checkbox" id="fill" ${day ? "checked" : ""}><span>${fill.label}</span></label>
        <div id="fill-more" ${day ? "" : "hidden"}><label class="day"><span>Date</span><input type="date" id="day" value="${day}" required></label>
        ${fill.shifts ? `<fieldset class="shifts"><legend>Shift</legend>${[...fill.shifts, "all"].map(s =>
          `<label><input type="radio" name="shift" value="${s}" ${s === shift ? "checked" : ""}><span>${s === "all" ? "Group print: all 3 shifts" : s}</span></label>`).join("")}</fieldset>
        <p id="group-note" aria-live="polite"></p>` : ""}</div></div>` : ""}
      <div class="copies"><span>Copies to print</span><div>
        <button type="button" data-l2="less" aria-label="Fewer copies" ${off}>−</button><output aria-live="polite">${copies}</output>
        <button type="button" data-l2="more" aria-label="More copies" ${off}>+</button></div></div>
      <div class="acts"><button type="button" class="now" data-l2="print" ${off}>Print now</button>
        <button type="button" data-l2="download" ${off}>Download PDF</button></div>`;
    showDate();
  }
  function showDate() {
    const svg = $("#stamp"), note = $("#group-note"), all = shift === "all";
    if (svg) svg.innerHTML = day ? marks(sel, day, all ? FILLS[sel.fill].shifts[0] : shift).map(g => `<path transform="translate(${g.x} ${g.y}) scale(${g.scale})" d="${g.path}"/>`).join("") : "";
    if (note) note.textContent = all ? "Each copy is 3 sheets, one for each shift. The picture shows the first." : "";
  }
  const toTray = () => tray.scrollIntoView({ behavior: still.matches ? "auto" : "smooth", block: "start" });
  const setCopies = n => { copies = Math.min(100, Math.max(1, n)); tray.querySelector("output").textContent = copies; };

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
      list();
      showTray();
      $("#library").scrollIntoView({ behavior: still.matches ? "auto" : "smooth" });
    } else if (act === "pick") {
      sel = FORMS.find(f => f.id === id);
      copies = 1;
      day = shift = "";
      list();
      showTray();
      grid.querySelector(".on button")?.focus({ preventScroll: true });
      // On a phone the sheet sits below the list, so go to it.
      if (matchMedia("(max-width: 1000px)").matches) toTray();
    } else if (act === "less") setCopies(copies - (copies > 10 ? 5 : 1));
    else if (act === "more") setCopies(copies + (copies >= 10 ? 5 : 1));
    else use(sel, act, copies);
  });
  tray.addEventListener("input", e => {
    if (e.target.id === "fill") {
      day = e.target.checked ? today() : "";
      shift = day && shiftNow(sel);
      $("#day").value = day;
      tray.querySelectorAll("[name=shift]").forEach(r => r.checked = r.value === shift);
      $("#fill-more").hidden = !day;
    } else if (e.target.name === "shift") shift = e.target.value;
    else if (e.target.id === "day" && e.target.value) day = e.target.value;
    showDate();
  });
  // A cleared date goes back to the last one, so what shows is what prints.
  tray.addEventListener("focusout", e => { if (e.target.id === "day" && day) e.target.value = day; });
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
