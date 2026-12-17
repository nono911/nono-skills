Support programmatic comparison of tool usage in the existing host evaluation scorer.
- scoreHostEvalResults returns an additional top-level tool_calls object {skill, baseline}: sum each submitted variant's metrics.tool_calls once across submitted pairs including failing cases. Missing pairs never count. Keep prior fields, schema-v1 captures and scoring semantics compatible.
- In scripts/eval-host.mjs, score --json must print just the full score as JSON on stdout, including failures. Accept the flag before or after positional arguments, combine with --allow-missing, keep exit codes. Leave the text mode and other commands alone.
- Cover the change with tests. No new packages.
