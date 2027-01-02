// "Upload a PDF or scan" on the staff schedule page: puts a printed schedule back on the page
// so it can be changed. Everything happens in this browser; the file is never sent anywhere.
// A PDF saved from this site carries its own names, so that comes back exactly. Anything else
// is read from the picture by schedule-scan.js, and lines it isn't sure of are shown to check.
//   names()     { staff, sup } to look for
//   started(read) whether there's work here to lose, or null to stop
//   noDates()   what to say when its dates can't be read
//   apply(read) puts { data, start } on the page; done(lines) takes the checked lines
function uploading({ button, names, started, noDates, apply, done }) {
  const MOST = 2200, TOURS = window.SCHEDULE.TOURS, DAYS = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  const pick = document.createElement("input");
  pick.type = "file"; pick.accept = "application/pdf,image/*"; pick.hidden = true; pick.id = "upload-file";
  button.after(pick);
  const box = document.createElement("dialog");
  box.id = "uploaded"; box.className = "popup";
  box.setAttribute("aria-labelledby", "upload-title");
  document.querySelector(".dock").after(box);
  const show = html => { box.innerHTML = html; if (!box.open) box.showModal(); };
  const need = async (ready, src) => { if (!ready()) await loadScript(src); };

  function canvasOf(w, h, draw) {
    const c = document.createElement("canvas");
    c.width = Math.round(w); c.height = Math.round(h);
    const g = c.getContext("2d", { willReadFrequently: true });
    g.fillStyle = "#fff";
    g.fillRect(0, 0, c.width, c.height);
    return Promise.resolve(draw(g, c)).then(() => c);
  }
  // The names a PDF from this site carries.
  async function carried(bytes) {
    await need(() => window.PDFLib, "assets/vendor/pdf-lib.min.js");
    try {
      const said = (await PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false })).getKeywords() || "";
      return said.startsWith("schedule:") ? JSON.parse(said.slice(9)) : null;
    } catch { return null; }
  }
  async function* pictures(file, bytes) {
    if (!bytes) {
      const img = await createImageBitmap(file), k = Math.min(1, MOST / Math.max(img.width, img.height));
      yield canvasOf(img.width * k, img.height * k, g => { g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, g.canvas.width, g.canvas.height); });
      return;
    }
    const pdfjs = await import(new URL("assets/vendor/pdf.min.mjs", document.baseURI));
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("assets/vendor/pdf.worker.min.mjs", document.baseURI).href;
    const doc = await pdfjs.getDocument({ data: bytes }).promise;
    for (let n = 1; n <= Math.min(4, doc.numPages); n++) {
      const page = await doc.getPage(n), size = page.getViewport({ scale: 1 }), viewport = page.getViewport({ scale: MOST / Math.max(size.width, size.height) });
      yield canvasOf(viewport.width, viewport.height, g => page.render({ canvasContext: g, viewport }).promise);
    }
  }
  async function read(file) {
    const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer()), isPdf = String.fromCharCode(...head).includes("%PDF");
    const bytes = isPdf && new Uint8Array(await file.arrayBuffer());
    const exact = isPdf && await carried(bytes);
    if (exact?.data) return { ...exact, unsure: [], foot: true };
    await need(() => window.readSchedule, "schedule-scan.js");
    for await (const canvas of pictures(file, bytes)) {
      const found = await window.readSchedule(canvas, names());
      if (found) return found;
    }
    return null;
  }

  const where = id => { const [w, d, t, s] = id.split("-").map(Number); return `Week ${w + 1}, ${DAYS[d]}, ${TOURS[t]}, ${s === 4 ? "supervisor" : `line ${s + 1}`}`; };
  function report({ data, start, unsure, foot }) {
    const many = Object.keys(data).filter(id => /^\d-\d-\d-\d$/.test(id)).length, close = unsure.length ? "Put them in" : "Done";
    const extra = [!start && noDates(), !foot && "The line at the bottom (per-diems and vacation) wasn't clear. Check it on the page."].filter(Boolean);
    show(`<h2 id="upload-title">${unsure.length ? `Check ${unsure.length === 1 ? "1 line" : `${unsure.length} lines`}` : "Your schedule is in"}</h2>
      <p>${many} names were read.${unsure.length ? " These lines weren't clear. Look at each picture and type what it says, or leave it empty." : ""} Look over the schedule before you print or send it.</p>
      ${extra.map(t => `<p><b>${t}</b></p>`).join("")}
      <div class="checks"></div><button type="button" class="done" id="upload-done">${close}</button>`);
    const list = box.querySelector(".checks"), { staff, sup } = names();
    for (const [k, l] of [["staff", staff], ["sup", sup]]) { const d = document.createElement("datalist"); d.id = `known-${k}`; d.append(...l.map(n => new Option(n, n))); list.append(d); }
    for (const { id, guess, picture } of unsure) {
      const row = document.createElement("label"), img = new Image(), t = document.createElement("input");
      img.src = picture; img.alt = "This line on the paper";
      t.value = guess; t.maxLength = 40; t.autocomplete = "off"; t.dataset.line = id;
      t.setAttribute("list", id.endsWith("4") ? "known-sup" : "known-staff");
      row.append(where(id), img, t);
      list.append(row);
    }
    box.querySelector("#upload-done").focus();
  }
  box.addEventListener("click", e => { if (e.target.closest("button")) box.close(); });
  // However it's closed, what was typed goes in.
  box.addEventListener("close", () => { const lines = [...box.querySelectorAll("[data-line]")].map(t => [t.dataset.line, t.value]); if (box.querySelector(".checks")) done(lines); box.innerHTML = ""; });

  let busy = false;
  button.addEventListener("click", () => { pick.value = ""; pick.click(); });
  pick.addEventListener("change", async () => {
    const file = pick.files[0];
    if (!file || busy) return;
    busy = true;
    show(`<h2 id="upload-title">Reading the schedule…</h2><p role="status">This takes a few seconds. The file stays on this ${matchMedia("(pointer: coarse)").matches ? "phone" : "computer"}.</p>`);
    try {
      const found = await read(file), here = found && await started(found);
      if (!found) show(`<h2 id="upload-title">That didn't look like the staff schedule</h2><p>Use a PDF, a scan or a photo of the whole page, taken from straight above in good light.</p><button type="button" class="done">OK</button>`);
      else if (here === null || here && !confirm("Replace the schedule that's here with the one you uploaded?")) box.close();
      else { apply(found); report(found); }
    } catch (e) {
      console.warn(e);
      show(`<h2 id="upload-title">That file couldn't be opened</h2><p>Try a PDF, or a JPG or PNG picture.</p><button type="button" class="done">OK</button>`);
    }
    busy = false;
  });
  box.addEventListener("cancel", e => { if (busy) e.preventDefault(); });
}
