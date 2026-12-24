# EDU-INSIGHT Rollback and Recovery

## Documentation-phase rollback

The current phase adds or updates Markdown governance artifacts only. Rollback is file-scoped:

1. Compare the final change report against the workspace.
2. Remove only the newly created governance files if the owner requests a full rollback.
3. Restore any pre-existing documentation only from a reviewed copy; do not infer prior contents.
4. Leave application source, package manifests, environment files, generated output, backups, screenshots, and local credentials untouched.

Because the workspace has no `.git` directory, Git-based revert instructions cannot be claimed for this checkout.

## Application rollback boundary for a future approved phase

- Record a backup and migration plan before changing live schemas or data.
- Test demo and live paths separately.
- Keep the old behavior available until the replacement passes targeted isolation and consistency tests.
- Use an atomic deploy/release mechanism owned by the deployment operator.
- For a database change, use the documented migration's reverse procedure only after verifying backups and scope.
- Do not use `reset --hard`, destructive database commands, Atlas rule changes, or force-pushes as routine rollback.

## Incident recovery limits

- This document does not authorize access to production data or deployment controls.
- No RPO, RTO, backup retention, or restore drill has been independently verified.
- Audit persistence failure currently does not block business operations; any production fail-closed policy requires a separate design decision.
