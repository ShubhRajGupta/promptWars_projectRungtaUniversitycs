## Summary

Describe the change and which BuildPilot capability or phase it advances.

## Verification Checklist

- [ ] `npm run lint` passes (`tsc --noEmit && eslint .`, including Firestore security rules lint)
- [ ] `npm test` passes completely offline (zero paid API calls)
- [ ] `npm run build` succeeds
- [ ] No secrets, `.env`, service-account JSONs, or oversized binaries added
- [ ] Documentation (`README.md`, `docs/`, `wiki/`) updated to reflect actual behavior
