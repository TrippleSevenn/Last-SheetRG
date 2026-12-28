// The list of forms on the site. To add one: put the PDF in the forms/ folder,
// then copy a line below and change it.
//   name     what staff see
//   file     the PDF's file name inside forms/
//   art      3D picture in assets/icons/ (used on cards)
//   icon     small icon in the "All forms" list: swap, badge, alert or home
//   type     which Filter group it belongs to
//   top      true puts it under "Frequently used"
window.FORMS = [
  { id: "bed-check",       name: "Bed Check Sheets",          file: "bed-check-sheets.pdf",          art: "bed-checks",      type: "Checks & inspections", top: true },
  { id: "sign-in",         name: "Sign-In Sheets",            file: "sign-in-sheets.pdf",            art: "sign-in",         type: "Logs & sign-ins",      top: true },
  { id: "contraband",      name: "Contraband Log Sheets",     file: "contraband-log-sheets.pdf",     art: "contraband",      type: "Logs & sign-ins",      top: true },
  { id: "shift-handoff",   name: "Shift Handoff Sheet",       file: "shift-handoff-sheet.pdf",       art: "shift-handoff",   icon: "swap",  type: "Reports & handoffs" },
  { id: "visitor-log",     name: "Visitor Log",               file: "visitor-log.pdf",               art: "visitor-log",     icon: "badge", type: "Logs & sign-ins" },
  { id: "incident-report", name: "Incident Report",           file: "incident-report.pdf",           art: "incident-report", icon: "alert", type: "Reports & handoffs" },
  { id: "room-inspection", name: "Room Inspection Checklist", file: "room-inspection-checklist.pdf", art: "room-inspection", icon: "home",  type: "Checks & inspections" },
];
