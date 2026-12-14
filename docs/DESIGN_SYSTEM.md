# SUMITR design system

## Tokens

Tailwind CSS 4 reads the project theme from client/src/styles.css. Use named tokens and Lucide React icons. The status illustration is decorative. The geometric mark in client/public/sumitr.svg is a provisional foundation asset.

| Token   | Hex     | Use                                                       |
| ------- | ------- | --------------------------------------------------------- |
| navy    | #0B1930 | Primary text and status header with white foreground      |
| brand   | #0D9488 | Teal accent, outlines and decorative detail               |
| action  | #0F766E | Main button with white text and links on light surfaces   |
| canvas  | #F8FAFC | Page background, with white cards                         |
| success | #16A34A | Positive indicator with dark green text on a pale surface |
| error   | #DC2626 | Error indicator with dark red text on a pale surface      |

Prefer Segoe UI followed by system sans-serif. Use 30–36 px for the status heading, 24 px for preview headings, 20 px for sections, 16 px for body and 14 px for supporting text. Smaller captions require strong contrast. Use 4 px spacing increments, 8–16 px corner radii and a restrained panel shadow.

## Layout behavior

| Width             | Dealer                                                              | Admin                                                          |
| ----------------- | ------------------------------------------------------------------- | -------------------------------------------------------------- |
| Below 768 px      | Fixed bottom navigation with safe-area clearance and padded content | Collapsible navigation with labelled toggle and expanded state |
| 768–1023 px       | Horizontal navigation in the header                                 | Collapsible menu, adaptable main content                       |
| 1024 px and above | Persistent left sidebar                                             | Desktop-first sidebar and flexible work area                   |

The public status view stacks workspace links below 640 px. The dealer brief proposes Home, Customers, Products, Quotes and More as eventual destinations. Only the current preview and system status links belong in Phase 1 navigation. Later admin tables should preserve labels, offer horizontal scrolling within their own region or a narrow-screen detail view, and keep actions reachable without clipping.

## Components and accessibility

### Phase 2 access screens

The access styles in `client/src/access.css` build on the same navy and teal theme. Start with a single-column form and concise workspace header at phone width. At 640 px, group related application fields in two columns. From 768 px, workspace links move into the header. At 1024 px, use the persistent navigation rail and show the storefront illustration on sign-in screens. Admin and dealer pages follow the same mobile-first breakpoints with distinct headings, routes and permissions.

Keep one labelled input for each OTP with numeric input mode, paste support and one-time-code autofill. Provide keyboard-accessible password reveal controls, busy states, errors, completion states and explicit confirmations for sensitive changes. Never show codes in ordinary account views. Display seat reservations, available capacity and over-limit status in text. Public layout previews remain separate from private routes.

### Shared conventions

- Buttons and links must use native semantics, visible keyboard focus and descriptive names. Aim for 44 px interactive heights. Pair icon-only controls with an accessible label. Avoid color-only and hover-only meaning.
- Inputs use a visible label and generated ID. Future fields should associate validation text with the control. Never solicit credentials on preview screens.
- Cards group related information. A badge pairs a state word with its indicator. A spinner identifies loading and respects reduced-motion preferences. Use polite live regions for status and an alert for unexpected errors. Disable duplicate refresh during a request.
- Use native details disclosures for service explanations and a labelled dialog for modal content. Escape and a visible close control dismiss the dialog. Test focus return.
- EmptyState explains what is available and provides a return path. ErrorState must give a safe recovery step. A missing response is unknown, while a confirmed readiness failure is not ready.
- Later business views should separate selling price from private costs, show estimated totals clearly and retain the user’s place when returning from a customer or product task.
