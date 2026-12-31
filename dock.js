// The bar at the bottom of the weekly menu and staff schedule pages:
// clear, quantity, download, share and print.
//   pdf(n)    makes the PDF with n copies
//   name()    its file name, without .pdf
//   subject() the subject of the email
//   thing     what it's called, like "menu"
//   clear()   starts over; changed() runs when the quantity changes
function dock({ pdf, name, subject, thing, clear, changed }) {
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

  // Share: a website can't attach a file to an Outlook email itself, so this makes an
  // unsent email with the PDF in it, which opens in Outlook ready to address. Phones
  // have a share menu that takes the PDF directly. One copy, whatever the quantity.
  const box = document.createElement("dialog");
  box.id = "shared";
  box.setAttribute("aria-labelledby", "shared-title");
  box.innerHTML = `<h2 id="shared-title">Your email is ready</h2>
    <ol class="how"><li>Open the file that just downloaded: <b id="shared-file"></b></li><li>Outlook opens with the ${thing} attached</li><li>Type who it's going to and press Send</li></ol>
    <p>PDF not attached, or Outlook didn't open? <button type="button" id="share-plain">Start a blank email instead</button> The PDF downloads too, so you can drag it in.</p>
    <button type="button" id="shared-done">Done</button>`;
  bar.after(box);
  const b64 = u8 => { let s = ""; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(s); };
  const lines = s => s.replace(/.{76}(?=.)/g, "$&\r\n");
  function email(file) {
    const text = s => b64(new TextEncoder().encode(s)), edge = "=_rising_ground";
    return ["X-Unsent: 1", `Subject: =?UTF-8?B?${text(subject())}?=`, "MIME-Version: 1.0", `Content-Type: multipart/mixed; boundary="${edge}"`, "",
      `--${edge}`, "Content-Type: text/html; charset=utf-8", "Content-Transfer-Encoding: base64", "", lines(text(`<html><body><p>Hello,</p><p>The ${thing} is attached.</p></body></html>`)),
      `--${edge}`, `Content-Type: application/pdf; name="${name()}.pdf"`, "Content-Transfer-Encoding: base64", `Content-Disposition: attachment; filename="${name()}.pdf"`, "", lines(b64(file)),
      `--${edge}--`, ""].join("\r\n");
  }
  async function share() {
    let made;
    try { made = await bytes(1); } catch { return void toast("That didn't load. Check your connection and try again."); }
    const file = new File([made], `${name()}.pdf`, { type: "application/pdf" });
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: subject() }); }
      catch (e) { if (e.name !== "AbortError") toast("Tap Share once more."); }
      return;
    }
    save(address(email(made), "message/rfc822"), `${name()}.eml`);
    box.querySelector("#shared-file").textContent = `${name()}.eml`;
    box.showModal();
  }
  box.querySelector("#shared-done").addEventListener("click", () => box.close());
  box.querySelector("#share-plain").addEventListener("click", async () => {
    save(address(await bytes(1), "application/pdf"), `${name()}.pdf`);
    location.href = `mailto:?subject=${encodeURIComponent(subject())}`;
  });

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
