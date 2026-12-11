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
