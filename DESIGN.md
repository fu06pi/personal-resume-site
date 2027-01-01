# ASCII 錦鯉池開場

2027-01-01 · Third visual prototype. The owner asked for a koi pond hero, no name in the center, and a new colour system. Research copy is unchanged.

## Direction

The first screen is the pond. Several ASCII koi swim across a full-viewport canvas. Tap, click and drag leave ripples; nearby fish scatter, then settle back into cruise. Scroll shifts the water. The center stays empty for a later decision. The name is a visually hidden `h1`.

Hero text is one line of what he does, plus two actions, placed at the bottom so they do not compete with the fish.

## Palettes

A preview-only switcher, also `?palette=1|2|3`:

1. Ink black, warm white, one vermilion koi.
2. Deep ink-green pond, cream, gold.
3. Paper white, black ink fish, one red accent.

The live `main` site does not show the switcher.

## Layout

The desk bar is brand plus navigation. Below the fold, `#work` is a scannable bento: title plus one-line takeaway. Full notes, the MAE chart and source links open on expand.

Phone is one column, tablet two columns, desktop a 12-column bento.

## Pond

Original canvas 2D code. No Three.js and no image assets. The koi outline and character-grid shading follow the public method in these open-source ponds; the source here is written for this site.

- [stqfdyr/ascii-pond](https://github.com/stqfdyr/ascii-pond) (MIT): spine projection, koi half-width, swept fins, notched tail, tile wash plus density glyphs.
- [pursurer/ascii-koi](https://github.com/pursurer/ascii-koi) (MIT): the same spine raster, with markings pinned to body coordinates.
- [stackedlol/ascii-sharks](https://github.com/stackedlol/ascii-sharks) (MIT) and [Ahmet-Dedeler/ascii-koi](https://github.com/Ahmet-Dedeler/ascii-koi) (MIT): shaded character cells, sparse glyphs on lit skin, dense glyphs in shadow.
- [Luckmorecat/koi-ascii](https://github.com/Luckmorecat/koi-ascii) (MIT) and [i098/ascii-koi](https://github.com/i098/ascii-koi) (Apache-2.0): visual references for elongated bodies and flowing tails.

- Desktop six koi, tablet four, phone three. Each fish picks a far point in the hero, turns at the edges, and wraps, so the pond fills the viewport.
- The canvas follows the hero box. A ResizeObserver catches the late layout that htmlpreview and slow stylesheets can produce, so the fish are never left in a short top strip.
- Water is a quiet character field. Ripples use a two-buffer wave grid.
- Each koi is a 20-node spine with a travelling wave. The body is a slim taper with a distinct head, swept fins and a long notched tail. Cells are washed in skin or patch colour and etched with a brightness glyph.
- The loop pauses when the tab is hidden or the hero leaves the viewport.
- `prefers-reduced-motion: reduce` draws one still pond.
- Knobs live at the top of `assets/pond.js`.

## Visual tokens

Tokens live on `html[data-palette]`. System sans for Chinese text, tabular monospace for measured values. No font requests.

## Interaction notes

Without scripts, navigation, the default chart, the close table and every project note remain readable. The canvas is `aria-hidden`.
