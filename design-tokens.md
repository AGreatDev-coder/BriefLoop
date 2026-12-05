# BriefLoop Design Tokens & Physical Glyph System (Sand + Terracotta + Cobalt)

## 1. Semantic Colour System

| Token | Hex | Semantic Job |
|---|---|---|
| `--sand-50` | `#FAF5E9` | Lightest paper highlight, cards on sand, text on dark |
| `--sand-100` | `#F3EAD7` | **Light section background + paper** |
| `--sand-200` | `#E6D8BC` | Secondary paper, cards on sand, client chat bubbles |
| `--sand-400` | `#C9B68F` | Rules, hatching, dividers, masking tape, `todo` wax seal |
| `--sand-600` | `#8C7A55` | Muted text on sand (18px+ or bold only) |
| `--cobalt-950` | `#071344` | Deepest shadows only, 3D backdrop depth, punch cavities |
| `--cobalt-800` | `#12288A` | **Dark section background** & primary body ink on sand |
| `--cobalt-600` | `#1A3BB8` | **Brand & Confirmed:** primary UI, links, active tab, fill tube, Confirmed highlighter |
| `--cobalt-400` | `#5A7AE0` | Hover/secondary on dark, dashed outline on Assumed hatch, 3D rim light |
| `--terracotta-700` | `#9C3A22` | Small accent text on sand |
| `--terracotta-600` | `#A8432A` | **Fill for buttons/blocks carrying small text** (passes AA at 5.51:1) |
| `--terracotta-500` | `#C4553A` | **Large blocks, stamps, shapes, big type, wavy underlines, footer CTA** |
| `--terracotta-300` | `#E8896C` | Accent text/shapes on cobalt surfaces |

## 2. Automated WCAG Contrast Audit

| Foreground | Background | Ratio | Grade | Usage |
|---|---|---|---|---|
| `cobalt-800` (`#12288A`) | `sand-100` (`#F3EAD7`) | **10.35:1** | AAA | Body text on sand sections |
| `cobalt-800` (`#12288A`) | `sand-50` (`#FAF5E9`) | **11.38:1** | AAA | Body text on paper cards |
| `cobalt-800` (`#12288A`) | `sand-200` (`#E6D8BC`) | **8.79:1** | AAA | Client chat bubbles & secondary cards |
| `cobalt-600` (`#1A3BB8`) | `sand-100` (`#F3EAD7`) | **7.44:1** | AAA | Headings, links, Confirmed labels |
| `terracotta-700` (`#9C3A22`) | `sand-100` (`#F3EAD7`) | **5.77:1** | AA | Small accent labels on sand |
| `terracotta-500` (`#C4553A`) | `sand-100` (`#F3EAD7`) | **3.73:1** | AA-Large | Large headings (24px+), shapes, borders |
| `sand-50` (`#FAF5E9`) | `cobalt-800` (`#12288A`) | **11.38:1** | AAA | Text on dark desk sections |
| `terracotta-300` (`#E8896C`) | `cobalt-800` (`#12288A`) | **4.85:1** | AA | Accent text on cobalt desk sections |
| `sand-50` (`#FAF5E9`) | `cobalt-600` (`#1A3BB8`) | **8.17:1** | AAA | Primary cobalt UI & Confirmed highlights |
| `sand-50` (`#FAF5E9`) | `terracotta-600` (`#A8432A`) | **5.51:1** | AA | Primary terracotta buttons, pull-tab, badges |
| `sand-50` (`#FAF5E9`) | `terracotta-500` (`#C4553A`) | **4.10:1** | AA-Large | Large footer CTA headline & shapes |

## 3. Custom Physical Glyph System (`src/components/Glyphs.jsx`)
- **Confirmed (`ConfirmedGlyph`)**: Cobalt-600 (`#1A3BB8` at 85%) highlighter swipe with Sand-50 nib line.
- **Assumed (`AssumedGlyph`)**: Sand-400 diagonal hatch inside a dashed Cobalt-400 (`#5A7AE0`) outline with a hand-drawn `?`.
- **Missing (`MissingPunchGlyph`)**: Circular hole punch with Terracotta-500 (`#C4553A`) ring and Cobalt-950 (`#071344`) shadow cavity.
- **Red-flag words (`.redflag-wavy`)**: Terracotta-500 wavy underline (`2px`, `underline-offset: 4px`) keeping original text colour + superscript tally + hover paper-slip reason.
- **Priority Tallies (`TallyPriority`)**: 3 / 2 / 1 Terracotta-500 ink strokes.
- **Feedback Stamps**: Change Request = Terracotta-600; Tweak = Cobalt-600; Needs Decision = Sand-100 with dashed Terracotta-500 border.
- **Status Wax Seals (`WaxSealDot`)**: `todo` = Sand-400, `in_progress` = Terracotta-500, `done` = Cobalt-600, `approved` = Cobalt-800 (`#12288A`) with Sand-50 hand-drawn ink tick.
