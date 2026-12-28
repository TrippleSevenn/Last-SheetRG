(() => {
  const FORMS = window.FORMS;
  const byId = Object.fromEntries(FORMS.map(f => [f.id, f]));
  const $ = s => document.querySelector(s);
  const view = $("#view"), search = $("#q"), toastEl = $("#toast");
  const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const url = f => "forms/" + encodeURIComponent(f.file);

  // Favorites and recents stay on this device only.
  const load = k => { try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v.filter(id => byId[id]) : []; } catch { return []; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  let favs = load("rg-favorites"), recent = load("rg-recent"), filter = "";

  const line = (id, cls = "") => `<svg class="line ${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const star = f => {
    const on = favs.includes(f.id);
    return `<button class="star" data-act="star" data-id="${f.id}" aria-pressed="${on}" aria-label="Favorite ${esc(f.name)}" title="${on ? "Remove from favorites" : "Add to favorites"}">${line("star")}</button>`;
  };
  const buttons = (f, label) => `
    <button class="btn solid" data-act="download" data-id="${f.id}" aria-label="Download ${esc(f.name)}" title="Download">${line("download")}${label ? "<span>Download</span>" : ""}</button>
    <button class="btn" data-act="print" data-id="${f.id}" aria-label="Print ${esc(f.name)}" title="Print">${line("print")}</button>`;
  const art = f => `<img src="assets/icons/${f.art}.webp" alt="">`;

  const cards = list => `<ul class="cards">${list.map(f => `
    <li class="card">
      <div class="art">${art(f)}</div>
      ${star(f)}
      <div class="info"><h3>${esc(f.name)}</h3><span class="pdf">PDF</span></div>
      <div class="actions">${buttons(f, true)}</div>
    </li>`).join("")}</ul>`;
  const rows = list => `<ul class="rows">${list.map(f => `
    <li>
      <span class="glyph ${f.icon || "pic"}">${f.icon ? `<svg aria-hidden="true"><use href="#i-${f.icon}"/></svg>` : art(f)}</span>
      <h3>${esc(f.name)}</h3>
      ${star(f)}
      ${buttons(f)}
    </li>`).join("")}</ul>`;
  const empty = (pic, title, text) => `<div class="empty"><img src="assets/icons/${pic}.webp" alt=""><h3>${title}</h3><p>${text}</p></div>`;
  const filterMenu = () => {
    const opts = ["", ...new Set(FORMS.map(f => f.type))];
    return `<details class="filter"><summary class="btn">${line("filter")}<span>${filter ? esc(filter) : "Filter"}</span></summary>
      <div class="menu">${opts.map(o => `<button data-act="filter" data-type="${esc(o)}" aria-pressed="${o === filter}">${o ? esc(o) : "All forms"}</button>`).join("")}</div></details>`;
  };

  function render() {
    const page = ["favorites", "recent"].find(p => location.hash === "#" + p) || "forms";
    document.querySelectorAll("nav a").forEach(a =>
      a.hash === "#" + page ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
    const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const hit = f => words.every(w => (f.name + " " + f.type).toLowerCase().replace(/-/g, " ").includes(w.replace(/-/g, " ")));
    const none = () => empty("search", "No forms found", "Try a different word or clear the search.");

    if (page !== "forms") {
      const all = (page === "favorites" ? favs : recent).map(id => byId[id]);
      const list = all.filter(hit);
      view.innerHTML = `<div class="head"><h2>${page === "favorites" ? "Favorites" : "Recent"}</h2></div>` + (
        list.length ? cards(list)
        : all.length ? none()
        : page === "favorites" ? empty("favorite", "No favorites yet", "Tap the star on a form to keep it here.")
        : empty("time", "Nothing recent yet", "Forms you download or print will show up here."));
      return;
    }
    const narrowed = words.length || filter;
    const list = FORMS.filter(f => (narrowed ? hit(f) && (!filter || f.type === filter) : !f.top));
    view.innerHTML =
      (words.length ? "" : `<div class="head"><h2>Frequently used</h2></div>${cards(FORMS.filter(f => f.top))}`) +
      `<div class="head"><h2>${words.length ? "Search results" : "All forms"}</h2>${filterMenu()}</div>` +
      (list.length ? rows(list) : none());
  }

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
      if (r.status === 404 || (r.ok && /text\/html/.test(r.headers.get("content-type") || ""))) missing.add(f.id);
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
  function print(f) {
    // Phones and tablets can't print a PDF from a hidden frame: open it instead.
    if (location.protocol === "file:" || matchMedia("(pointer: coarse)").matches) return void window.open(url(f), "_blank");
    $("#print-frame")?.remove();
    const frame = document.createElement("iframe");
    frame.id = "print-frame";
    frame.title = "Print";
    frame.onload = () => {
      try { frame.contentWindow.focus(); frame.contentWindow.print(); }
      catch { window.open(url(f), "_blank"); }
    };
    frame.src = url(f);
    document.body.append(frame);
  }

  document.addEventListener("click", e => {
    const menu = $(".filter[open]");
    if (menu && !menu.contains(e.target)) menu.open = false;
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const act = b.dataset.act, f = byId[b.dataset.id];
    if (act === "filter") {
      filter = b.dataset.type;
      render();
      $(".filter summary").focus();
    } else if (act === "star") {
      favs = favs.includes(f.id) ? favs.filter(id => id !== f.id) : [...favs, f.id];
      save("rg-favorites", favs);
      render();
      $(`[data-act=star][data-id="${f.id}"]`)?.focus({ preventScroll: true });
    } else if (missing.has(f.id)) {
      toast(`${f.name} hasn't been added yet.`);
    } else {
      recent = [f.id, ...recent.filter(id => id !== f.id)].slice(0, 12);
      save("rg-recent", recent);
      act === "print" ? print(f) : download(f);
    }
  });
  document.addEventListener("keydown", e => {
    const menu = $(".filter[open]");
    if (e.key === "Escape" && menu) { menu.open = false; menu.querySelector("summary").focus(); }
  });
  search.addEventListener("input", render);
  $(".search").addEventListener("submit", e => { e.preventDefault(); search.blur(); });
  addEventListener("hashchange", render);
  render();
})();
