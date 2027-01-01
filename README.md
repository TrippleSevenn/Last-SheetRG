# Rising Ground Staff Forms

A plain HTML/CSS/JS site with no build step. Host the folder on any static host.

## Adding the PDFs

Put each blank form in `forms/` with exactly this file name:

| Form | File name |
| --- | --- |
| Bed Check Sheet, 1st Floor | `bed-check-1st-floor.pdf` |
| Bed Check Sheet, 2nd Floor | `bed-check-2nd-floor.pdf` |
| Sign-In Sheets | `sign-in-sheets.pdf` |
| Contraband Log Sheets | `contraband-log-sheets.pdf` |
| Visitor Log | `visitor-log.pdf` |
| ACS Incident Report | `incident-report.pdf` |
| Rising Ground Incident Report | `rising-ground-incident-report.pdf` |
| Time and Accrual Records | `time-and-accrual-records.pdf` |
| Kinship Discharge Form | `kinship-discharge-form.pdf` |
| Intake Inventory Sheet | `intake-inventory-sheet.pdf` |
| Discharge Inventory Sheet | `discharge-inventory-sheet.pdf` |
| PEX Card Voucher | `pex-card-voucher.pdf` |
| Supervisory Therapeutic Hold Review | `therapeutic-hold-review.pdf` |

The Weekly Menu has its own page, `menu.html`, where the food is typed in. Its layout is in
`menu-sheet.js` and the foods it offers are in `menu-foods.js`; after changing the layout, run `node tools/weekly-menu.js` to remake the blank PDF.

The Staff Schedule works the same way: `schedule.html`, with its layout in `schedule-sheet.js`; after changing it, run
`node tools/staff-schedule.js`. The staff
and their usual places are in `schedule-names.js`, which anyone can read. Changes made on the page stay in the browser.

What's filled in stays in that browser until its timer runs out (`keep.js`, 3 days after the last change unless it's set otherwise).

"Edit full-time staff" (`schedule-staff.js`) changes who starts on every new schedule and on which shifts, in that browser.
`schedule-names.js` has the ones the site begins with; its `extra` staff can be picked but are never placed.

"Upload a PDF or scan" on the schedule page (`schedule-upload.js`) puts a printed schedule back on the page. PDFs saved from
the site carry their own names; scans and photos are read in the browser by `schedule-scan.js`, and never sent anywhere.
PDFs are opened with `assets/vendor/pdf.min.mjs` (PDF.js, Apache 2.0).

Both pages share `dock.js` (the bar at the bottom) and `text.js`. Text on a computer shows a code to scan with a phone; the
sheet travels inside the code, so nothing is stored. The code is drawn by `assets/vendor/qrcode.js` (qrcode-generator, MIT).

Until a PDF is there, its buttons say that the form hasn't been added yet.
To add, rename or reorder forms, edit `forms.js`.

After adding or replacing a PDF, run `node tools/single-sided.js` so it prints on one side by default.

Only put blank forms here: anything in this folder is public wherever the site is.

## Pictures of the forms

The blue panel shows a picture of each form from `assets/previews/<pdf name>.webp`. After changing a PDF, remake its picture:
`pdftoppm -r 80 -f 1 -l 1 -png -singlefile forms/NAME.pdf NAME`, then convert it to webp.

## Preview

Run `python3 -m http.server` in this folder and open http://localhost:8000.
