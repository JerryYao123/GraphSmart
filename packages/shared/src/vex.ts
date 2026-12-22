/** VEX V5 Robotics Competition data, as events.vex.com publishes it. */
export const season = { id: 204, game: "Override", years: "2026–2027" };
export const vexSite = "https://events.vex.com";

export type Grade = "High School" | "Middle School";

export interface SkillsRow {
  rank: number; team: string; name: string; organization: string; city: string; region: string; country: string;
  score: number; driver: number; auton: number; bestDriver: number; bestAuton: number; event: string; date: string;
}

/** World Skills Standings, read by the visitor's browser straight from VEX, so they are as fresh as VEX's own page. */
export async function worldSkills(grade: Grade, get: typeof fetch = fetch, signal?: AbortSignal): Promise<SkillsRow[]> {
  const response = await get(`${vexSite}/api/seasons/${season.id}/skills?grade_level=${encodeURIComponent(grade)}`, { headers: { Accept: "application/json" }, signal });
  if (!response.ok) throw new Error(`VEX Events answered with an error (${response.status}).`);
  const rows = await response.json();
  if (!Array.isArray(rows)) throw new Error("VEX Events sent something unexpected.");
  return rows.map((r) => ({
    rank: r.rank, team: r.team.team, name: r.team.teamName ?? "", organization: r.team.organization ?? "", city: r.team.city ?? "", region: r.team.region ?? "", country: r.team.country ?? "",
    score: r.scores.score, driver: r.scores.driver, auton: r.scores.programming, bestDriver: r.scores.maxDriver, bestAuton: r.scores.maxProgramming, event: r.event?.sku ?? "", date: r.event?.startDate ?? "",
  }));
}

export interface VexEvent {
  sku: string; name: string; start: string; end: string;
  type?: string; level?: string; venue?: string; city?: string; region?: string; country?: string;
  streams?: string[];
}
export interface EventFile { updated: string; events: VexEvent[] }

/** Adds livestream links to the event list, along with any streamed event the list doesn't have. */
export function mergeEvents(events: VexEvent[], streamed: VexEvent[]): VexEvent[] {
  const all = new Map(events.map((e) => [e.sku, e]));
  for (const s of streamed) all.set(s.sku, { ...s, ...all.get(s.sku), streams: s.streams });
  return [...all.values()].sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name));
}

export type Status = "today" | "league" | "upcoming" | "past";

/** Where an event stands on a given day (YYYY-MM-DD). Leagues meet now and then over months, so being inside their dates doesn't mean they are playing. */
export function status(event: VexEvent, today: string): Status {
  if (today < event.start) return "upcoming";
  if (today > event.end) return "past";
  return event.type === "league" || Date.parse(event.end) - Date.parse(event.start) > 4 * 86400000 ? "league" : "today";
}

/** Which grades an event says it is for. VEX's data has no field for this, so it comes from the name, and is empty when the name doesn't say. */
export function gradesIn(name: string): Grade[] {
  const middle = /\bmiddle\b|\bM\.?S\b/i.test(name), high = /\bhigh school\b(?! robotics)|\bhigh\s*(only|&|and|\/)|\bH\.?S\b|JROTC/i.test(name);
  if (/\bblended\b|middle (and|&) high/i.test(name) || (middle && high)) return ["Middle School", "High School"];
  // "Beach Brawl @ McBride High School" names the place, not the grade
  if (high && !middle && /(@|\bat\b)[^|(]*high school/i.test(name)) return [];
  return middle ? ["Middle School"] : high ? ["High School"] : [];
}

/** A player that can sit inside the page, or null when the link only works on its own site. */
export function player(url: string, host: string): string | null {
  let link: URL;
  try {
    link = new URL(url);
  } catch {
    return null;
  }
  const site = link.hostname.replace(/^(www|m)\./, ""), parts = link.pathname.split("/").filter(Boolean);
  if (site === "youtube.com" || site === "youtu.be") {
    const id = site === "youtu.be" ? parts[0] : link.searchParams.get("v") ?? (["live", "embed", "shorts"].includes(parts[0]) ? parts[1] : undefined);
    return id && /^[\w-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1` : null;
  }
  if (site === "twitch.tv" && parts.length === 1 && /^\w+$/.test(parts[0])) return `https://player.twitch.tv/?channel=${parts[0]}&parent=${host}`;
  if (site === "vimeo.com" && parts[0] === "event" && /^\d+$/.test(parts[1] ?? "")) return `https://vimeo.com/event/${parts[1]}/embed`;
  return null;
}
