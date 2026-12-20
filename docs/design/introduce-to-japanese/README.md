# MANABI – Introduce to Japanese handoff package

This is a standalone frontend concept package for the approved Class: Hiragana / Introduce to Japanese dashboard.

## Files
- `index.html` – page structure and sample lesson content
- `css/styles.css` – visual design system and responsive layout
- `js/app.js` – roadmap toggle, tabs, drawer panels, role-based demo visibility, and Back button behavior
- `docs/` – project standards, memory, role permissions, stroke-order requirements, and Claude implementation prompt
- `assets/` – put the approved MANABI school scenery and official MANABI Sensei mascot assets here

## Important integration notes
1. The scenic hero references `assets/SCENERY_REPLACE_WITH_APPROVED_MANABI_SCHOOL_BACKGROUND.png`. Replace this with the exact approved artwork. The image itself is not included because the current conversation did not provide a verified source asset file.
2. The Chat mascot is a placeholder glyph. Replace it with the official patented/approved MANABI Sensei asset already present in the source project. Do not redraw it.
3. The stroke-order panel is an integration slot. Connect it to the existing Kanji video component and its media data. Do not ship it as a fake video or static substitute.
4. `currentUserRole` in `js/app.js` is demo-only. Production role checks must use the authenticated app session and be enforced by backend APIs.
5. Back button is included on this class page. Apply the documented global class-page Back Button Standard to every class page.

## Run locally
Open `index.html` in a browser. For best results, use a local static server.
