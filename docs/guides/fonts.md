# Self-hosted fonts

The browser loads WOFF2 shards from the same origin as the application. Each family has a local subset name and CSS Unicode ranges. The committed assets are sufficient for clean builds. Upstream notices live in `web/public/font-licenses` and are distributed with the application.

| Local family | Original font | Upstream |
| --- | --- | --- |
| Match UI | Sarasa UI SC Regular and Semibold | [Sarasa Gothic v1.0.44](https://github.com/be5invis/Sarasa-Gothic/releases/tag/v1.0.44) |
| Match CJK Mono | Sarasa Mono SC Regular | [Sarasa Gothic v1.0.44](https://github.com/be5invis/Sarasa-Gothic/releases/tag/v1.0.44) |
| Match Serif | Source Han Serif CN Semibold | [Source Han Serif](https://github.com/adobe-fonts/source-han-serif/tree/release/SubsetOTF/CN) |
| Match Slab | Roboto Slab Variable | [Roboto Slab](https://github.com/googlefonts/robotoslab/tree/main/fonts/variable) |
| Match Mono | JetBrains Mono Variable | [Google Fonts](https://github.com/google/fonts/tree/main/ofl/jetbrainsmono) |

To regenerate, extract the unhinted Sarasa TTFs, collect the six source files using the names listed in `scripts/fonts.py`, and pass their directory to the script in a Python environment with fontTools 4.60.1 and Brotli 1.2.0. The script removes hinting, subsets glyphs, renames the derivative families and writes the CSS declarations together with the WOFF2 shards.

The generator takes interface text from the English and Simplified Chinese message catalogs. It also includes interface symbols used in the server templates and React components, weekday and month characters rendered by Intl, and the development school's display name. Each CJK face has a small Western interface shard, a translated interface shard and range-based shards covering every other code point in the upstream face. The two compact Western variable fonts retain their entire character maps. Regenerate the committed files when translations or source fonts change. A normal application build uses the committed WOFF2 files directly.

The desktop browser performance check measures actual font transfers on a new Chinese and English browser profile. Both home pages have a 600 KiB cold font budget. The report includes five cold visits and a warm reload in each locale, at 10 ms simulated network latency and 50 Mbit/s. In the project's Chromium test image, run `bun performance.ts production http://app.test:8080` for the Go build or `bun performance.ts vite http://localhost:5173` for the development server. Run the Vite check immediately after server startup to capture its first navigation. Reports are written to `/artifacts/performance-<mode>.json`; set `MATCH_PERF_ARTIFACTS` to select another output directory.
