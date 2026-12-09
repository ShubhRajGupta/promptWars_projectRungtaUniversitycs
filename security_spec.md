# BuildPilot Firestore Security Specification (Phase 0 Security TDD)

## 1. Data Invariants

1. **Strict User Ownership**: Every document under `/users/{userId}/workspaces/{workspaceId}` and `/users/{userId}/workspaces/{workspaceId}/runs/{runId}` MUST have `ownerId == request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. **Master Gate on Subcollections**: A `Run` document cannot be created unless its parent `Workspace` document already exists and belongs to `request.auth.uid`.
3. **Zero Shadow Fields**: Every `create` validates exact required and allowed keys (`hasAll` + `hasOnly`), and every `update` uses action-based `affectedKeys().hasOnly(...)` wrapped in `isValidWorkspace(...)`.
4. **Immutable Audit Fields & Server Timestamps**: `id`, `ownerId`, `workspaceId`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` MUST match `request.time`.
5. **Terminal Run Immutability**: Once a `Run` document is written with terminal status (`completed`, `failed`, or `cancelled`), subsequent client updates are rejected.
6. **Path ID & Volumetric Bounds**: All document IDs match `^[a-zA-Z0-9_-]+$` (`<= 128` chars) and every string/list enforces strict size bounds matching `firebase-blueprint.json`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)

1. **Unauthenticated Create**: Creating a workspace when `request.auth == null`.
2. **Unverified Email Write**: Creating a workspace when `request.auth.token.email_verified == false`.
3. **Cross-User Identity Spoofing**: User A creating `/users/userB/workspaces/ws-1` with `ownerId: "userA"` or `ownerId: "userB"`.
4. **Cross-User Read / List Scraping**: User A listing `/users/userB/workspaces` or getting a document where `resource.data.ownerId != request.auth.uid`.
5. **Shadow Field Injection**: Creating a workspace containing an unauthorized ghost key `{ ..., isAdmin: true }`.
6. **Document ID Poisoning**: Creating a workspace with a 500-character or punctuation-poisoned `{workspaceId}`.
7. **Title / Summary Volumetric Overflow**: Creating a workspace with `title.size() > 140` or `latestSummary.size() > 600`.
8. **Client-Spoofed Timestamp**: Creating a workspace with a backdated `createdAt` not equal to `request.time`.
9. **Immutable Field Tampering**: Updating a workspace to alter `ownerId`, `id`, or `createdAt`.
10. **Invalid Track or Status Enum**: Updating a workspace with `status: "official_winner"` or an invalid `track`.
11. **Orphaned Run Creation**: Creating a run under `/users/{uid}/workspaces/nonexistent/runs/run-1` where the parent workspace does not exist.
12. **Terminal Run Mutation**: Attempting to update a completed `Run` document to rewrite its `dossier` or `status`.
