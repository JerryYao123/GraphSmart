// Saves every event of the season from VEX's official API into the website, before it is built.
// Needs a VEX Events API token in VEX_EVENTS_TOKEN. Without one, or if VEX can't be reached, the last saved list stays.
import { writeFile } from "node:fs/promises";
import { season, vexSite } from "../packages/shared/src/vex.ts";

const file = new URL("../apps/web/public/vex/events.json", import.meta.url);
const token = process.env.VEX_EVENTS_TOKEN;

async function page(number) {
  const query = new URLSearchParams({ "season[]": season.id, per_page: 250, page: number });
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(`${vexSite}/api/v2/events?${query}`, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } });
    if (response.ok) return response.json();
    if (response.status !== 429 || attempt === 4) throw new Error(`VEX Events answered ${response.status}`);
    await new Promise((done) => setTimeout(done, attempt * 20000));
  }
}

const trim = (event) => ({
  sku: event.sku, name: event.name, start: event.start.slice(0, 10), end: (event.end ?? event.start).slice(0, 10), type: event.event_type, level: event.level,
  venue: event.location?.venue, city: event.location?.city, region: event.location?.region, country: event.location?.country,
});

if (!token) {
  console.log("No VEX_EVENTS_TOKEN, so the event list was left as it is.");
} else {
  try {
    const events = [];
    for (let number = 1, last = 1; number <= last; number++) {
      const { data, meta } = await page(number);
      events.push(...data.filter((e) => e.sku && e.start).map(trim));
      last = meta.last_page;
    }
    if (!events.length) throw new Error("VEX Events sent no events");
    await writeFile(file, JSON.stringify({ updated: new Date().toISOString(), events }));
    console.log(`Saved ${events.length} events.`);
  } catch (error) {
    // An outage at VEX shouldn't stop the site from being published
    console.log(`::warning::The event list wasn't updated: ${error.message}`);
  }
}
