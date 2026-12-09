# Security Policy — BuildPilot

## Supported Release

Security fixes apply to the active `main` branch of BuildPilot.

## Security Architecture Summary

- **Server-Only Secrets:** `GEMINI_API_KEY` is read exclusively in the Node.js server process and redacted from logs and error payloads.
- **Identity & Data Isolation:** Protected API endpoints verify Firebase Bearer ID tokens via `firebase-admin/auth`. Cloud Firestore access is protected by Eight-Pillar `firestore.rules` enforcing `email_verified`, strict field allowlists, immutable ownership/timestamps, and immutable terminal run snapshots.
- **Untrusted Input Isolation:** Problem statements and retrieved web sources are treated as untrusted data inside `<untrusted_brief>` and `<untrusted_web_evidence>` delimiters and are never executed as code.
- **Safe External Links & ZIP Archives:** Only `http:` / `https:` URLs are accepted and rendered (`rel="noopener noreferrer"`). ZIP exports enforce a strict filename allowlist and a 2 MB size limit.

## Reporting a Vulnerability

Do not open a public issue with exploit details or exposed credentials. Report vulnerabilities privately to the repository maintainer via GitHub Security Advisories or email, including reproduction steps and affected file paths.
