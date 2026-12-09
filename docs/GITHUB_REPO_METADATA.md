# GitHub Repository Metadata & Description

Copy these values into your GitHub repository **Settings → General / About** sidebar and Social Preview.

## Repository Description (158 characters — GitHub About Box)

> BuildPilot: AI engineering-planning agent turning problem statements and rubrics into cited architectures, ADRs, execution plans, and submission-ready ZIP packs.

## Alternative Short Description (118 characters)

> Evidence-backed AI engineering agent: problem brief & rubric in; cited architecture, ADRs, backlog & ZIP pack out.

## Website URL

- **Live Preview (AI Studio Cloud Run Shared App):** `https://ais-pre-rbwi6n722butwloqhgquqv-948019497900.asia-southeast1.run.app`
- **Permanent Free Hosting (after pushing to GitHub):** Deploy with one click via [`render.yaml`](../render.yaml) on Render Free Tier (no credit card required), then replace the About Website URL with your `https://<service>.onrender.com` URL.

## Recommended GitHub Topics

`ai-agent` · `gemini-api` · `google-search-grounding` · `typescript` · `react` · `firebase` · `firestore` · `hack2skill` · `software-architecture` · `developer-tools`

## Publishing the Bundled Wiki to GitHub Wiki

This repository includes ready-to-publish GitHub Wiki pages under [`/wiki/`](../wiki/Home.md). Once you enable **Wiki** in GitHub repository settings and create the initial Wiki page via the browser:

```bash
git clone https://github.com/<your-username>/<your-repo>.wiki.git ../buildpilot-wiki
cp wiki/*.md ../buildpilot-wiki/
cd ../buildpilot-wiki
git add .
git commit -m "Publish BuildPilot GitHub Wiki"
git push origin master
```
