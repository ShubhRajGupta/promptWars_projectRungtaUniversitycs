# Evaluator Alignment & Rubric Traceability

## Truthful Evaluation Policy

BuildPilot never fabricates official hackathon scoring weights, rubric formulas, or predicted rankings:

- **Configurable Scale:** Users choose their own scale label (default: `Qualitative Readiness (Unweighted)`).
- **Explicit Provenance:** Every rubric criterion carries a provenance tag:
  - `official_event_doc` — pasted verbatim from official event rules
  - `user_provided` — custom team or mentor criterion
  - `team_quality_target` — default engineering quality checklist (Code Quality, Security, Efficiency, Testing, Accessibility, Problem-Statement Alignment)
- **Deterministic Readiness Checks:** Both the **BuildPilot Readiness Check** and the offline **Submission Hygiene Check** clearly label outputs as internal readiness estimates (not official judging scores) and publish their exact deterministic rule checks.

## Human-in-the-Loop Governance

1. **Solution Alternatives:** Model outputs are labeled *AI Draft Recommendation* until an engineer clicks **Approve Approach**.
2. **Architecture Decision Records (ADRs):** Each ADR displays *AI Draft Proposal* vs. *User-Approved Decision* and can be approved independently.
3. **Execution Backlog:** Tasks support explicit progress states (`Not Started` → `Planned` → `In Progress` → `Implemented` → `Verified` → `Evidence Attached`) and export to CSV.
4. **Paste-to-Import Official Rubric:** Teams can paste official multi-line rubric criteria directly into Intake without losing exact criterion wording.
