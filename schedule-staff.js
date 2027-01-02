// "Edit full-time staff" on the staff schedule page: who is full-time, and the shifts they're
// always on. Every new schedule starts with them. Changes are made on a copy until Save.
//   current()  { usual, names }: the usual schedule (line -> name) and the names to pick from
//   save({ usual, renamed, added, gone })  renamed: [[old, new]]; gone: no longer full-time
function editingStaff({ button, current, bare, save }) {
  const DAYS = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"], LONG = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], HOURS = ["8am–4pm", "4pm–12am", "12am–8am"];
  const box = document.createElement("dialog");
  box.id = "full-time"; box.className = "popup";
  box.setAttribute("aria-labelledby", "staff-title");
  document.querySelector(".dock").after(box);
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  let usual, people, open; // people: { was, name, sup }, was being the name before any change.

  const make = (tag, props = {}, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; };
  const shifts = p => Object.keys(usual).filter(id => usual[id].who === p);
  const lines = (p, tour) => (p.sup ? [4] : [0, 1, 2, 3]).map(s => `${tour}-${s}`);

  function start() {
    const now = current();
    usual = {}; people = []; open = null;
    for (const [id, text] of Object.entries(now.usual)) {
      if (!/^\d-\d-\d-\d$/.test(id)) continue;
      const sup = id.endsWith("4"), name = bare(text);
      let p = people.find(p => p.sup === sup && same(p.name, name));
      if (!p) people.push(p = { was: name, name, sup });
      usual[id] = { who: p, note: text.slice(name.length) }; // A note like OC stays with its shift.
    }
    people.sort((a, b) => a.name.localeCompare(b.name));
    box.innerHTML = `<h2 id="staff-title">Full-time staff</h2>
      <p>These people are already in place on every new schedule. Click <b>Shifts</b> to pick when someone always works.</p>
      <h3>Staff</h3><div class="people" data-sup="0"></div><form class="add" data-sup="0"><input list="staff-known" maxlength="36" autocomplete="off" aria-label="Full-time staff to add" placeholder="Name"><button>Add</button></form>
      <h3>Supervisors</h3><div class="people" data-sup="1"></div><form class="add" data-sup="1"><input list="sup-known" maxlength="36" autocomplete="off" aria-label="Supervisor to add" placeholder="Name, like MS. LEE"><button>Add</button></form>
      <datalist id="staff-known"></datalist><datalist id="sup-known"></datalist>
      <p class="problem" role="alert"></p>
      <div class="finish"><button type="button" class="done" data-act="cancel">Cancel</button><button type="button" class="done save" data-act="save">Save</button></div>`;
    for (const k of ["staff", "sup"]) box.querySelector(`#${k}-known`).append(...now.names[k].filter(n => !people.some(p => same(p.name, n))).map(n => new Option(n, n)));
    draw();
    box.showModal();
    box.scrollTop = 0;
  }
  function draw() {
    const top = box.scrollTop;
    for (const list of box.querySelectorAll(".people")) {
      list.replaceChildren(...people.filter(p => p.sup === (list.dataset.sup === "1")).map(card));
      if (!list.children.length) list.append(make("p", { textContent: "Nobody yet." }));
    }
    box.scrollTop = top; // Where they were, or at the person whose shifts just opened.
    const days = box.querySelector(".grids");
    if (days && (days.getBoundingClientRect().bottom > box.querySelector(".finish").getBoundingClientRect().top || days.getBoundingClientRect().top < box.getBoundingClientRect().top)) days.closest(".person").scrollIntoView({ block: "start" });
  }
  function card(p) {
    const many = shifts(p).length, row = make("div", { className: "person" });
    const name = make("input", { value: p.name, maxLength: 36, autocomplete: "off" });
    name.setAttribute("aria-label", `${p.name}'s name`);
    name.addEventListener("input", () => { p.name = p.sup ? name.value.toUpperCase() : name.value; });
    const pick = make("button", { type: "button", className: "when", textContent: `Shifts (${many})` });
    pick.setAttribute("aria-expanded", open === p);
    pick.addEventListener("click", () => { open = open === p ? null : p; draw(); [...box.querySelectorAll(".when")].find(b => b.ariaExpanded === "true")?.focus({ preventScroll: true }); });
    const off = make("button", { type: "button", className: "off", textContent: "Remove" });
    off.setAttribute("aria-label", `Take ${p.name} off full-time`);
    off.addEventListener("click", () => {
      for (const id of shifts(p)) delete usual[id];
      people = people.filter(o => o !== p);
      if (open === p) open = null;
      draw();
    });
    row.append(name, pick, off);
    if (open === p) row.append(grid(p, pick));
    return row;
  }
  function grid(p, pick) {
    const all = make("div", { className: "grids" });
    for (let w = 0; w < 2; w++) {
      const table = make("div", { className: "grid" }, make("b", { textContent: `Week ${w + 1}` }), ...DAYS.map(d => make("span", { textContent: d })));
      for (let t = 0; t < 3; t++) {
        table.append(make("span", { className: "hours", textContent: HOURS[t] }));
        for (let d = 0; d < 7; d++) {
          const tour = `${w}-${d}-${t}`, b = make("button", { type: "button" });
          const show = () => {
            const on = lines(p, tour).some(id => usual[id]?.who === p), free = lines(p, tour).some(id => !usual[id]), other = p.sup && !on && usual[`${tour}-4`]?.who.name;
            b.setAttribute("aria-pressed", on);
            b.textContent = on ? "✓" : "";
            b.disabled = !on && !free && !p.sup;
            b.classList.toggle("taken", !!other);
            b.title = b.disabled ? "All 4 lines are full" : other ? `${other} is here now` : "";
            b.setAttribute("aria-label", `Week ${w + 1} ${LONG[d]}, ${HOURS[t]}${b.title ? `. ${b.title}` : ""}`);
          };
          b.addEventListener("click", () => {
            const at = lines(p, tour).filter(id => usual[id]?.who === p);
            if (at.length) at.forEach(id => delete usual[id]);
            else usual[lines(p, tour).find(id => !usual[id]) || `${tour}-4`] = { who: p, note: "" };
            show();
            pick.textContent = `Shifts (${shifts(p).length})`;
          });
          show();
          table.append(b);
        }
      }
      all.append(table);
    }
    if (p.sup) all.append(make("p", { textContent: "A dot means another supervisor has that shift. Tapping it gives it to this one." }));
    return all;
  }
  const say = text => { box.querySelector(".problem").textContent = text; };
  box.addEventListener("submit", e => {
    e.preventDefault();
    const input = e.target.querySelector("input"), sup = e.target.dataset.sup === "1", typed = input.value.trim(), name = bare(sup ? typed.toUpperCase() : typed);
    if (!name) return void input.focus();
    let p = people.find(p => p.sup === sup && same(p.name, name));
    if (!p) people.push(p = { was: null, name, sup });
    input.value = "";
    open = p; // Straight to picking shifts.
    say("");
    draw();
  });
  function finish() {
    const left = [...box.querySelectorAll(".add input")].find(i => i.value.trim());
    if (left) { say(`Click Add to add ${left.value.trim()}, or empty that box.`); return left.focus(); }
    for (const p of people) {
      p.name = bare(p.name.trim());
      const problem = !p.name ? "A name is empty. Type it, or click Remove." : people.some(o => o !== p && o.sup === p.sup && same(o.name, p.name)) ? `${p.name} is there twice.` : !shifts(p).length ? `Pick at least one shift for ${p.name}, or click Remove.` : "";
      if (!problem) continue;
      open = p.name ? p : open;
      draw();
      say(problem);
      return box.querySelector(".problem").scrollIntoView({ block: "nearest" });
    }
    const before = Object.entries(current().usual).filter(([id]) => /^\d/.test(id)).map(([, name]) => bare(name)); // Not the per-diems line.
    save({
      usual: Object.fromEntries(Object.entries(usual).map(([id, { who, note }]) => [id, who.name + note])),
      renamed: people.filter(p => p.was && p.was !== p.name).map(p => [p.was, p.name]),
      added: people.map(p => p.name),
      gone: before.filter(n => !people.some(p => (p.was && same(p.was, n)) || same(p.name, n))),
    });
    box.close();
  }
  box.addEventListener("click", e => {
    const act = e.target.dataset?.act;
    if (act === "cancel") box.close();
    if (act === "save") finish();
  });
  button.addEventListener("click", start);
}
