// The save timer on the weekly menu and staff schedule pages. What's filled in stays saved in
// this browser until a few days after its last change, then clears itself for a new one. The
// one that was cleared can be brought back, until the next one is cleared.
//   parts       what makes up a sheet in the saved data, like ["data", "week"]
//   contents()  those parts as they are now; filled() is whether anything's been filled in
//   save()      stores everything, timer included (see saved); load() reads it again
//   restore(sheet) puts back a cleared one
function keeping({ thing, parts, contents, filled, save, load, restore }) {
  const DAY = 864e5, MOST = 60;
  let days = 3, at = 0, last = null, seen, wiped = false;
  const panel = document.querySelector("#keep");
  panel.innerHTML = `<p id="keep-note"></p>
    <div class="keep-time" role="group" aria-label="How long it stays saved"><span>Keep it for</span><b id="keep-days" aria-live="polite"></b>
      <button type="button" data-more="1" aria-label="More time">▲</button><button type="button" data-more="-1" aria-label="Less time">▼</button></div>
    <button type="button" id="bring-back">Bring back the last ${thing}</button>`;
  const late = () => at > 0 && Date.now() >= at + days * DAY;
  function show() {
    const many = `${days} day${days === 1 ? "" : "s"}`, end = new Date(at + days * DAY);
    panel.querySelector("#keep-days").textContent = many;
    panel.querySelector("#keep-note").innerHTML = at
      ? `<b>Saved on this computer.</b> Come back and change it any time. It clears by itself on <b>${end.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} at ${end.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</b>. Each change starts the ${many} over.`
      : `<b>Ready for a new ${thing}.</b> Once you start, it stays saved on this computer for ${many} after your last change, or until you click Clear.`;
    panel.querySelector("[data-more='1']").disabled = days >= MOST;
    panel.querySelector("[data-more='-1']").disabled = days <= 1;
    panel.querySelector("#bring-back").hidden = !last;
  }
  panel.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (b?.dataset.more) {
      days = Math.min(MOST, Math.max(1, days + +b.dataset.more));
      // Counted from now, so less time never clears it on the spot.
      if (at) at = Date.now();
      save();
    } else if (b?.id === "bring-back") {
      if (filled() && !confirm(`Replace the ${thing} that's here with the last one?`)) return;
      const sheet = last;
      last = null;
      at = 0;
      restore(sheet);
      toast(`Your last ${thing} is back.`);
    }
  });
  // A page left open clears too, but never while someone's typing.
  function check() {
    if (!late() || document.activeElement?.matches("[data-id], .message")) return;
    load();
    toast(`The ${thing} was cleared for a new one.`);
  }
  setInterval(check, 30000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
  return {
    // Takes the timer out of the saved data, and gives back what's left to use.
    take(old) {
      if (old?.keep >= 1) days = Math.min(MOST, Math.floor(old.keep));
      at = old?.at > 0 ? Math.min(old.at, Date.now()) : 0;
      last = old?.last && typeof old.last === "object" ? old.last : null;
      seen = undefined;
      wiped = late();
      if (!wiped) return old;
      last = Object.fromEntries(parts.map(k => [k, old[k]]));
      at = 0;
      return Object.fromEntries(Object.entries(old).filter(([k]) => !parts.includes(k)));
    },
    get wiped() { return wiped; },
    // What to store with the rest. A change since last time starts the timer over.
    saved() {
      const sheet = JSON.stringify(contents());
      if (!filled()) at = 0;
      else if (!at || (seen !== undefined && sheet !== seen)) at = Date.now();
      seen = sheet;
      show();
      return { keep: days, at, last };
    },
  };
}
