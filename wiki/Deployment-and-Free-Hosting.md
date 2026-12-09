# Deployment & Free Hosting

## Option 1 — Live AI Studio Preview (Active Now)

- **Shared Preview URL:** https://ais-pre-rbwi6n722butwloqhgquqv-948019497900.asia-southeast1.run.app
- Works immediately for Demo Mode inspection, live Gemini generation (when server key is configured), and ZIP export.

## Option 2 — Permanent Free Hosting on Render (No Credit Card Required)

The repository includes a ready-to-use [`render.yaml`](../render.yaml) blueprint configured for Render's permanent Free Web Service tier:

1. Push this repository to a public GitHub repo (single `main` branch, under 10 MB).
2. Go to [dashboard.render.com](https://dashboard.render.com) → **New +** → **Blueprint** → select your repository.
3. Render reads `render.yaml` automatically (`plan: free`, `runtime: docker`, `healthCheckPath: /api/v1/health`).
4. Paste your `GEMINI_API_KEY` from Google AI Studio when prompted and click **Apply**.
5. Add your Render domain (`*.onrender.com`) under **Firebase Console → Authentication → Settings → Authorized domains** for Google Sign-In.

## Option 3 — Local Docker / Google Cloud Run

```bash
docker build -t buildpilot:local .
docker run --rm -p 8080:8080 -e PORT=8080 -e APP_ENV=production -e GEMINI_API_KEY="<key>" buildpilot:local
```

See [`DEPLOYMENT.md`](../DEPLOYMENT.md) and [`docs/OPERATIONS_RUNBOOK.md`](../docs/OPERATIONS_RUNBOOK.md) for full Cloud Run Secret Manager commands and `SUBMISSION_FREEZE=true` release lockdown.
