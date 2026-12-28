// Layout 2 (paper stacks), plus the switch between the two layouts.
(() => {
  const $ = s => document.querySelector(s), FORMS = window.FORMS;
  const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const COLORS = { Overnight: ["#C23A57", "#F8DFE4"], "Front door": ["#34498A", "#DFE5F5"], Safety: ["#E8743B", "#FCE4D6"], Daily: ["#C98A12", "#FDEDC8"], Office: ["#2F7D6B", "#DCEFEA"] };
  const color = f => COLORS[f.group] || COLORS.Daily;
  const GROUPS = ["All", ...Object.keys(COLORS).filter(g => FORMS.some(f => f.group === g))];
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const grid = $("#grid"), groups = $("#groups"), tray = $("#tray"), find = $("#find");
  let group = "All", sel = FORMS[0], copies = 1;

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
    }).join("") || `<p class="nothing" style="grid-column:1/-1">No sheet matches that. Try another word, or <a href="#request">request it</a>.</p>`;
  }
  function showTray() {
    const gone = RG.missing.has(sel.id), off = gone ? "disabled" : "";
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
    const sw = e.target.closest("[data-set-layout]");
    if (sw) {
      setLayout(sw.dataset.setLayout);
      try { localStorage.setItem("rg-layout", sw.dataset.setLayout); } catch {}
      return;
    }
    const b = e.target.closest("[data-l2]");
    if (!b) return;
    const act = b.dataset.l2, id = b.dataset.id;
    if (act === "group") {
      group = id;
      list();
      groups.querySelector("[aria-pressed=true]").focus();
    } else if (act === "pick" || act === "bed") {
      sel = FORMS.find(f => f.id === (id || "bed-check")) || FORMS[0];
      copies = 1;
      list();
      showTray();
      if (act === "pick") grid.querySelector(".on button")?.focus({ preventScroll: true });
      // On a phone the sheet sits below the list, so go to it.
      if (act === "bed" || matchMedia("(max-width: 1000px)").matches) toTray();
    } else if (act === "less") setCopies(copies - (copies > 10 ? 5 : 1));
    else if (act === "more") setCopies(copies + (copies >= 10 ? 5 : 1));
    else RG.use(sel, act, copies);
  });
  find.addEventListener("input", list);
  addEventListener("rg-missing", () => RG.missing.has(sel.id) && showTray());

  const intro = $("#intro"), scene = $("#scene");
  intro.addEventListener("mousemove", e => {
    if (still.matches) return;
    const r = intro.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    scene.style.transform = `rotateX(${54 - y * 12}deg) rotateZ(${-34 + x * 16}deg)`;
  });
  intro.addEventListener("mouseleave", () => scene.style.transform = "");

  setLayout(document.documentElement.dataset.layout);
  list();
  showTray();
})();
