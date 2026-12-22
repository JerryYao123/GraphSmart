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

## Install as an app

The site is an installable web app: `apps/web/app/manifest.ts` describes it and `apps/web/app/sw.js/route.ts` generates the service worker that keeps a copy on the device, so it opens without a connection. Each build replaces the previous copy. The service worker is not registered by `npm run dev`.

## The Companion

Typing `20850` into the Speed Trig answer bar opens an AI companion. It runs a small open model (Qwen3.5-2B, about 1.1 GB, downloaded once from Hugging Face) in the browser with WebGPU, so there is no server and no API key, and questions never leave the device. Unit-circle values in its answers come from `packages/math-engine`, not from the model. It needs a browser with WebGPU.

## Not built yet

Accounts, sync between devices, a server-backed AI tutor, backend and the iOS/Android apps.
