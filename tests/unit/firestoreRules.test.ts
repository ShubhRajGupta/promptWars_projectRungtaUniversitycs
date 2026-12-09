import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

describe('Firestore security rules & blueprint synchronicity', () => {
  const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  const blueprint = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8')
  ) as {
    entities: {
      Workspace: { properties: Record<string, { maxLength?: number }> };
      Run: { properties: Record<string, { maxLength?: number }> };
    };
  };

  it('enforces default-deny catch-all, verified email, owner-scoped list, and Master Gate', () => {
    expect(rulesText).toContain("rules_version = '2';");
    expect(rulesText).toContain('match /{document=**} {\n      allow read, write: if false;');
    expect(rulesText).toContain('request.auth.token.email_verified == true');
    expect(rulesText).toContain('allow list: if isPathOwner(userId)\n        && existing().ownerId == request.auth.uid;');
    expect(rulesText).toContain('parentWorkspaceOwned(userId, workspaceId)');
    expect(rulesText).toContain('incoming().createdAt == request.time');
    expect(rulesText).toContain('incoming().createdAt == existing().createdAt');
    expect(rulesText).toContain("existing().status == 'running'");
  });

  it('synchronizes maxLength bounds from firebase-blueprint.json into firestore.rules', () => {
    expect(rulesText).toContain(`<= ${blueprint.entities.Workspace.properties.title.maxLength}`);
    expect(rulesText).toContain(`<= ${blueprint.entities.Workspace.properties.latestSummary.maxLength}`);
    expect(rulesText).toContain(`<= ${blueprint.entities.Run.properties.modelUsed.maxLength}`);
    expect(rulesText).toContain(`<= ${blueprint.entities.Run.properties.errorMessage.maxLength}`);
  });
});
