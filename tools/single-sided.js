// Marks every PDF in forms/ to print on one side. Run after adding or replacing
// a form: node tools/single-sided.js
const fs = require("fs"), path = require("path");
const { PDFDocument, Duplex } = require("../assets/vendor/pdf-lib.min.js");
const dir = path.join(__dirname, "../forms");
(async () => {
  for (const name of fs.readdirSync(dir).filter(n => n.endsWith(".pdf"))) {
    const file = path.join(dir, name);
    const pdf = await PDFDocument.load(fs.readFileSync(file), { updateMetadata: false });
    const prefs = pdf.catalog.getOrCreateViewerPreferences();
    if (prefs.getDuplex() === Duplex.Simplex) continue;
    prefs.setDuplex(Duplex.Simplex);
    fs.writeFileSync(file, await pdf.save());
    console.log("single-sided:", name);
  }
})();
