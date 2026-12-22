// Seals the private stocks section with the code in STOCKS_CODE before the site is built. Without a code it stays shut.
import { writeFile } from "node:fs/promises";
import { seal } from "../packages/shared/src/vault.ts";

const { STOCKS_CODE: code = "", STOCKS_NOTES: notes = "", STOCKS_WATCHLIST: list = "" } = process.env;

if (!code.trim()) {
  console.log("No STOCKS_CODE, so the stocks section stays closed.");
} else if (code.trim().length < 12) {
  // Anyone can download the sealed file and try codes on it at leisure
  console.log("::warning::STOCKS_CODE needs at least 12 characters, so the stocks section stays closed.");
} else {
  const watchlist = list.toUpperCase().split(/[\s,]+/).filter((s) => /^[A-Z][A-Z.]{0,9}$/.test(s)).slice(0, 7);
  await writeFile(new URL("../apps/web/public/stocks/lock.json", import.meta.url), JSON.stringify(await seal({ watchlist, notes: notes.trim() }, code)));
  console.log("Sealed the stocks section.");
}
