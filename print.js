// Shared by the forms page and the menu page: messages, loading and printing.
let toastTimer;
function toast(msg) {
  const el = document.querySelector("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 4000);
}
const loadScript = src => new Promise((ok, no) => {
  const s = document.createElement("script");
  s.src = src; s.onload = ok; s.onerror = no;
  document.head.append(s);
});
// Opens the print window for the PDF that make() resolves to the address of.
async function printPdf(make) {
  // Phones and tablets can't print a PDF from a hidden frame: open it instead.
  const tab = matchMedia("(pointer: coarse)").matches && window.open("", "_blank");
  let src;
  try { src = await make(); }
  catch { tab && tab.close(); return void toast("That didn't load. Check your connection and try again."); }
  if (tab) return void (tab.location = src);
  document.querySelector("#print-frame")?.remove();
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
