// The list of forms on the site. To add one: put the PDF in the forms/ folder,
// then copy a line below and change it.
//   name     what staff see
//   file     the PDF's file name inside forms/
//   group    Overnight, Front door, Safety, Office or Daily (a group with no forms has no button)
//   note     the short line under the name
//   fill     adds tick boxes that write on the form, like the date; see FILLS in app.js
//   page     its own page to fill it in on, instead of the panel at the side
window.FORMS = [
  { id: "bed-check-1",     name: "Bed Check Sheet, 1st Floor", file: "bed-check-1st-floor.pdf",      group: "Overnight", note: "Overnight room checks, 1st floor", fill: "bedCheck" },
  { id: "bed-check-2",     name: "Bed Check Sheet, 2nd Floor", file: "bed-check-2nd-floor.pdf",      group: "Overnight", note: "Overnight room checks, 2nd floor", fill: "bedCheck" },
  { id: "sign-in",         name: "Sign-In Sheets",            file: "sign-in-sheets.pdf",            group: "Office", note: "Staff in and out, by shift" },
  { id: "contraband",      name: "Contraband Log Sheets",     file: "contraband-log-sheets.pdf",     group: "Safety", note: "Items found and who logged them", fill: "contraband" },
  { id: "visitor-log",     name: "Visitor Log",               file: "visitor-log.pdf",               group: "Front door", note: "Guests, times and why they came" },
  { id: "incident-report", name: "ACS Incident Report",       file: "incident-report.pdf",           group: "Safety", note: "The ACS form, 2 pages" },
  { id: "rg-incident",     name: "Rising Ground Incident Report", file: "rising-ground-incident-report.pdf", group: "Safety", note: "Critical Event Report, Form B" },
  { id: "time-accrual",    name: "Time and Accrual Records",  file: "time-and-accrual-records.pdf",  group: "Office", note: "Hours worked and time off", fill: "timeAccrual" },
  { id: "kinship",         name: "Kinship Discharge Form",    file: "kinship-discharge-form.pdf",    group: "Office", note: "Discharge to a kinship resource" },
  { id: "intake-inventory", name: "Intake Inventory Sheet",   file: "intake-inventory-sheet.pdf",    group: "Office", note: "Belongings brought in at intake" },
  { id: "discharge-inventory", name: "Discharge Inventory Sheet", file: "discharge-inventory-sheet.pdf", group: "Office", note: "Belongings taken at discharge" },
  { id: "pex-voucher",     name: "PEX Card Voucher",          file: "pex-card-voucher.pdf",          group: "Office", note: "Purchases made on a PEX card" },
  { id: "hold-review",     name: "Supervisory Therapeutic Hold Review", file: "therapeutic-hold-review.pdf", group: "Safety", note: "Supervisor review after a hold" },
  { id: "weekly-menu",     name: "Weekly Menu",               file: "weekly-menu.pdf",               group: "Office", note: "Type in the food, then print", page: "menu.html" },
  { id: "staff-schedule",  name: "Staff Schedule",            file: "staff-schedule.pdf",            group: "Office", note: "Two weeks, all three tours: tap names, then print", page: "schedule.html" },
];
