// Seals the private stocks section with the code in STOCKS_CODE before the site is built. Without one, the lock saved in the repository is used.
import { writeFile } from "node:fs/promises";
import { seal } from "../packages/shared/src/vault.ts";

const { STOCKS_CODE: code = "", STOCKS_NOTES: notes = "", STOCKS_WATCHLIST: list = "" } = process.env;

if (!code.trim()) {
  console.log("No STOCKS_CODE, so the saved lock stays as it is.");
} else if (!/^\d{6}$/.test(code.trim())) {
  console.log("::warning::STOCKS_CODE has to be 6 digits for the keypad, so the saved lock stays as it is.");
} else {
  const watchlist = list.toUpperCase().split(/[\s,]+/).filter((s) => /^[A-Z][A-Z.]{0,9}$/.test(s)).slice(0, 7);
  await writeFile(new URL("../apps/web/public/stocks/lock.json", import.meta.url), JSON.stringify(await seal({ watchlist, notes: notes.trim() }, code)));
  console.log("Sealed the stocks section.");
}
