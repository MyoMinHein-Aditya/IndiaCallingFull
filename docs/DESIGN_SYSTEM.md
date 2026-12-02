# IndiaCalling — "Architectural Ivory" design system

Calm, warm, architectural. Large quiet surfaces, fine borders, very few accents.
Tokens live in `tailwind.config.ts` and `src/app/globals.css`.

## Brand (from the logo, never altered)
The logo is `public/icon.svg` + wordmark (IndiaCalling `#FF6A00`, .ai `#00C853`).
Always render it with `<IndiaCallingLogo />` (`markOnly` for the square mark). Never redraw or recolour it.

| Role | Hex | Use |
|---|---|---|
| Logo black | `#0C0D11` | Primary buttons (`<Button variant="primary">`) |
| Saffron (logo) | `#FF6A00` | Tiny accents: active dots, live indicators, chart highlight |
| Accent | `#E65C00` / hover `#C24D00` | Orange text/links, focus ring, `variant="accent"` button (max one per surface) |
| India green (logo) | `#00C853` | "Live / connected" dots only |
| Success text | `#138A4B` | Success text and badges |

## Neutrals
| Token | Hex |
|---|---|
| Canvas | `#F5F1E8` |
| Sidebar / sand | `#F1ECE1`, `#EDE6D8` |
| Paper (cards, inputs, modals) | `#FFFDF8` |
| Subtle fill | `#FAF7F0` |
| Border | `#E6DFD1` (strong `#D6CCB9`) |
| Ink text | `#17150F` |
| Secondary text | `#6E6556` · tertiary `#A3998A` |
| Error `#C62828` · Warning `#B26A00` · Info `#2F5E8C` |

Do not use pure `bg-white`, zinc/gray/slate, purple, neon, or gradient washes.

## Type
- Display: Fraunces (`font-display`), weight 400, for page titles (PageHeader does this), section headings, hero, big numbers in metric cards. Never for body/labels/tables.
- Interface: Inter. Body 13–14px, labels 12px medium, metadata 11–12px `#6E6556`.
- Numbers: `tabular-nums`.
- Sentence case everywhere. No ALL-CAPS tracked eyebrows, no `·`-joined meta strings, no `→` glued to button labels.

## Shape and depth
- Radius: controls 10px, cards 16px (`rounded-2xl`), large showcase panels 22px. Pills only for badges/status.
- Cards: paper surface + 1px border + almost no shadow. Elevation (`shadow-elevated` / `shadow-float` / `.ic-float`) only for things that float: menus, modals, hero panels.
- Prefer whitespace and hairline dividers over boxes inside boxes.

## Motion
`ease-calm` (cubic-bezier(.22,1,.36,1)), 150–300ms. Motion responds to user action (open, expand, confirm). At most one orchestrated entrance per page. Always guard with `motion-safe:` / `prefers-reduced-motion`.

## Components (src/components/ui — use them, don't re-implement)
Button (primary | accent | secondary | outline | ghost | danger), Card*, Input/Select/Textarea/FormField, Badge, Modal, Tabs, DataTable, PageHeader, EmptyState, Tooltip, Skeleton*, ConfirmDialog, Toast, IndiaPhoneInput, Reveal.

## Copy
Plain, active, specific. Buttons say what happens ("Save agent", "Start campaign"). Empty states invite the next action. Errors say what happened and how to fix it. Never show fabricated numbers, customers, testimonials or recordings; show an empty state instead.
