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

Original canvas 2D code. No Three.js, no image assets, no copied reference source.

- Desktop six koi, tablet four, phone three, spaced across the pond.
- Water is a quiet character field. Ripples use a two-buffer wave grid.
- Each koi is drawn as ASCII characters on a following spine, with a tapering body, fins, markings and a forked tail.
- The loop pauses when the tab is hidden or the hero leaves the viewport.
- `prefers-reduced-motion: reduce` draws one still pond.
- Knobs live at the top of `assets/pond.js`.

## Visual tokens

Tokens live on `html[data-palette]`. System sans for Chinese text, tabular monospace for measured values. No font requests.

## Interaction notes

Without scripts, navigation, the default chart, the close table and every project note remain readable. The canvas is `aria-hidden`.
