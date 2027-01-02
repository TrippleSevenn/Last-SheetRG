// Where the Weekly Menu and the Staff Schedule are saved.
//
//   "database"  Everyone sees the same ones, on any computer. Changing the schedule takes the PIN.
//   "browser"   Nothing is stored online. Each browser keeps its own for a few days, with the
//               save timer, "Bring back the last one" and no PIN, just as it was before.
//
// To go back, change the word below to "browser". Nothing else has to change: the pages show
// what belongs to each way, and the server (api/) stops answering.
globalThis.SAVE_IN = "database";

// Lets the style sheets show and hide what belongs to each way (.in-database, .db-only).
globalThis.document?.documentElement.classList.toggle("in-database", globalThis.SAVE_IN === "database");
