// Sending the sheet as a text message, for the weekly menu and staff schedule.
// Phones: a picture of the sheet goes to the phone's share menu, where Messages is.
// Computers can't text, so they show a square code to scan. The whole sheet is packed in
// the code's address, after the #, which browsers don't send to the site: nothing is stored.
//   draw(state)   makes the picture, a PNG
//   message(state) the words to send with it, if any
//   pack()        the sheet's state: { n: file name, d: what's typed, ... }
function texting({ bar, thing, message, draw, pack }) {
  const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
  // Capital letters and digits make a smaller code than other writing does.
  async function write(state) {
    const bytes = await through(new TextEncoder().encode(JSON.stringify(state)), new CompressionStream("deflate-raw"));
    let out = "", bits = 0, n = 0;
    for (const b of bytes) {
      bits = bits << 8 | b; n += 8;
      while (n >= 5) { n -= 5; out += LETTERS[bits >> n & 31]; }
      bits &= 31;
    }
    return n ? out + LETTERS[bits << 5 - n & 31] : out;
  }
  async function read(text) {
    const out = [];
    let bits = 0, n = 0;
    for (const c of text) {
      bits = (bits << 5 | LETTERS.indexOf(c)) & 4095; n += 5;
      if (n >= 8) { n -= 8; out.push(bits >> n & 255); }
    }
    const state = JSON.parse(new TextDecoder().decode(await through(new Uint8Array(out), new DecompressionStream("deflate-raw"))));
    state.d = Object.fromEntries(Object.entries(state.d).filter(([, t]) => typeof t === "string").map(([k, t]) => [k, t.slice(0, 700)]));
    state.n = String(state.n).replace(/[^\w-]/g, "").slice(0, 60);
    return state;
  }

  const button = document.createElement("button");
  button.type = "button"; button.id = "text"; button.textContent = "Text";
  bar.querySelector("#share").after(button);
  const box = document.createElement("dialog");
  box.id = "texting"; box.className = "popup";
  box.setAttribute("aria-labelledby", "text-title");
  bar.after(box);
  const canSend = file => navigator.canShare?.({ files: [file] });
  const asFile = async state => new File([await draw(state)], `${state.n}.png`, { type: "image/png" });
  const show = html => { box.innerHTML = `${html}<button type="button" class="done">Done</button>`; if (!box.open) box.showModal(); };
  async function send(file, text) {
    const both = { files: [file], text };
    try { await navigator.share(text && navigator.canShare(both) ? both : { files: [file] }); }
    catch (e) { if (e.name !== "AbortError") toast("Tap it once more."); }
  }

  // On the phone: the picture, the words that go with it and one button.
  function offer(file, state) {
    show(`<h2 id="text-title">Your ${thing}</h2><img alt="The ${thing}" src="${URL.createObjectURL(file)}">
      ${message ? `<label for="text-words">Your message</label><textarea class="message" id="text-words" rows="6" maxlength="700"></textarea>` : ""}
      ${canSend(file) ? `<button type="button" class="send-text" autofocus>Send as a text</button><p>Then pick Messages and choose who it's going to.</p>${message ? `<p>Message didn't come along? <button type="button" class="plain copy-words">Copy it</button> and paste it in the text.</p>` : ""}` : "<p>Press and hold the picture, then choose Share or Copy.</p>"}`);
    const words = box.querySelector("#text-words");
    if (words) words.value = message(state);
    box.querySelector(".send-text")?.addEventListener("click", () => send(file, words?.value.trim()));
    box.querySelector(".copy-words")?.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(words.value); toast("Message copied."); } catch { words.select(); toast("Press and hold the message to copy it."); }
    });
  }
  async function code() {
    if (!window.qrcode) await loadScript("assets/vendor/qrcode.js");
    const packed = await write(pack()), qr = qrcode(0, "L");
    qr.addData(`${location.origin}${location.pathname}#t=`, "Byte");
    qr.addData(packed, "Alphanumeric");
    qr.make();
    const n = qr.getModuleCount();
    let path = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
    show(`<h2 id="text-title">Text it from your phone</h2>
      <svg class="qr" role="img" aria-label="Code to scan with your phone" viewBox="-4 -4 ${n + 8} ${n + 8}" shape-rendering="crispEdges"><path d="M-4-4h${n + 8}v${n + 8}h-${n + 8}z" fill="#fff"/><path d="${path}"/></svg>
      <ol class="how"><li>Open your phone's camera and point it at the square</li><li>Tap the link that pops up</li><li>Tap “Send as a text” and choose who it's going to</li></ol>`);
  }
  button.addEventListener("click", async () => {
    try {
      if (!matchMedia("(pointer: coarse)").matches) return await code();
      const state = pack(), file = await asFile(state);
      if (canSend(file) && !message) await send(file); else offer(file, state);
    } catch { toast("That didn't load. Check your connection and try again."); }
  });
  box.addEventListener("click", e => { if (e.target.className === "done") box.close(); });
  // Opened from the code. What's saved on this phone is left alone.
  async function scanned() {
    const t = location.hash.match(/^#t=([A-Z2-7]+)$/);
    if (!t) return;
    try { const state = await read(t[1]); offer(await asFile(state), state); } catch { toast("That code didn't work. Try scanning it again."); }
  }
  scanned();
  addEventListener("hashchange", scanned);
}
