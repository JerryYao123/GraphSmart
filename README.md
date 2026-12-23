# GraphSmart

Interactive math graphs, physics simulations, a speed trig drill, a free-form plotter and data analysis in the browser.

## Run locally

Requires Node.js 24 or later.

    npm install
    npm run dev     # http://localhost:3000
    npm test
    npm run build   # static site in apps/web/out

## Deploy to GitHub Pages

1. On GitHub, open Settings > Pages and set **Source** to **GitHub Actions**.
2. Push to `main`, or run the "Deploy to GitHub Pages" workflow from the Actions tab.

## Layout

- `apps/web`: Next.js website
- `packages/math-engine`, `physics-engine`, `data-engine`: shared calculations

## Plotter and calculator

Equations are typed into [MathLive](https://mathlive.io) fields, so they look the way they are written on paper. `packages/math-engine/src/latex.ts` turns that into something that can be calculated and back again, `features.ts` finds the intercepts, peaks and crossings the cursor sticks to, and `calculator.ts` does the calculator's sums in degrees or radians and finds exact forms such as √3/2. `apps/web/app/stage.tsx` draws every graph on the site and handles dragging, stretching and tracing.

## Install as an app

The site is an installable web app: `apps/web/app/manifest.ts` describes it and `apps/web/app/sw.js/route.ts` generates the service worker that keeps a copy on the device, so it opens without a connection. Each build replaces the previous copy. The service worker is not registered by `npm run dev`.

## Claude features

The homework scanner (`#scan`) and the Companion call Anthropic's API straight from the browser with the visitor's own key. There is no server and no key in this repository: each person pastes theirs into the site, and it is kept in that browser's storage. `packages/shared/src/claude.ts` holds the API client and the model names. Anthropic bills the owner of the key.

## VEX V5 Robotics

- **World Skills** come straight from `events.vex.com` in the visitor's browser and refresh every five minutes. That feed is public but undocumented, so VEX could change it.
- **Events** come from the official VEX Events API. Request a token at https://events.vex.com/api/v2 and save it on GitHub under Settings > Secrets and variables > Actions as `VEX_EVENTS_TOKEN`. The deploy workflow then runs `scripts/vex-events.mjs` every six hours. Without a token, only events with a livestream are listed.
- **Livestream links** are in `apps/web/public/vex/streams.json`, copied from https://events.vex.com/webcasts on the date in the file. The API doesn't include them and that page turns automated readers away, so the file has to be updated by hand.

For a new season, change `season` in `packages/shared/src/vex.ts`. GitHub pauses scheduled workflows after 60 days without a commit.

## Imposter

Typing `imposter` in the search panel opens a hidden party game (`#imposter`). One player hosts and gets a 4-letter code, and `#imposter/CODE` joins directly.

- `packages/shared/src/imposter.ts` holds the rules. The host's device keeps the whole game, and each player is sent only what `view()` allows, so an imposter's device never receives the word. A host who digs into their own browser could still find it.
- `apps/web/app/imposter-room.ts` passes messages through three free public MQTT relays (shiftr.io, EMQX and HiveMQ) over secure WebSockets, encrypted separately for each player with `packages/shared/src/secure.ts`. The relays promise no uptime, so the game uses whichever answers. The game ends if the host leaves, but survives a reload.
- Open lobbies are announced every few seconds on a public topic with the owner's name, code and player count, unless the host picks "Only with the code". The start screen lists the ones it has heard from recently. Those announcements aren't encrypted, and anyone could post a fake one.
- Chat travels inside each player's encrypted view and is never stored beyond the game. The host's device refuses messages that give away the word, limits how fast people can post, and shows messages from people who are out only to others who are out. The host can turn chat off or remove someone, and anyone can mute a player.
- `packages/shared/src/owner.ts` lets the site's owner outrank the host by joining under a private name. While they're in a game they control its settings and players, and the host can still start, skip and close votes. They can't be voted out, since votes are moved to keep them in, and they see the word even as the imposter.
- `packages/shared/src/manners.ts` spots swearing and slurs with the [obscenity](https://github.com/jo3-l/obscenity) library plus a few additions. Rude chat messages are replaced with a confession, rude clues are refused, and rude names become "Player". The n-word, or the letters n, g and r used to hint at it, also mutes the player for the whole game; the host can undo that. Repeating a word more than twice, however it's spelled, is a one minute time-out. No filter catches everything.
- In the "Steal the word" mode the words come from a harder list, and an imposter still in the game wins at once by typing the word in a chat message of six words or fewer.
- A player's picture is one number that packs in a choice for each part of the face (`faceParts`), drawn by `apps/web/app/imposter-face.tsx`. No photos are uploaded.
- Words and hints are in `imposter-words.ts`.

## Private stocks section

`#stocks` is a practice-investing area with real prices and pretend money. It opens with a shared code.

- The lock is `apps/web/public/stocks/lock.json`: the group's notes and watchlist, encrypted with a 6-digit code. To change it, save `STOCKS_CODE` (6 digits) on GitHub under Settings > Secrets and variables > Actions, with `STOCKS_NOTES` and `STOCKS_WATCHLIST` (such as `AAPL, MSFT`) if wanted, and run the deploy workflow.
- Six digits keep out casual visitors only. The lock file and this source code are public, and a computer can try every 6-digit code, so don't put anything truly secret in the notes.
- Prices come from Twelve Data with each member's own free key, kept in their browser. Its free licence doesn't cover showing one key's data to other people, so don't put a shared key in the site.
- Practice accounts live in each browser. A stock split isn't applied to shares already bought.

## The Companion

Typing `20850` into the Speed Trig answer bar opens an AI companion. With an Anthropic key connected, Claude answers. Without one, it can run a small open model (Qwen3.5-2B, about 1.1 GB, downloaded once from Hugging Face) in the browser with WebGPU, so questions never leave the device. Unit-circle values in its answers come from `packages/math-engine`, not from the model. The on-device model needs a browser with WebGPU.

## Not built yet

Accounts, sync between devices, a server-backed AI tutor, backend and the iOS/Android apps.
