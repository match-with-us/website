# Load and interaction evidence

Measured 2026-12-12 on v0.2.1, commit `5fa816a`. [Decisions and sequence](../../plans/handover-review.md) · [Sample data](samples.csv)

## What visitors experienced

One fresh Chinese Chromium profile visited [the public home page](https://matchwith.us/), reloaded it and opened [the directory](https://matchwith.us/competition). No artificial limits, authentication or production writes. Numbers in the last two rows are incremental.

| Page | TTFB | FCP | LCP | Calendar ready flag or directory replacement | Last font completion | Transfer | Fonts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Home | 253 ms | 384 ms | 384 ms | 572 ms | 504 ms | 699 kB | 430 kB |
| Home reload | 41 ms | 88 ms | 88 ms | 118 ms | 90 ms | 7 kB | 0 |
| Directory after home | 57 ms | 104 ms | 104 ms | 140 ms | 199 ms | 2,083 kB | 2,063 kB |

The headline painted early. Moving to the directory added nine WOFF2 requests and only 11 kB of JS. The first seven additional files also appear with an empty local directory. Navigation was fast on this connection. Extra bytes and the gap between paint and interaction matter more as bandwidth and CPU fall.

A separate anonymous curl GET to the public root negotiated HTTP/2, received a Cloudflare HKG response, reached TLS at 140 ms and first byte at 204 ms. HTML was compressed (zstd), dynamic and private. In Chromium the hashed home assets were edge hits. Two additional directory fonts missed. This identifies the route **from this runner**. The user's device, DNS, network path, browser extensions and origin timing are unknown. A shared router alone does not identify the path to the domain. There is no evidence here for blaming a particular ISP, the LAN or a slow database. Measure the actual client path before changing DNS or proxy settings.

## Controlled comparison

Fresh Vite build and embedded Go binary in a temporary checkout. The entry JS and CSS fingerprints matched production (`index-CY9t_jLP.js`, `index-BlissrUG.css`). The older ignored local build had a different JS hash. PostgreSQL 18 and Valkey ran on private sockets. Test identity and data were synthetic. A first request after starting the binary reached the first byte in 9.7 ms. With a warm process and unthrottled loopback, one seeded home and directory visit each reached FCP at 44 ms and replaced the calendar and directory at 115 and 122 ms respectively.

A temporary loopback proxy gzipped HTML, JS, CSS and JSON. The treatment removed only CSS font-face declarations for the large range shards with a `-u<hex>-` filename. It kept all core Latin, interface and brand faces. Everything else, including Go, React, the database and the JS graph, stayed the same.

| Cold Chinese directory | Samples | Requests | Transfer | Fonts | FCP | LCP | Directory DOM replaced |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop, current fonts | 3 | 45 | 4,922 kB | 4,669 kB | 88 ms | 880 ms | 860 ms |
| Desktop, core faces | 3 | 31 | 525 kB | 300 kB | 80 ms | 200 ms | 190 ms |
| Phone profile, current fonts | 1 | 45 | 4,922 kB | 4,669 kB | 304 ms | 4,124 ms | 4,098 ms |
| Phone profile, core faces | 1 | 31 | 525 kB | 300 kB | 228 ms | 816 ms | 793 ms |

The desktop transfer dropped **89%**. The directory replacement happened about **670 ms earlier**. The single phone trial demonstrates sensitivity to bandwidth and CPU. It cannot predict a real handset. The home page with a competition today dropped from 1,137 to 674 kB but the calendar flag moved from 251 to 264 ms in single trials. Home still needs separate interaction work. No framework migration was benchmarked.

| Direct Go HTTP, desktop | Samples | Transfer | Fonts | FCP | LCP | Replacement or calendar flag |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Empty home | 1 | 1,331 kB | 430 kB | 176 ms | 176 ms | 325 ms |
| Empty directory | 1 | 2,710 kB | 1,880 kB | 148 ms | 516 ms | 508 ms |
| Seeded home | 3 | 1,767 kB | 865 kB | 156 ms | 156 ms | 315 ms |
| Seeded directory | 3 | 5,509 kB | 4,669 kB | 152 ms | 944 ms | 927 ms |
| Same directory, system font override | 3 | 840 kB | 0 | 144 ms | 144 ms | 238 ms |
| Directory after seeded home | 3 | 3,998 kB | 3,934 kB | 60 ms | 84 ms | 75 ms |
| Seeded directory reload | 1 | 41 kB | 0 | 32 ms | 64 ms | 51 ms |
| English UI with Chinese titles | 1 | 3,883 kB | 3,043 kB | 152 ms | 676 ms | 665 ms |
| Member dashboard | 3 | 4,712 kB | 3,888 kB | 156 ms | 600 ms | 574 ms |
| New competition | 1 | 3,246 kB | 2,190 kB | 156 ms | 648 ms | 640 ms |


The 50 Mbit/s directory waterfall shows font requests starting around 127–139 ms and dynamic modules around 163 ms. The 4.5 kB Directory module completed at 806 ms in the first run. The main thread then recreated the directory. This is shared bandwidth and request scheduling. There is no explicit await on font readiness in application code. The first paint remained early throughout. A reload reused immutable assets and hid most of the cost.

### CSV key

The 41 entries in [samples.csv](samples.csv) exclude the repository's own performance suite. Blank timestamps mean the event was absent. A zero long-task duration means no long task was reported.

| Sample names | Meaning |
| --- | --- |
| online, onlineWarm, onlineNav | Public home, reload and directory |
| control, subset | Local gzip directory, original and reduced font declarations. Home and Phone suffixes indicate home or phone directory. |
| empty, emptyWarm, emptyList | Empty database home, reload and directory |
| landing, landingNav, list, listWarm, listLite, en | Direct seeded home, onward directory, cold directory, reload, system fonts only and English UI directory |
| desk, collapsed, editor | Member dashboard, collapsed preference and creation form |
| phone, phoneList, phoneLite, phoneDesk | Direct mobile home, directory, system-font directory and dashboard |
| plain, plainList | Unthrottled local home and directory |

## Reproduction recipe

1. Build HEAD using the pinned toolchain. Start the binary with disposable PostgreSQL and Valkey, local HTTP and no configured schools. Use the repository E2E image with headless Chromium 156.0.8078.80. For the original baseline run the supplied production and Vite checks before adding records.
2. Measure empty then populated routes. Use one complete test author and four visible events named 全国大学生数学建模竞赛, 中国国际大学生创新大赛, 全国大学生电子设计竞赛 and 中国大学生计算机设计大赛. Start on consecutive days from today in Shanghai. End each six days later. Use 校学生会 for the organizer, one source, math and academic tags, and follow the first two. Load the member workspace from a local fixture session.
3. Use fresh browser contexts, zh-CN, Shanghai time, desktop 1440 × 900 at 10 ms and 50 Mbit/s. Use 390 × 844 with mobile emulation, 50 ms, 10 Mbit/s and 4× CPU slowdown for phone diagnostics. Alternate control then treatment within each desktop pair. A warm reload and a subsequent directory navigation reuse the originating profile. The seeded data apply to local runs only.
4. Install observers before navigation. Record navigation timing, Paint Timing, LCP, long tasks, layout shifts without recent input, the last font loadingdone event, first child removal per island and the calendar flags. Snapshot after fonts settle and network idle. Sum navigation and resource transferSize in decimal bytes. Browsers estimate headers and can hide cross-origin bytes. CDP encoded totals in the original test differ slightly. Local CDP network emulation does not give a reliable wire TTFB. Use the unthrottled direct measurements for server latency.
5. Use medians where there are three observations. These are diagnostic samples from one runner. DOM replacement and the calendar flag are proxies. Verify keyboard, focus and actual responses independently. For deployment validation compare anonymized same-device browser waterfalls from the public hostname and a known local test endpoint at matching cache and sign-in states. Do not collect cookie values, OIDC query strings, personal data or raw search terms.

## Behavioral checks on disposable data

| Action | Observed result |
| --- | --- |
| Pause the Directory chunk, type 数学建模 into the server search box, then release | Text became empty and focus left the input. |
| Pause Home, expand an FAQ answer, then release | One open native disclosure became zero expanded answers. |
| Submit 数学 on the directory | The URL changed. The header login return path still omitted the query. |
| Reset the personal scope with two follows | The URL lost the scope and showed all four events. |
| Reload a dashboard with the sidebar previously collapsed | Summed shifts without recent input reached 0.139 in one run vs approximately zero when expanded. |
| Open the time zone menu | Chromium rendered 419 radio items and reported a 93 ms long task. |
| Paste 350 repeated short Markdown sections and type once | 9,801 characters, long tasks of 1,679 and 71 ms in the observation window. This stresses structural density. Profile before assigning individual costs. |
| Block the RichEditor JS chunk on the narrow create page | The editor island lost all children including the title field. |
| Open a published GFM table with four descriptive Chinese headers on a 390 px viewport | A 756 px table expanded document scroll width to 776 px. |

With 20 active or upcoming events all followed, adding 16 KiB of notes to each increased the raw directory HTML from 93,757 to 421,437 bytes and the dashboard from 162,458 to 817,818 bytes. The JSON state grew by exactly 320 and 640 KiB. Repeated test text compresses artificially well. These figures quantify redundant serialization, parsing and memory, independent of network compression.
