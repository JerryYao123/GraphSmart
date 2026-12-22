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

## Not built yet

Accounts, sync between devices, AI tutor, backend and the iOS/Android apps.
