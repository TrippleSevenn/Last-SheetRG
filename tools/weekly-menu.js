// Makes the blank forms/weekly-menu.pdf. Run after changing menu-sheet.js:
// node tools/weekly-menu.js
const fs = require("fs"), path = require("path");
globalThis.window = globalThis;
require("../assets/letters.js");
require("../sheet-draw.js");
require("../menu-sheet.js");
const PDFLib = require("../assets/vendor/pdf-lib.min.js");
MENU.pdf(PDFLib, MENU.sheet({ title: "NEW VIEW" })).then(bytes => fs.writeFileSync(path.join(__dirname, "../forms/weekly-menu.pdf"), bytes));
