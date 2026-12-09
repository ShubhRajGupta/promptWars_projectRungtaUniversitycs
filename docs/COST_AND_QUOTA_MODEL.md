# Cost, Quota & Efficiency Model — BuildPilot

## Per-Run Gemini API Call Budget (Bounded)

Every live BuildPilot workflow run executes a strictly bounded number of model calls:

| Stage | Calls (Pass 1) | Optional Follow-Up (Max 1 Pass) | Notes |
| :--- | :---: | :---: | :--- |
| `decompose_requirements` | 1 | 0 | Low thinking budget, structured JSON |
| `plan_research` | 1 | 0 | Caps initial queries at `BUILDPILOT_MAX_INITIAL_SEARCHES` (default `3`) |
| `parallel_research` | 1–3 | 0–2 | Deduplicated queries + 10-minute in-memory TTL cache |
| `reflect_on_evidence` | 1 | 0–1 | Skips pass 2 whenever evidence threshold is met |
| `synthesize_solution` | 1 | 0 | Medium thinking budget, outputs solution options & MVP spec |
| `design_architecture` | 1 | 0 | Medium thinking budget, outputs components, diagrams & ADRs |
| `map_rubric` | 1 | 0 | Maps every supplied criterion |
| `create_execution_plan` | 1 | 0 | Generates milestones, backlog & quality plan |
| **Total Model Calls** | **8–10** | **+0–3 max** | **Hard upper bound: 13 calls per run** |

## Cost Controls & Zero-Cost Modes

- **Demo Mode (`GET /api/v1/demo`)**: `0` Gemini calls, `0` Firestore reads.
- **Offline Test Suite (`npm test`)**: `0` Gemini calls (uses `FakeAgentProvider`), `0` network calls.
- **Per-User Rate Limiting**: Sliding window capped at `BUILDPILOT_RATE_LIMIT_PER_MIN` (default `6` runs/min).
- **Hosting Cost**: Runs on Render Free Tier (`render.yaml`, `$0/mo`, no credit card) or Google Cloud Run free tier allowance.
