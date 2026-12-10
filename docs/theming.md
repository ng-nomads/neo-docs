# Theming

A library team sets the colours of its docs site in `site.theme` in `neo-docs.config.json`.
Every key is optional. The tools check the block and stop with one clear sentence when a value is wrong.

```json
"site": { "theme": { "mode": "auto", "preset": "teal", "tokens": { "--radius": "10px" } } }
```

## Keys

| Key | Value | Meaning |
| --- | --- | --- |
| `mode` | `"light"`, `"dark"`, `"auto"` | The default mode. `auto` follows the system. Default: `auto`. |
| `preset` | `azure`, `teal`, `violet`, `graphite` | The default accent. Default: `azure`. |
| `seed` | `#rgb` or `#rrggbb` | One colour. The site accent comes from it. It wins over `preset`. |
| `tokens` | `{ "--name": "value" }` | CSS custom properties for light and dark. |
| `darkTokens` | `{ "--name": "value" }` | CSS custom properties for dark only. They win over `tokens`. |
| `css` | file path | An extra CSS file. The path is relative to the config file. |

A token name starts with `--`. A value is text without `;`, `{`, `}`, `<` or `>`.

## Presets

The list of presets is in `prototype/tools/theme/theme-presets.cjs`. Each preset has an `id`, a `label` and a `seed`.
`azure` has its own token values. They equal the values in `prototype/css/shell/tokens.css`.
The other presets get their tokens from their seed.

## From seed to tokens

The tools keep the hue of the seed and make six tokens for light and for dark.
They use the OKLCH colour space. They change the lightness in small steps until the contrast rule holds.
The rule is WCAG 2 text contrast of at least 4.5.

- Light: `--primary` on white and on the page colour. `--on-primary` on `--primary`. `--tok-key` on the code background.
- Dark: the same pairs on the dark surfaces. `--primary` is a light tone with less chroma.
- `--primary-hover` is one step darker in light and one step lighter in dark.
- `--primary-weak` and `--primary-weak-2` are `--primary` at 8 % and 14 % alpha.

A grey seed works. The accent is then grey.

## How the page gets the theme

The dev server and the build put one `<style id="neo-theme">` and one small `<script>` into the head of the page.
The script runs before the first paint, so the page does not flash the wrong theme.
The CSS has one rule per preset and one for the site accent. The config tokens come after them and win.
Your extra CSS file comes last. The tools write `window.NEO_THEME` for the theme menu.

## The viewer menu

A reader picks light, dark or auto, and an accent. The page saves the choices in `localStorage` (`neo-theme`, `neo-accent`).
The config only sets the default. A saved choice wins.
When `tokens` or `darkTokens` set `--primary`, the accent is locked. The menu does not offer a choice.

## What this does not theme

The anatomy stage keeps its own paper, ink and layout. It follows only the accent (the active note, the wires, the light wash) and dark mode.
The preview iframe is not themed by this block. The library themes the component under preview by itself.

## Mermaid diagrams

Mermaid diagrams in guides and component docs follow the theme. The shell reads the theme tokens (surface, text, border, accent) and gives them to Mermaid as `themeVariables`. Light and dark mode and the accent apply. When the reader changes the theme, the diagrams draw again. There is no separate Mermaid theme to set. Code: `prototype/js/mermaid/mermaid-theme.js`.
