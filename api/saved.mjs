// Reads and saves the menus and schedules. See _saved.mjs.
import "../settings.js";
import { neon } from "@neondatabase/serverless";
import { server, answer } from "./_saved.mjs";

const on = globalThis.SAVE_IN === "database", sheets = on && server(neon(process.env.DATABASE_URL), process.env);
export const GET = answer(r => sheets.read(r), on);
export const PUT = answer(r => sheets.write(r), on);
