# Self-hosted fonts

The application serves the committed [WOFF2 files](../../web/src/assets/fonts/) and [font licenses](../../web/public/font-licenses/) from its own origin. Normal builds use those files directly.

The [font generator](../../scripts/fonts.py) splits each CJK face into two subsets for Latin and interface glyphs. It collects text from both message catalogs, components, pages, development and test school names, SQL tag labels and calendar symbols. The two Western variable faces retain their full character maps.

Competition names in result headings and detail titles inherit `--font-heading`. Match Slab supplies Roboto Slab for Latin text and Match Serif supplies Source Han Serif for covered Chinese glyphs. Other characters use installed fonts such as Noto Serif CJK SC, Songti SC or SimSun. Devices without those fonts choose their own fallback. Use `font-content` for variable body text such as summaries and organizer names.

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

The generator replaces the WOFF2 files and [CSS declarations](../../web/src/styles/fonts.css) together. Check both languages with populated directory and calendar views. Compare cold font transfers in the [browser reports](../../README.md#build-and-verify), including entries that use uncommon Chinese characters.
