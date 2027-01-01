// The bar at the bottom of the weekly menu and staff schedule pages:
// clear, quantity, download, email, text and print.
//   pdf(n)    makes the PDF with n copies
//   pack()    the sheet's state, with what's typed as d (see text.js)
//   art(state) the sheet as a picture: { inner, page }, its SVG and size in points
//   message(state) what to write with it, if there's anything particular to say
//   name()    its file name, without .pdf
//   subject() the subject of the email
//   thing     what it's called, like "menu"
//   clear()   starts over; changed() runs when the quantity changes
function dock({ pdf, pack, art, message, name, subject, thing, clear, changed }) {
  const bar = document.querySelector(".dock"), qty = bar.querySelector("#qty");
  const copies = () => Math.min(100, Math.max(1, Math.floor(qty.value) || 1));
  const bytes = async n => {
    if (!window.PDFLib) await loadScript("assets/vendor/pdf-lib.min.js");
    return pdf(n);
  };
  const address = (data, type) => URL.createObjectURL(new Blob([data], { type }));
  const make = async () => address(await bytes(copies()), "application/pdf");
  function save(href, file) {
    const a = document.createElement("a");
    a.href = href;
    a.download = file;
    document.body.append(a);
    a.click();
    a.remove();
  }

  // Email: a website can't put a file in an Outlook email unless the company's IT lets it
  // into people's mailboxes. So this copies the sheet as a picture and opens a new Outlook
  // email, in Edge where staff are signed in, ready to paste it. Phones have a share menu
  // that takes the PDF directly. One copy, whatever the quantity.
  const phone = matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [new File([""], "a.pdf", { type: "application/pdf" })] });
  const box = document.createElement("dialog");
  box.id = "shared";
  box.setAttribute("aria-labelledby", "shared-title");
  box.innerHTML = `<h2 id="shared-title">Outlook is opening</h2>
    <p>The ${thing} is already copied. In the new email:</p>
    <ol class="how"><li>Type who it's going to</li><li>${message ? "Click under the last line of the message" : "Click in the message"} and press <kbd>Ctrl</kbd> + <kbd>V</kbd></li><li>Press Send</li></ol>
    <p id="copy-failed" hidden>This browser didn't allow copying. Use "Download the PDF" below and drag it into the email.</p>
    <p>Outlook didn't open? <button type="button" class="plain" id="outlook-here">Open it in this browser</button></p>
    <p>Want the PDF attached too? <button type="button" class="plain" id="share-pdf">Download the PDF</button> and drag it into the email.</p>
    <button type="button" id="shared-done">Done</button>`;
  bar.after(box);
  bar.querySelector("#share").textContent = phone ? "Share" : "Email";
  const outlook = () => `https://outlook.office.com/mail/deeplink/compose?subject=${encodeURIComponent(subject())}&body=${encodeURIComponent(message ? `${message(pack())}\n\n` : `Hello,\n\nHere is the ${thing}.\n\n`)}`;
  function open(edge) {
    const a = document.createElement("a");
    // On Windows, this address opens Edge from any other browser. Edge itself ignores it.
    a.href = (edge ? "microsoft-edge:" : "") + outlook();
    if (!edge) { a.target = "_blank"; a.rel = "noopener"; }
    document.body.append(a);
    a.click();
    a.remove();
  }
  async function picture(state = pack()) {
    const { inner, page: [w, h] } = art(state), img = new Image(), canvas = document.createElement("canvas");
    const href = address(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 2}" height="${h * 2}"><rect width="${w}" height="${h}" fill="#fff"/>${inner}</svg>`, "image/svg+xml");
    img.src = href;
    await img.decode();
    canvas.width = w * 2;
    canvas.height = h * 2;
    canvas.getContext("2d").drawImage(img, 0, 0);
    URL.revokeObjectURL(href);
    return new Promise(done => canvas.toBlob(done, "image/png"));
  }
  async function share() {
    if (phone) {
      try { await navigator.share({ files: [new File([await bytes(1)], `${name()}.pdf`, { type: "application/pdf" })], title: subject(), ...(message && { text: message(pack()) }) }); }
      catch (e) { if (e.name !== "AbortError") toast("Tap Share once more."); }
      return;
    }
    let copied = true;
    try { await navigator.clipboard.write([new ClipboardItem({ "image/png": picture() })]); } catch { copied = false; }
    box.querySelector("#copy-failed").hidden = copied;
    box.showModal();
    open(/Windows/.test(navigator.userAgent) && !/Edg\//.test(navigator.userAgent));
  }
  box.addEventListener("click", async e => {
    if (e.target.id === "shared-done") box.close();
    if (e.target.id === "outlook-here") open(false);
    if (e.target.id === "share-pdf") try { save(address(await bytes(1), "application/pdf"), `${name()}.pdf`); } catch { toast("That didn't load. Check your connection and try again."); }
  });

  texting({ bar, thing, message, draw: picture, pack: () => ({ n: name(), ...pack() }) });

  function count() {
    const n = copies();
    bar.querySelector("#print").textContent = n > 1 ? `Print ${n} copies` : `Print ${thing.split(" ").pop()}`;
  }
  const recount = () => { count(); changed(); };
  qty.addEventListener("input", recount);
  qty.addEventListener("focus", () => qty.select());
  qty.addEventListener("blur", () => qty.value = copies());
  bar.addEventListener("click", async e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.step) { qty.value = Math.min(100, Math.max(1, copies() + +b.dataset.step)); recount(); }
    else if (b.id === "print") printPdf(make);
    else if (b.id === "share") share();
    else if (b.id === "clear") clear();
    else if (b.id === "download") {
      try { save(await make(), `${name()}.pdf`); } catch { toast("That didn't load. Check your connection and try again."); }
    }
  });
  return { get copies() { return copies(); }, set copies(n) { qty.value = n; count(); } };
}
