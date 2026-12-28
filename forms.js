// The list of forms on the site. To add one: put the PDF in the forms/ folder,
// then copy a line below and change it.
//   name     what staff see
//   file     the PDF's file name inside forms/
//   art      3D picture in assets/icons/ (used on cards)
//   icon     small icon in the "All forms" list: swap, badge, alert or home
//   type     which Filter group it belongs to
//   top      true puts it under "Frequently used"
//   group    Layout 2 only: Overnight, Front door, Safety, Daily or Office
//   note     Layout 2 only: the short line under the name
window.FORMS = [
  { id: "bed-check",       name: "Bed Check Sheets",          file: "bed-check-sheets.pdf",          art: "bed-checks",      type: "Checks & inspections", top: true, group: "Overnight", note: "Overnight room checks, 1st and 2nd floor" },
  { id: "sign-in",         name: "Sign-In Sheets",            file: "sign-in-sheets.pdf",            art: "sign-in",         type: "Logs & sign-ins",      top: true, group: "Front door", note: "Staff in and out, by shift" },
  { id: "contraband",      name: "Contraband Log Sheets",     file: "contraband-log-sheets.pdf",     art: "contraband",      type: "Logs & sign-ins",      top: true, group: "Safety", note: "Items found and who logged them" },
  { id: "shift-handoff",   name: "Shift Handoff Sheet",       file: "shift-handoff-sheet.pdf",       art: "shift-handoff",   icon: "swap",  type: "Reports & handoffs", group: "Daily", note: "Handoff from one shift to the next" },
  { id: "visitor-log",     name: "Visitor Log",               file: "visitor-log.pdf",               art: "visitor-log",     icon: "badge", type: "Logs & sign-ins", group: "Front door", note: "Guests, times and why they came" },
  { id: "incident-report", name: "ACS Incident Report",       file: "incident-report.pdf",           art: "incident-report", icon: "alert", type: "Reports & handoffs", group: "Safety", note: "The ACS form, 2 pages" },
  { id: "rg-incident",     name: "Rising Ground Incident Report", file: "rising-ground-incident-report.pdf", art: "incident-report", icon: "alert", type: "Reports & handoffs", group: "Safety", note: "Critical Event Report, Form B" },
  { id: "room-inspection", name: "Room Inspection Checklist", file: "room-inspection-checklist.pdf", art: "room-inspection", icon: "home",  type: "Checks & inspections", group: "Safety", note: "Room condition checks" },
  { id: "time-accrual",    name: "Time and Accrual Records",  file: "time-and-accrual-records.pdf",  art: "time",            type: "Staff & payroll", group: "Office", note: "Hours worked and time off" },
  { id: "kinship",         name: "Kinship Discharge Form",    file: "kinship-discharge-form.pdf",    art: "visitor-log",     icon: "home",  type: "Reports & handoffs", group: "Office", note: "Discharge to a kinship resource" },
  { id: "pex-voucher",     name: "PEX Card Voucher",          file: "pex-card-voucher.pdf",          art: "sign-in",         icon: "badge", type: "Staff & payroll", group: "Office", note: "Purchases made on a PEX card" },
  { id: "hold-review",     name: "Supervisory Therapeutic Hold Review", file: "therapeutic-hold-review.pdf", art: "incident-report", icon: "alert", type: "Reports & handoffs", group: "Safety", note: "Supervisor review after a hold" },
  { id: "completed-by",    name: "Completed By Page",         file: "completed-by-page.pdf",         art: "sign-in",         type: "Reports & handoffs", group: "Office", note: "Signature, title and date page" },
];
