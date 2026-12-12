# Documentation audit at 5fa816a

[Back to the plan](../../plans/handover-review.md)

At `5fa816a`, four release plans accounted for 2,103 of 4,827 documentation words. Several still asked contributors to publish specific versions. The project owner approved consolidation in v0.3.0.

| Finding at the baseline | Resolution |
| --- | --- |
| Duplicate entry points and generic style rules in AGENTS and CONTRIBUTING | Keep the local conventions and verification commands. |
| Release-specific instructions and overlapping architecture decisions | Replace completed plans and superseded decisions with a current plan and [ADR 0008](../../adrs/0008-start.md). Git retains the original files. |
| Font budget verified on an empty home page | Exercise populated directory rows and count actual font transfers. |
| Missing development dependencies and verification paths | Document Node for Vite, Bun commands, disposable services, Docker browser tests and migrations. |
| Two deployment templates with distinct OIDC variable names | Use the example in deploy/ as the single source. |
