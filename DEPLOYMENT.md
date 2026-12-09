# BuildPilot — Free & Production Deployment Guide

## Fastest Free Permanent Deployment (Recommended — No Credit Card Needed)

### Option A: 1-Click Deploy on Render Free Tier (`render.yaml` included)
1. Push this repository to a public GitHub repo (single `main` branch).
2. Open [dashboard.render.com](https://dashboard.render.com/) → **New** → **Blueprint** → select your GitHub repo.
3. Render automatically reads `render.yaml` and `Dockerfile`. Paste your `GEMINI_API_KEY` when prompted and click **Apply**.
4. Your permanent HTTPS URL (e.g., `https://buildpilot.onrender.com`) goes live in ~3 minutes. Add that domain under **Firebase Console → Authentication → Settings → Authorized domains** if using Google Sign-In.

### Option B: Built-In AI Studio Share / Cloud Run Deploy
Click **Deploy / Share** in the top-right corner of Google AI Studio to publish directly to Cloud Run with zero CLI setup.

---

## Google Cloud Run Deployment Status (Honest Assessment)

- **Container & Runtime Contract**: Implemented and ready (`Dockerfile`, `.dockerignore`, `render.yaml`, non-root `node` user, binds to `$PORT` defaulting to `8080`, serves compiled React SPA at `/` and `/api/v1/*` from the same origin, includes `/api/v1/health`).
- **Firebase Auth & Cloud Firestore**: Provisioned for the AI Studio workspace (`firebase-applet-config.json`) with hardened Eight-Pillar `firestore.rules` audited via ESLint.
- **External Cloud Run / Render Live Push**: **Not executable directly from inside this sandbox** (no external `gcloud` or Render account credentials exist here). Follow Option A or Option B above to go live immediately.

---

## Prerequisites

1. A Google Cloud project with billing enabled (`GOOGLE_CLOUD_PROJECT`).
2. Authenticated `gcloud` CLI with permissions to enable services, manage Secret Manager secrets, build images, and deploy Cloud Run services.
3. Firebase Authentication (Google Sign-In) and Cloud Firestore enabled on the project.

---

## Step-by-Step Reproducible Deployment

### 1. Verify Project & Enable Required APIs

```bash
export PROJECT_ID="your-gcp-project-id"
export REGION="us-central1"
export SERVICE_NAME="buildpilot"
export REPO_NAME="buildpilot-images"

gcloud config set project "$PROJECT_ID"
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  secretmanager.googleapis.com \
  firestore.googleapis.com
```

### 2. Create Least-Privilege Runtime Service Account

```bash
export SA_NAME="buildpilot-runtime"
export SA_EMAIL="${SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"

gcloud iam service-accounts create "$SA_NAME" \
  --display-name="BuildPilot Cloud Run Runtime"

# Grant only the minimum roles needed (Firestore user + Secret Manager accessor)
gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member="serviceAccount:${SA_EMAIL}" \
  --role="roles/datastore.user"
```

### 3. Store `GEMINI_API_KEY` in Secret Manager (Never Commit or Print Secret)

```bash
gcloud secrets create buildpilot-gemini-api-key --replication-policy="automatic"
# Pipe your key securely from a local file or stdin without echoing it to shell history:
# printf "%s" "$GEMINI_API_KEY" | gcloud secrets versions add buildpilot-gemini-api-key --data-file=-

gcloud secrets add-iam-policy-binding buildpilot-gemini-api-key \
  --member="serviceAccount:${SA_EMAIL}" \
  --role="roles/secretmanager.secretAccessor"
```

### 4. Build & Push Container via Artifact Registry + Cloud Build

```bash
gcloud artifacts repositories create "$REPO_NAME" \
  --repository-format=docker \
  --location="$REGION" \
  --description="BuildPilot container images"

export IMAGE_URI="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPO_NAME}/${SERVICE_NAME}:v1"
gcloud builds submit --tag "$IMAGE_URI" .
```

### 5. Deploy to Google Cloud Run

```bash
gcloud run deploy "$SERVICE_NAME" \
  --image="$IMAGE_URI" \
  --region="$REGION" \
  --service-account="$SA_EMAIL" \
  --allow-unauthenticated \
  --port=8080 \
  --cpu=1 \
  --memory=1Gi \
  --concurrency=20 \
  --min-instances=0 \
  --max-instances=3 \
  --timeout=120 \
  --set-env-vars="APP_ENV=production,NODE_ENV=production,GEMINI_MODEL=gemini-4-hydrogen,AUTH_REQUIRED=true,FIREBASE_PROJECT_ID=${PROJECT_ID},GOOGLE_CLOUD_PROJECT=${PROJECT_ID},GOOGLE_CLOUD_REGION=${REGION}" \
  --set-secrets="GEMINI_API_KEY=buildpilot-gemini-api-key:latest"
```

### 6. Post-Deployment Verification Checklist

```bash
export SERVICE_URL=$(gcloud run services describe "$SERVICE_NAME" --region="$REGION" --format="value(status.url)")

# 1. Verify lightweight health probe
curl -fsS "${SERVICE_URL}/api/v1/health"

# 2. Verify Demo Workspace endpoint
curl -fsS "${SERVICE_URL}/api/v1/demo" | head -c 300

# 3. Open ${SERVICE_URL} in browser:
#    - Add ${SERVICE_URL} domain to Firebase Authentication -> Settings -> Authorized domains.
#    - Sign in with Google, create a project blueprint, confirm live SSE stream and Firestore persistence, and download the 7-file ZIP pack.
```
