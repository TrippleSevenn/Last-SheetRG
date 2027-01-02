// Checks the schedule's PIN. See _saved.mjs.
import "../settings.js";
import { neon } from "@neondatabase/serverless";
import { server, answer } from "./_saved.mjs";

const on = globalThis.SAVE_IN === "database", sheets = on && server(neon(process.env.DATABASE_URL), process.env);
export const POST = answer(r => sheets.unlock(r), on);
