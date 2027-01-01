# 粒子雕塑開場

2027-01-01 · Second visual prototype. The first dark-terminal pass was rejected for being text-heavy and visually weak. Research copy is unchanged.

## Direction

The first screen is the animation. A dense pixel/ASCII field fills the viewport, bursts on load, and assembles into a large `藍振虔` sculpture with a quiet candlestick spine. Drag, tap and scroll tear the form apart; it reforms when the pointer lifts. The tone stays finance research, not a game HUD.

Text on the first screen is only the name, one line of what he does, and two actions. The session panel and ticker are gone.

## Layout

The desk bar sits over the hero. Below the fold, `#work` is a scannable bento: title plus one-line takeaway. Full notes, the MAE chart and source links open on expand. About, method, log and contact stay available as short panels.

Phone is one column, tablet two columns, desktop a 12-column bento. Cards expand by tap, click, Enter or Space. Swipe and arrow keys move between cards.

## Particle field

Original canvas 2D code. No Three.js, no image assets.

- Desktop about 2600 particles. Tablet about 1500. Phone about 920.
- Most particles are pixels; a few are ASCII marks.
- Load: particles fly in and form the name. Idle: the form holds and flows.
- Hover repels, drag tears, click/tap sends a shockwave, scroll breaks the sculpture.
- The loop pauses when the tab is hidden or the hero leaves the viewport.
- `prefers-reduced-motion: reduce` draws the formed sculpture once.
- Knobs live at the top of `assets/field.js`.

## Visual tokens

- Desk `#070b10`, panel `#0e151d`, raised `#141d28`, line `#243140`.
- Ink `#e6edf4`, body `#c3ced9`, muted `#8b9aab`.
- Amber `#e0b15a`, data cyan `#6ec8c0`.
- System sans for Chinese text, tabular monospace for measured values. No font requests.
- Keep native links, visible focus, keyboard controls, chart announcements and reduced-motion support.

## Interaction notes

Without scripts, navigation, the default chart, the close table and every project note remain readable. The canvas is `aria-hidden`.
