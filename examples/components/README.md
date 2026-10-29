# Components sandbox

Every component in `@bitstillery/mithril/components`, each with its model's live value and how it's
written.

```bash
bun run dev      # Bun's dev server: bundles the TSX and the CSS (nesting, @import, light-dark())
bun run build    # → dist/
```

`?theme=light` or `?theme=dark` pins a theme for one visit; `?dialog` opens the edit dialog on load,
and `?validate` shows every error of the sign-up form. `?shell` shows the Shell demo as a whole page;
add `&details` to open the context panel or `&nav` to open the nav drawer.
Both exist for screenshots.
