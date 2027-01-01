# 藍振虔 Chain Lan ｜ 市場筆記

[Public site](https://fu06pi.github.io/personal-resume-site/) · Research edition 2026-12-26 · Visual prototype 2027-01-01

A Traditional Chinese portfolio about market research and financial analysis. GitHub Pages serves the root of `main`. No build, telemetry, external font or live market feed is required.

The 2027-01-01 branch is a visual prototype only: a full-viewport ASCII koi pond, minimal hero text, three preview palettes, and bento cards with one-line takeaways. Research copy is unchanged. Review the pull request before merging; `main` stays the live paper edition until then.

## Research and sources

The six entries cover TAIEX and TX price forecasts, Nanya Technology and Winbond, the retired XAUUSD reversal strategy, a League of Legends regression, a proposed opening-range study and a policy research project. The course projects are summaries only.

The interactive chart uses 179 shared evaluation days per market (2026-01-02 through 2026-09-30). These are retrospective comparisons with different information sets, with no new out-of-sample or live claims. MAE in basis points is normalized by the prior close. The five method rows in `assets/notes.js` match the HTML row order.

1. Night baseline, Ridge with night data in the gap model, and Ridge without night data use [price-comparison.csv](https://github.com/fu06pi/tw-market-scenario-engine/blob/d7de4eb93830616f53ad36d6a889baaffdfdf969/reports/academic/2026-11-16/price-comparison.csv), column `mae_bps`.
2. The night residual and price-only TimesFM 3 models use [timesfm3-summary.json](https://github.com/fu06pi/tw-market-scenario-engine/blob/d7de4eb93830616f53ad36d6a889baaffdfdf969/reports/followup/2026-11-16/timesfm3-summary.json), fields ending in `_mae_bps` for open, high, low and close. Round the source values to two decimals.
3. The [gold strategy retirement note](https://github.com/fu06pi/mt5-auto-trading-system/blob/af5845fd3e5d2e7615e522423c7e7ec5f03ed575/docs/retired_strategies/xauusd_ict_smc_reversal.md) documents the best tested variant, `ob_only`, with 133 simulated trades, PF 0.786 and 4.79% maximum drawdown. The original baseline was a different variant.

## Page structure

- `#top` is a full-viewport ASCII koi pond. The name stays in a visually hidden heading. The only visible hero text is one line of work and two actions. Preview palettes: `?palette=1`, `?palette=2`, `?palette=3`.
- `#work` has category filters, a bento of six expandable cards, an interactive comparison and a static two-market table. Cards show a title and one-line takeaway until opened.
- `#about`, `#approach`, `#timeline` and `#contact` cover background, forecasting practice, notes and public contact information.

## Content rules

1. Do not label intended internship applications as completed employment or internships.
2. Do not present pending securities/futures/banking certifications as passed.
3. Do not claim automated trading profit, production readiness or model accuracy from plans, backtests or simulations.
4. Keep user-provided academic documents private unless separately approved for publication.
5. Do not publish credentials, keys, financial account identifiers, trading logs, account balances or local machine details.
6. Link to public source repositories and disclose AI-assisted development without overstating proficiency.
7. Date historical metrics, distinguish strategy backtests from actual accounts, and retain failed trials where relevant.

## Preview and deploy

From the repository root run `python3 -m http.server 8088` and open http://localhost:8088/. Check all anchor targets and the 6 / 3 / 2 / 3 project counts. Switch markets and all four price fields, cross-check both close series with the table, expand each card, and test the mobile menu including Escape. Without scripts, the navigation, default chart, table and project notes remain available. Check the narrowest display at 320px.

Keep HTML fallback values, sources, scripts, styles, design notes and asset version queries in sync. After committing, verify Pages deployment for the same commit and inspect the public site. Do not merge a visual prototype to `main` until the owner has reviewed it.
