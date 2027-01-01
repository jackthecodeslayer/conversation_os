# Conversation OS — Material 3 Expressive & Social Game UI Research (v2)

## 1. Google Stitch & Material 3 Expressive (M3E) Consultation
- **Google Stitch MCP Status:** Checked `StitchMCP:list_projects`; the server returned an unauthenticated OAuth error in this environment, so no Stitch-generated screens are claimed here.
- **Official Material 3 Expressive Guidelines (`m3.material.io`) Applied:**
  1. **Minimum 48×48dp Touch Targets & 8dp Gap:** Even compact actions must maintain a `48dp` hit target with at least `8dp` separation between distinct buttons (never squeezing `Invite` and `Play` into a cramped trailing corner).
  2. **Button Sizes (XS–XL) & Connected Button Groups:** Separate primary CTAs (`48dp` Medium/Large filled buttons or FABs) from secondary actions using dedicated **footer action rows** or **connected button groups** rather than sharing horizontal space with text metadata.
  3. **M3E Spring Physics (Motion Tokens):**
     - **Spatial Springs** (overshoot allowed in Expressive mode): Fast (`damping ~0.6, stiffness ~800`) for buttons/chips; Default (`damping ~0.8, stiffness ~380`) for bottom sheets and FABs; Slow (`damping ~0.8, stiffness ~200`) for screen transitions.
     - **Effect Springs** (`damping 1.0`, no overshoot): Used for opacity and color shifts.
  4. **8dp Spacing Grid:** Consistent `16dp` outer margins, `12dp–16dp` internal card padding, and `24dp` section rhythm so nothing feels cramped.

---

## 2. Layout Fixes for "Squeezed Buttons"
- **Hero CTA:** Move `+ New Lobby` out of a squeezed right-hand column inside a banner into a dedicated **bottom-right / center M3E Extended FAB** or full-width hero button.
- **Lobby Cards:** Stack layout vertically inside each card:
  - *Row 1:* Game icon + Lobby/Game Title + Live Turn/Player Pill.
  - *Row 2:* Friend avatar stack + status text (`Sarah, Maya +1 • 2m ago`).
  - *Row 3 (Dedicated Footer):* Full-width `48px` **Button Group** (`Invite` + `Jump In`) with generous `10px` gap—zero text truncation or narrow touch targets.
