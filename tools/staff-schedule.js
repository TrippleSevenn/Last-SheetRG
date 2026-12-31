// Makes the blank forms/staff-schedule.pdf. Run after changing schedule-sheet.js:
// node tools/staff-schedule.js
const fs = require("fs"), path = require("path");
globalThis.window = globalThis;
for (const f of ["assets/letters", "assets/schedule-letters", "sheet-draw", "schedule-sheet"]) require(`../${f}.js`);
const PDFLib = require("../assets/vendor/pdf-lib.min.js");
SCHEDULE.pdf(PDFLib, SCHEDULE.sheet()).then(bytes => fs.writeFileSync(path.join(__dirname, "../forms/staff-schedule.pdf"), bytes));
