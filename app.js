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

  function download(f) {
    const a = document.createElement("a");
    a.href = url(f);
    a.download = f.file;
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
  async function printable(f, copies) {
    if (copies < 2) return url(f);
    if (!window.PDFLib) await loadScript("assets/vendor/pdf-lib.min.js");
    const r = await fetch(url(f));
    if (!r.ok) throw new Error(r.status);
    const src = await PDFLib.PDFDocument.load(await r.arrayBuffer());
    const out = await PDFLib.PDFDocument.create();
    const pages = Array.from({ length: copies }, () => src.getPageIndices()).flat();
    for (const p of await out.copyPages(src, pages)) out.addPage(p);
    // Ask the print window for one-sided pages, so copies never share a sheet.
    out.catalog.getOrCreateViewerPreferences().setDuplex(PDFLib.Duplex.Simplex);
    return URL.createObjectURL(new Blob([await out.save()], { type: "application/pdf" }));
  }
  async function print(f, copies = 1) {
    // Phones and tablets can't print a PDF from a hidden frame: open it instead.
    if (location.protocol === "file:") return void window.open(url(f), "_blank");
    const tab = matchMedia("(pointer: coarse)").matches && window.open("", "_blank");
    let src;
    try { src = await printable(f, copies); }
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
    act === "print" ? print(f, copies) : download(f);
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
    const gone = missing.has(sel.id), off = gone ? "disabled" : "";
    tray.innerHTML = `<div><h2>${esc(sel.name)}</h2><p>${esc(sel.note || "")}</p></div>
      ${gone ? `<div class="paper none" style="--c:${color(sel)[0]}">This sheet hasn't been added yet.</div>`
        : `<div class="paper" style="--c:${color(sel)[0]}"><img src="assets/previews/${sel.file.replace(/\.pdf$/, ".webp")}" alt="First page of ${esc(sel.name)}"></div>`}
      <div class="copies"><span>Copies to print</span><div>
        <button type="button" data-l2="less" aria-label="Fewer copies" ${off}>−</button><output aria-live="polite">${copies}</output>
        <button type="button" data-l2="more" aria-label="More copies" ${off}>+</button></div></div>
      <div class="acts"><button type="button" class="now" data-l2="print" ${off}>Print now</button>
        <button type="button" data-l2="download" ${off}>Download PDF</button></div>`;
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
      list();
      showTray();
      $("#library").scrollIntoView({ behavior: still.matches ? "auto" : "smooth" });
    } else if (act === "pick") {
      sel = FORMS.find(f => f.id === id);
      copies = 1;
      list();
      showTray();
      grid.querySelector(".on button")?.focus({ preventScroll: true });
      // On a phone the sheet sits below the list, so go to it.
      if (matchMedia("(max-width: 1000px)").matches) toTray();
    } else if (act === "less") setCopies(copies - (copies > 10 ? 5 : 1));
    else if (act === "more") setCopies(copies + (copies >= 10 ? 5 : 1));
    else use(sel, act, copies);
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
