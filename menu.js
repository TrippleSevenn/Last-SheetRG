// The Weekly Menu page: type on the menu, then print it. What's typed is saved
// in this browser only, until Clear is clicked. It's never sent anywhere.
(() => {
  const $ = s => document.querySelector(s), { PAGE, DAYS, ROWS, FIELDS, clean, sheet, svg, pdf } = window.MENU;
  const fields = $("#fields"), pic = $("#menu-pic"), days = $("#days"), qty = $("#qty");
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
    const n = copies();
    $("#print").textContent = n > 1 ? `Print ${n} menus` : "Print menu";
    document.querySelectorAll("[data-week]").forEach(b => b.setAttribute("aria-pressed", week === iso(satOf(b.dataset.week))));
    remember();
  }
  // Puts data back into the boxes after something other than typing changed it.
  function fill() {
    fields.querySelectorAll("textarea").forEach(t => t.value = data[t.dataset.id] || "");
    draw();
  }
  // Saves the menu as it's typed. Storage can be turned off: then it's just not kept.
  const KEY = "weekly-menu";
  function remember() {
    if (ready) try { localStorage.setItem(KEY, JSON.stringify({ data, red, day, week, qty: copies() })); } catch {}
  }
  function recall() {
    let old;
    try { old = JSON.parse(localStorage.getItem(KEY)); } catch {}
    ({ data, red, day, week } = old?.data ? old : { data: { title: "NEW VIEW" }, red: [], day: 0, week: "" });
    qty.value = old?.qty || 1;
    // With no food typed yet, an old week is no use: start on this one.
    const typed = Object.keys(data).some(id => FIELDS[id]?.row && data[id].trim());
    if (!week || (!typed && week < iso(satOf(0)))) return setWeek(satOf(0));
    $("#start").value = week;
    fill();
  }
  const copies = () => Math.min(100, Math.max(1, Math.floor(qty.value) || 1));

  // Menu weeks run Saturday to Friday: any date picks the week it falls in.
  function setWeek(date) {
    const at = i => new Date(date.getFullYear(), date.getMonth(), date.getDate() - (date.getDay() + 1) % 7 + i);
    const long = d => `${d.toLocaleDateString("en-US", { month: "long" })} ${d.getDate()}${[11, 12, 13].includes(d.getDate()) ? "th" : ["th", "st", "nd", "rd"][d.getDate() % 10] || "th"}`;
    const short = d => `${d.getMonth() + 1}/${d.getDate()}`, a = at(0), b = at(6), split = a.getFullYear() !== b.getFullYear();
    DAYS.forEach((_, i) => data[`date-${i}`] = short(at(i)));
    data.range = `${long(a)}${split ? `, ${a.getFullYear()}` : ""} - ${long(b)}, ${b.getFullYear()}`;
    data.weekOf = short(a);
    data.year = split ? `${a.getFullYear()} - ${b.getFullYear()}` : String(a.getFullYear());
    week = iso(a);
    $("#start").value = week;
    fill();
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

  async function bytes(n) {
    if (!window.PDFLib) await loadScript("assets/vendor/pdf-lib.min.js");
    return pdf(PDFLib, sheet(data, red), n);
  }
  const make = async () => URL.createObjectURL(new Blob([await bytes(copies())], { type: "application/pdf" }));
  const fileName = () => `weekly-menu${week && "-" + week}`;
  function save(href, name) {
    const a = document.createElement("a");
    a.href = href;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
  }

  // Share: a website can't attach a file to an Outlook email itself, so this makes
  // an unsent email with the menu in it, which opens in Outlook ready to address.
  // Phones have a share menu that takes the PDF directly. One copy, whatever the quantity.
  const subject = () => `Weekly Menu ${data.range || ""}`.replace(/\s+/g, " ").trim();
  const b64 = u8 => { let s = ""; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s); };
  const lines = s => s.replace(/.{76}(?=.)/g, "$&\r\n");
  function email(menu) {
    const text = s => b64(new TextEncoder().encode(s)), edge = "=_weekly_menu";
    return ["X-Unsent: 1", `Subject: =?UTF-8?B?${text(subject())}?=`, "MIME-Version: 1.0", `Content-Type: multipart/mixed; boundary="${edge}"`, "",
      `--${edge}`, "Content-Type: text/html; charset=utf-8", "Content-Transfer-Encoding: base64", "", lines(text("<html><body><p>Hello,</p><p>The weekly menu is attached.</p></body></html>")),
      `--${edge}`, `Content-Type: application/pdf; name="${fileName()}.pdf"`, "Content-Transfer-Encoding: base64", `Content-Disposition: attachment; filename="${fileName()}.pdf"`, "", lines(b64(menu)),
      `--${edge}--`, ""].join("\r\n");
  }
  async function share() {
    let menu;
    try { menu = await bytes(1); } catch { return void toast("That didn't load. Check your connection and try again."); }
    const file = new File([menu], `${fileName()}.pdf`, { type: "application/pdf" });
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: subject() }); }
      catch (e) { if (e.name !== "AbortError") toast("Tap Share once more."); }
      return;
    }
    save(URL.createObjectURL(new Blob([email(menu)], { type: "message/rfc822" })), `${fileName()}.eml`);
    $("#shared-file").textContent = `${fileName()}.eml`;
    $("#shared").showModal();
  }
  $("#shared-done").addEventListener("click", () => $("#shared").close());
  $("#share-plain").addEventListener("click", async () => {
    save(URL.createObjectURL(new Blob([await bytes(1)], { type: "application/pdf" })), `${fileName()}.pdf`);
    location.href = `mailto:?subject=${encodeURIComponent(subject())}`;
  });
  qty.addEventListener("input", draw);
  qty.addEventListener("focus", () => qty.select());
  qty.addEventListener("blur", () => qty.value = copies());
  $(".dock").addEventListener("click", async e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.step) { qty.value = Math.min(100, Math.max(1, copies() + +b.dataset.step)); draw(); }
    else if (b.id === "print") printPdf(make);
    else if (b.id === "share") share();
    else if (b.id === "download") {
      let href;
      try { href = await make(); } catch { return void toast("That didn't load. Check your connection and try again."); }
      save(href, `${fileName()}.pdf`);
    } else if (b.id === "clear" && confirm("Clear the whole menu and start over?")) {
      try { localStorage.removeItem(KEY); } catch {}
      load();
    }
  });
  function load() {
    ready = false;
    recall();
    ready = true;
  }
  load();
  // A refresh puts the browser's own old text back in the boxes, so fill them again after it.
  addEventListener("pageshow", () => fill());
  // The menu open in two tabs stays the same in both.
  addEventListener("storage", e => { if (e.key === KEY || e.key === null) load(); });
})();
