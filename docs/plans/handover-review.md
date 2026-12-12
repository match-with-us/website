# Handover review of v0.2.1

Historical evidence from 2026-12-12 at `5fa816a`. The maintainer chose full-stack Start and instant-only scheduling in [ADR 0008](../adrs/0008-start.md). The [current plan](v0.3.0.md) tracks implementation.

| Read when needed | Contents |
| --- | --- |
| [Code and tests](../reviews/handover/code.md) | Findings by severity, source locations, verification and test cuts |
| [Performance](../reviews/handover/performance.md) · [CSV](../reviews/handover/samples.csv) | Public observations, local experiment, controls, limitations and reproduction |
| [Design proposal](../reviews/handover/design.md) | Landing, directory and signed-in workspace, with four static studies |
| [Documentation audit](../reviews/handover/documentation.md) | Editorial findings from the previous release |

## Baseline

The public homepage painted its main heading at 384 ms and marked the calendar interactive at 572 ms in one cold visit. The next directory navigation added **2.06 MB of fonts**. The public path from this runner cannot identify the user's LAN delay.

In a controlled gzip trial with four Chinese records, keeping the core fonts and dropping large range declarations reduced directory transfer from **4.92 MB to 0.52 MB**. Desktop median time to directory replacement fell from **860 to 190 ms**. The same change left the home calendar timing roughly flat. The v0.2.1 tests pass despite a reproducible loss of search input, focus and FAQ state during replacement. Optimize both load cost and correctness.
