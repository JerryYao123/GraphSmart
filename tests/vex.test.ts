import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gradesIn, mergeEvents, player, status, worldSkills, type EventFile } from "../packages/shared/src/vex.ts";

const read = (name: string): EventFile => JSON.parse(readFileSync(new URL(`../apps/web/public/vex/${name}.json`, import.meta.url), "utf8"));

test("skills standings are read from VEX's feed", async () => {
  const row = { rank: 1, team: { team: "1A", teamName: "One", organization: "School", city: "X", region: "Texas", country: "United States" }, event: { sku: "RE-V5RC-26-1", startDate: "2026-12-06" }, scores: { score: 300, programming: 140, driver: 160, maxProgramming: 150, maxDriver: 160 } };
  let asked = "";
  const get = (body: unknown, status = 200) => (async (url: string) => { asked = url; return new Response(JSON.stringify(body), { status }); }) as unknown as typeof fetch;
  const [first] = await worldSkills("Middle School", get([row]));
  assert.ok(asked.endsWith("/api/seasons/204/skills?grade_level=Middle%20School"));
  assert.deepEqual([first.team, first.score, first.driver, first.auton, first.bestAuton], ["1A", 300, 160, 140, 150]);
  await assert.rejects(worldSkills("High School", get({}, 503)), /503/);
  await assert.rejects(worldSkills("High School", get({})), /unexpected/);
});

test("where an event stands today", () => {
  const e = (start: string, end: string, type?: string) => ({ sku: "s", name: "n", start, end, type });
  assert.equal(status(e("2026-12-22", "2026-12-22"), "2026-12-22"), "today");
  assert.equal(status(e("2026-12-20", "2026-12-22"), "2026-12-21"), "today");
  assert.equal(status(e("2026-10-01", "2027-02-01"), "2026-12-22"), "league");
  assert.equal(status(e("2026-12-22", "2026-12-23", "league"), "2026-12-22"), "league");
  assert.equal(status(e("2026-12-23", "2026-12-23"), "2026-12-22"), "upcoming");
  assert.equal(status(e("2026-12-21", "2026-12-21"), "2026-12-22"), "past");
});

test("grades named by an event", () => {
  const both = ["Middle School", "High School"];
  const cases: [string, string[]][] = [
    ["gg ez - Middle School", ["Middle School"]], ["Tiger Robotics HS VEX V5RC Override", ["High School"]], ["CovCath Colonel Classic (12th Annual) - MS/HS", both], ["Lake Stevens Turkey Trot, MS&HS", both],
    ["NCS V5 Frostbyte Open Blended", both], ["Beach Brawl @ McBride High School", []], ["Override at The Palace on the Hill", []], ["Middle School | Thailand VEX V5 National Championship", ["Middle School"]], ["Cavelero Cup - High School Only", ["High School"]],
  ];
  for (const [name, expected] of cases) assert.deepEqual(gradesIn(name), expected, name);
});

test("streams that can play inside the page", () => {
  const p = (url: string) => player(url, "example.com");
  for (const url of ["https://youtube.com/live/Iyk7-I85dUE?feature=share", "https://www.youtube.com/watch?v=Iyk7-I85dUE&t=42s", "https://youtu.be/Iyk7-I85dUE"]) assert.equal(p(url), "https://www.youtube-nocookie.com/embed/Iyk7-I85dUE?autoplay=1");
  assert.equal(p("https://www.twitch.tv/wpi_vex_robotics"), "https://player.twitch.tv/?channel=wpi_vex_robotics&parent=example.com");
  assert.equal(p("https://vimeo.com/event/2405662"), "https://vimeo.com/event/2405662/embed");
  for (const url of ["https://www.youtube.com/@ohiovexrobotics/streams", "https://youtube.com/playlist?list=PL1", "https://striv.tv/x/", "https://youtube.com.evil.com/live/Iyk7-I85dUE", "nonsense"]) assert.equal(p(url), null, url);
});

test("saved lists are sound, and merge without repeats", () => {
  const streams = read("streams").events, listed = read("events").events;
  assert.ok(streams.length > 100);
  for (const e of [...streams, ...listed]) assert.ok(/^\d{4}-\d\d-\d\d$/.test(e.start) && e.start <= e.end && /^[\w-]+$/.test(e.sku), e.sku);
  for (const e of streams) for (const url of e.streams!) assert.match(url, /^https?:\/\//);
  const [merged] = mergeEvents([{ ...streams[0], streams: undefined, name: "New name", city: "Dallas" }], [streams[0]]);
  assert.deepEqual([merged.name, merged.city, merged.streams], ["New name", "Dallas", streams[0].streams]);
});
