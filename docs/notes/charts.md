---
topic: charts
triggers: [src/charts, BarChart, LineChart, StatTile, '--m-chart-1', charts.css]
updated: 2026-12-07
---

# Charts

`@bitstillery/mithril/charts` stands on its own: it needs no component library and no tokens but its own.

- **HTML laid out in percentages, not a canvas and not measured SVG.** It renders on the server, follows its
  container and the theme without code, and its text is text. Only the lines are SVG, stretched with
  `preserveAspectRatio="none"` and a stroke that doesn't scale. A charting library lost on size, and on having to be
  told the colours of every theme.
- **No pie and no second y-axis.** Angles are harder to compare than lengths, and two scales suggest a relation that
  comes from where they were put.
- **The series colours are an order.** Neighbours were checked for colour blindness (OKLab ΔE ≥ 8 for protan and
  deutan) and for normal vision (≥ 15) on 2026-12-02, on a near-white, a near-black and a dark teal surface.
  Reordering or replacing them needs that check again. Some of the light ones are below 3:1 against the surface,
  which is why the table is always there.
- **At most eight series have a colour**; the rest is grey. More hues cannot be told apart, so group the data instead.
- **A sparkline has no axes, no table and no numbers.** It only shows a direction, next to a `StatTile` that has the
  number; its `label` says in words what it shows, because the lines say nothing to a screen reader. What it is
  compared with is dashed, so the two are told apart without colour too. With a comparison or `ends` it gets one
  small line under it naming the lines and the span: two bare lines next to a number read as a rendering glitch.
