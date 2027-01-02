// Saving the menu and schedule online, when settings.js says "database". keep.js does the
// same job for "browser".

// Reads sheets by name: { name: { version, data } }, with version 0 when there's none yet.
async function readSheets(...sheets) {
  const r = await fetch(`api/saved?${new URLSearchParams(sheets.map(s => ["sheet", s]))}`, { cache: "no-store" });
  if (!r.ok) throw Error(`read ${r.status}`);
  return r.json();
}

// One sheet that saves itself as it's changed. Only changed boxes are sent, and other
// people's changes to other boxes come back, so nobody's work is written over.
//   now()       what's on the page: { box: value }
//   show(data)  puts data on the page
//   lock        the PIN it takes, from pinLock(), if any
function savedSheet({ now, show, lock }) {
  let sheet = "", version = 0, seen = {}, timer, sending = null, failed = false;
  // The database gives names back in its own order, so they're compared sorted.
  const copy = o => JSON.parse(JSON.stringify(o)), sorted = (k, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v;
  const same = (a, b) => a === b || JSON.stringify(a, sorted) === JSON.stringify(b, sorted);
  const changes = (from, to) => ({ set: Object.fromEntries(Object.entries(to).filter(([k, v]) => !same(from[k], v))), unset: Object.keys(from).filter(k => !(k in to)) });
  const some = d => Object.keys(d.set).length + d.unset.length > 0;
  const put = (data, { set, unset }) => { const all = { ...data, ...set }; for (const k of unset) delete all[k]; return all; };
  const waiting = () => !!sheet && some(changes(seen, copy(now())));
  // Takes in what the server has, under whatever was changed here since "mine".
  function take(got, mine) {
    const here = copy(now()), all = put(got.data || {}, changes(mine, here));
    version = got.version;
    seen = got.data || {};
    if (some(changes(here, all))) show(all);
  }
  async function send(last) {
    while (waiting()) {
      if (lock && !lock.open) { lock.close(); throw Error("locked"); }
      const mine = copy(now()), first = !version, d = first ? { set: mine, unset: [] } : changes(seen, mine);
      const r = await fetch("api/saved", { method: "PUT", keepalive: !!last, headers: { "Content-Type": "application/json", ...(lock && { Authorization: `Bearer ${lock.pass}` }) }, body: JSON.stringify({ sheet, first, ...d }) });
      if (r.status === 401) { lock?.close(); throw Error("locked"); }
      const got = await r.json();
      // Someone else started this one first: theirs, with the changes made here on top.
      if (r.status === 409) take(got, got.data ? seen : {});
      else if (!r.ok) throw Error(`save ${r.status}`);
      else take(got, mine);
    }
  }
  const problem = () => { const any = savedSheet.all.some(s => s.failed); document.querySelector("#save-problem").hidden = !any; };
  function save(last) {
    clearTimeout(timer);
    return sending ||= send(last).then(() => { failed = false; }, e => {
      failed = e.message !== "locked";
      if (failed) timer = setTimeout(() => save().catch(() => {}), 5000);
      throw e;
    }).finally(() => { sending = null; problem(); });
  }
  const me = {
    get version() { return version; },
    get failed() { return failed; },
    waiting,
    // Starts on a sheet the server gave back. Without one there, the page begins with "blank",
    // and nothing is saved until something's changed.
    begin(name, got, blank) {
      clearTimeout(timer);
      sheet = name;
      version = got.version;
      show(got.data || blank);
      seen = copy(now());
    },
    changed() {
      if (!waiting()) return;
      clearTimeout(timer);
      timer = setTimeout(() => save().catch(() => {}), 600);
    },
    // Saves right away. Fails if it couldn't.
    save,
    // Takes in what someone else changed.
    update(got) { if (!sending && !waiting() && got.version > version) take(got, copy(now())); },
  };
  savedSheet.all.push(me);
  return me;
}
savedSheet.all = [];

// Keeps an open page up to date: when it's looked at again, and every 30 seconds while in use.
function keepFresh(refresh) {
  let used = Date.now(), last = Date.now();
  const look = () => { if (!document.hidden && Date.now() - last > 3000) { last = Date.now(); refresh().catch(() => {}); } };
  for (const on of ["pointerdown", "keydown", "scroll"]) addEventListener(on, () => { used = Date.now(); }, { passive: true, capture: true });
  addEventListener("focus", look);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) savedSheet.all.forEach(s => s.waiting() && s.save(true).catch(() => {}));
    else look();
  });
  setInterval(() => { if (Date.now() - used < 3e5) look(); }, 30000);
  addEventListener("beforeunload", e => { if (savedSheet.all.some(s => s.failed && s.waiting())) e.preventDefault(); });
}

// Opens a sheet, with the page out of use until it's here. load() does the reading.
function openingSheets(load) {
  const main = document.querySelector("main"), root = document.documentElement;
  const box = document.createElement("div");
  box.id = "no-open"; box.hidden = true; box.setAttribute("role", "alert");
  box.innerHTML = `<p><b>This didn't load.</b> Check your internet and try again.</p><button type="button">Try again</button>`;
  main.querySelector(".week").before(box);
  let turn = 0;
  return async function open(...what) {
    const mine = ++turn, again = () => open(...what);
    box.hidden = true;
    root.classList.add("loading");
    main.querySelector(".sheet-wrap").inert = true;
    try {
      // What's typed on the one before is saved first.
      await Promise.all(savedSheet.all.filter(s => s.waiting()).map(s => s.save()));
      const show = await load(...what);
      if (mine !== turn) return false;
      show();
    } catch (e) {
      if (mine !== turn) return false;
      if (e.message === "locked") { // Something typed still needs the PIN, so stay on this one.
        root.classList.remove("loading");
        main.querySelector(".sheet-wrap").inert = false;
        return false;
      }
      console.warn(e);
      box.hidden = false;
      box.querySelector("button").onclick = again;
      return false;
    }
    root.classList.remove("loading");
    main.querySelector(".sheet-wrap").inert = false;
    return true;
  };
}

// The schedule's PIN. The server checks it and gives a pass, kept until this tab is closed.
//   panel      where it says whether changes can be made
//   changed()  runs when it's locked or unlocked
function pinLock({ panel, changed }) {
  const KEY = "schedule-pass";
  let pass = "";
  try { pass = sessionStorage.getItem(KEY) || ""; } catch {}
  const good = () => +pass.split(".")[0] > Date.now();
  const box = document.createElement("dialog");
  box.id = "pin"; box.className = "popup";
  box.setAttribute("aria-labelledby", "pin-title");
  box.innerHTML = `<form><h2 id="pin-title">Enter the PIN</h2><p>You need it to change the schedule.</p>
    <input id="pin-code" type="password" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="PIN" aria-describedby="pin-problem">
    <p id="pin-problem" role="alert"></p>
    <div class="finish"><button type="button" class="done">Cancel</button><button class="done save">Unlock</button></div></form>`;
  document.querySelector(".dock").after(box);
  const code = box.querySelector("#pin-code"), problem = box.querySelector("#pin-problem");
  let then = null, busy = false;
  function set(to) {
    pass = to;
    try { if (to) sessionStorage.setItem(KEY, to); else sessionStorage.removeItem(KEY); } catch {}
    draw();
    changed();
  }
  function draw() {
    const open = good();
    document.documentElement.classList.toggle("locked", !open);
    panel.innerHTML = open ? `<p><b>You can change the schedule.</b> Everyone sees your changes.</p><button type="button">Lock it</button>`
      : `<p><b>The schedule is locked.</b> You can look at it and print it.</p><button type="button" class="unlock">Enter PIN to edit</button>`;
  }
  // after() runs once it's unlocked.
  function ask(after) {
    if (box.open) return;
    then = after;
    code.value = problem.textContent = "";
    box.showModal();
    code.focus();
  }
  async function check() {
    if (busy || !code.value) return;
    busy = true;
    problem.textContent = "";
    try {
      const r = await fetch("api/pin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pin: code.value }) });
      if (r.ok) {
        set((await r.json()).pass);
        const next = then;
        box.close();
        next?.();
      } else {
        problem.textContent = r.status === 401 ? "That's not the PIN. Try again." : r.status === 429 ? "Too many wrong tries. Wait 15 minutes." : "That didn't work. Try again in a minute.";
        code.value = "";
        code.focus();
      }
    } catch { problem.textContent = "That didn't work. Check your internet and try again."; }
    busy = false;
  }
  box.addEventListener("submit", e => { e.preventDefault(); check(); });
  code.addEventListener("input", () => { code.value = code.value.replace(/\D/g, ""); if (code.value.length === 4) check(); });
  box.querySelector("[type=button]").addEventListener("click", () => box.close());
  box.addEventListener("close", () => { then = null; });
  const me = {
    get open() { return good(); },
    get pass() { return pass; },
    ask,
    // The server turned the pass down: what was typed stays until the PIN's entered again.
    close() { set(""); ask(() => savedSheet.all.forEach(s => s.changed())); },
    draw,
  };
  panel.addEventListener("click", async e => {
    if (!e.target.closest("button")) return;
    if (!good()) return ask();
    try { await Promise.all(savedSheet.all.filter(s => s.waiting()).map(s => s.save())); } catch { return void toast("Your last change isn't saved yet. Try again in a moment."); }
    set("");
  });
  return me;
}
