# 量化研究終端

2027-01-01 · Visual prototype for the December 26 research edition. Content is unchanged; layout, colour and interaction are new.

## Direction

The site now reads as a dark quantitative-finance desk: a terminal-like opening, then a bento of research cards. The tone stays internship and research, not a game HUD. Traditional Chinese copy, measured values and negative results stay in the foreground.

The previous beige paper, Taipei engraving and vermilion bookmark are retired from the page. The hero visual is a hand-written 2D ASCII/pixel particle field. No generated images, no Three.js, no webfonts, no large bitmaps.

## Layout

Open with a compact desk bar, then a two-column hero: name, first-person introduction and actions on the left; the particle field on the right. A static research strip under the hero repeats four facts already on the page (179 shared days, 103.26 bp close MAE, seven-quarter memory comparison, retired gold backtest).

`#work` is a bento of six cards. Phone is one column, tablet two columns, desktop a 12-column bento with the TAIEX study spanning two rows. Each card shows its number, topic, headline and meta. Tap, click, Enter or Space expands the note. On touch devices a horizontal swipe moves to the previous or next visible card. Arrow keys do the same when a card toggle is focused. Escape collapses the open card.

The TAIEX card still pairs the short result with five horizontal bars. The scale stays at zero to 160 basis points. Values are printed, and the minimum is named in text. The two-market close table remains available without JavaScript.

About, method, chronology and contact stay anchored prose, now in terminal panels rather than paper spreads.

## Particle field

The field is original canvas code. Inspiration is the lightweight ASCII ponds at ascii.3301921.xyz, ascii-koi and koi-ascii; no source was copied.

- Desktop: 80–120 particles. Phones and tablets: 40–60.
- Glyphs are terminal marks (`· + : * ░ ▒ 01`), not fish or sprites.
- Idle motion is a slow lattice drift. Click or tap emits a ripple that pushes particles out; they spring home.
- Scroll adds a short parallax offset by depth.
- The loop pauses when the tab is hidden or the hero leaves the viewport.
- `prefers-reduced-motion: reduce` draws one static frame and skips the loop.
- Knobs live at the top of `assets/field.js`: counts, colours, density, spring, ripple force, glyph set.

## Visual tokens

- Desk `#070b10`, panel `#0e151d`, raised `#141d28`, line `#243140`.
- Ink `#e6edf4`, body `#c3ced9`, muted `#8b9aab`.
- Amber `#e0b15a` for emphasis, active controls and the best chart row.
- Data cyan `#6ec8c0` for secondary marks and idle particles.
- Loss `#d37a6a` only where a retired or weaker result needs a quiet warning.
- System sans for Chinese text, tabular monospace for labels, ticks and measured values. No font requests.
- Content width up to 1180px. Bento at 1100px, two columns from 700px, single column below that. Mobile navigation at 700px.
- Keep native links, visible focus, keyboard controls, button states, chart announcements and reduced-motion support.

## Interaction notes

Without scripts, navigation, the default chart, the close table and every project note remain readable. Filters, chart switches, card expand and the particle field are enhancements. The field canvas is `aria-hidden`; it is decoration, not content.
