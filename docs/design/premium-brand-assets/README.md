# MANABI Premium Brand Assets

This package contains the approved Premium Japanese Academic brand direction:

- `manabi-primary-logo.svg` — editable vector primary logo lockup.
- `manabi-brand.css` — reusable CSS variables and responsive brand components.

## SVG usage
Use the SVG directly as an image asset:

```html
<img src="/assets/manabi-primary-logo.svg" alt="MANABI — Beyond Japanese, Beyond Boundaries" />
```

For the CSS classes, use a separate square emblem asset for `.manabi-brand__symbol` if you want a responsive HTML lockup rather than the full SVG. The included SVG is the complete horizontal lockup with both taglines.

## Brand colors
- Momiji Red: `#C71925`
- Deep Red: `#A80F1C`
- Deep Navy: `#142943`
- Charcoal: `#292929`
- White: `#FFFFFF`

## Important implementation notes
- Keep the emblem shape and the Japanese 学び mark consistent across app, website, and documents.
- Use the full lockup for brand/marketing surfaces.
- Use a compact emblem + MANABI wordmark for the application header; omit taglines at small sizes.
- Do not add decorative scenery to the compact application logo.
- Fonts are declared with fallback stacks; load the desired licensed fonts in the host project if required.
