// The staff on the schedule. Anyone who opens the site can read this file.
// usual is who's in place on a new schedule: a row per day, Saturday to Friday twice, and its
// three tours split by dots. Each letter is a line: the name's place in staff (A is the first),
// or in sup for the fifth; _ is an open line, and a small letter is on call.
window.STAFF = {
  staff: "Antionette,Bianca,Deasia,Donna,Erica,Jaida,Joshua,Juan,Lakisha,Paul,Samantha,Tomiko,Ziyah",
  sup: "MR. ALLOTEY,MR. CRUZ,MR. TOURE,MS. SHANA,MS. SHAWN",
  // Can be picked, but never in place on a new schedule.
  extra: "Paul",
  per: "Samantha,Antionette,Tomiko,Donna,Bianca,Lakisha",
  usual: [
    "F_H_E.H___B.CG__A",
    "__H_E.HM__C.G___A",
    "__E_D.HM__C.G___A",
    "F_E_B.HM__C.CG__A",
    "F___A.M___C.C___B",
    "FCG_B.MG__C.C___B",
    "FH__B.H_G_.CG__A",
    "F_H_A.H___B.GC__A",
    "_H.HM__C.G___A",
    "_HE_D.HM__C.G___A",
    "F_E_B.HMF_C.CG__A",
    "__F_A.M___C.C___B",
    "G___B.M___C.C___B",
    "H___B.H__.CG__A",
  ].join("."),
};
