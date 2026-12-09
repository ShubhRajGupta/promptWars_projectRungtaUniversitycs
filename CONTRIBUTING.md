# Contributing to BuildPilot

## Repository Rules

- **Single Public Branch:** Keep the published GitHub remote limited to `main` (do not push stale feature branches to the public submission remote).
- **Lightweight Footprint:** Keep tracked repository contents well below 10 MB (never commit `node_modules/`, `dist/`, `.env`, credentials, or large binary artifacts).
- **Offline Verification:** Every change must keep `npm run lint`, `npm test`, and `npm run build` green without paid API credentials.

## Local Workflow

```bash
npm install
cp .env.example .env
npm run dev      # Express API + Vite SPA on http://localhost:3000
npm run lint     # TypeScript type-check + ESLint + Firestore security rules lint
npm test         # Offline unit, workflow, API integration, docs consistency, and UI tests
npm run build    # Production bundle verification
```
