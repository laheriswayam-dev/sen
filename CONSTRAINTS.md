# EDU-INSIGHT Constraints and Protected Areas

**Status:** Active governance boundary  
**Established:** 2026-10-27

## Scope of this file

This file records actions that are prohibited, require explicit approval, or must be preserved while EDU-INSIGHT is developed.

## Prohibited without explicit authorization

- Deploying, promoting, or changing Vercel or other production environments.
- Pushing to Git remotes, force-pushing, or rewriting history.
- Accessing, modifying, migrating, deleting, or reseeding production databases.
- Changing MongoDB Atlas network access, database users, roles, or firewall rules.
- Exposing, copying, logging, or committing secrets, credentials, tokens, or private environment values.
- Adding dependencies or changing package/build configuration during a documentation-only phase.
- Disabling, weakening, deleting, or bypassing tests and security controls.
- Rebuilding, replacing, or discarding the existing application.
- Resetting or discarding unreviewed workspace files.

## Requires pause and approval

- Changes to authentication, authorization, tenant isolation, or student-data access.
- Changes to database schemas, indexes, migrations, seed data, or persistence boundaries.
- New external network calls or provider integrations.
- Changes affecting AI prompts, model selection, AI grounding, or secret handling.
- Multi-file application changes or architectural changes.
- Deletion or renaming of existing files.

## Safe local actions

- Read-only inspection and search.
- Local documentation edits approved for the current phase.
- Non-destructive local lint, type/build, unit-style, integration, and smoke checks.
- Local demo-mode execution that does not access live services.

## Protected data boundaries

- `.env.local`, `.env`, `atlas-credentials.env`, and any environment-derived values are private.
- `backups/`, screenshots, generated build output, and local caches are evidence or workspace artifacts, not authoritative production data.
- `SYNTHETIC_DEMO`, `IMPORTED_UNVERIFIED`, `VERIFIED_INSTITUTIONAL`, and `UNKNOWN` provenance states must not be conflated.
- Demo mode must not be represented as durable production persistence.
- AI output must remain a human-reviewed, supportive decision aid and must not automate punitive academic decisions.

## Evidence discipline

Every governance statement must be labeled or phrased so the reader can distinguish:

- current source verification;
- an executed command and its output;
- a prior report that has not been re-run;
- an assumption;
- an unresolved question or risk.

No document may claim live database connectivity, durable persistence, deployment success, or production readiness without current evidence.

## Reversal

Governance documentation is reversible by deleting only the files listed in the final change report after review. Application files, environment files, generated artifacts, and user changes must not be used as rollback targets for documentation work.
