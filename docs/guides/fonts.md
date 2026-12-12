# Self-hosted fonts

The application serves the committed [WOFF2 files](../../web/src/assets/fonts/) and [font licenses](../../web/public/font-licenses/) from its own origin. Normal builds use those files directly.

The [font generator](../../scripts/fonts.py) splits each CJK face into Latin and interface subsets. It collects text from both message catalogs, components, pages, development and test school names, SQL tag labels and calendar symbols. Roboto Slab and JetBrains Mono retain their full character maps.

Competition names in result headings and detail titles inherit `--font-heading`. Match Slab supplies Roboto Slab for Latin text and Match Serif supplies Source Han Serif for covered Chinese glyphs. Other characters use installed fonts such as Noto Serif CJK SC, Songti SC or SimSun. Use `font-content` for variable body text such as summaries and organizer names.

The [document shell](../../web/src/routes/__root.tsx) preloads `source-han-ui.woff2` for Simplified Chinese. Other subsets load according to the CSS font stack and Unicode ranges. If a generated filename changes, check both the preload import and the CSS.

| Family | Source files | Upstream |
| --- | --- | --- |
| Match UI | `SarasaUiSC-Regular.ttf`, `SarasaUiSC-SemiBold.ttf` | [Sarasa Gothic v1.0.44](https://github.com/be5invis/Sarasa-Gothic/releases/tag/v1.0.44) |
| Match CJK Mono | `SarasaMonoSC-Regular.ttf` | [Sarasa Gothic v1.0.44](https://github.com/be5invis/Sarasa-Gothic/releases/tag/v1.0.44) |
| Match Serif | `SourceHanSerifCN-SemiBold.otf` | [Source Han Serif](https://github.com/adobe-fonts/source-han-serif/tree/release/SubsetOTF/CN) |
| Match Slab | `RobotoSlab.ttf` | [Roboto Slab](https://github.com/googlefonts/robotoslab/tree/main/fonts/variable) |
| Match Mono | `JetBrainsMono.ttf` | [Google Fonts](https://github.com/google/fonts/tree/main/ofl/jetbrainsmono) |

## Regeneration

When the interface glyph set or source fonts change, gather the six files above in one directory. Use the unhinted Sarasa TTFs and a Python environment with fontTools 4.60.1 and Brotli 1.2.0.

```sh
python3 scripts/fonts.py /path/to/font-sources
```

Commit the generated WOFF2 files and [CSS declarations](../../web/src/styles/fonts.css) together. Run `bun run test:e2e` and compare `transfer.Font` and `fontsReadyMs` in the [browser reports](development.md#browser-reports). The [probe](../../tests/e2e/performance.ts) sets a 450,000-byte font budget for the direct Chinese directory and for the combined home and search flow. Check layout and fallback glyphs with uncommon competition names in both locales.
