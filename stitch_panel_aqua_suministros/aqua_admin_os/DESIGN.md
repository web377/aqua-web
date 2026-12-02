---
name: Aqua Admin OS
colors:
  surface: '#faf8ff'
  surface-dim: '#d2d9f4'
  surface-bright: '#faf8ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f2f3ff'
  surface-container: '#eaedff'
  surface-container-high: '#e2e7ff'
  surface-container-highest: '#dae2fd'
  on-surface: '#131b2e'
  on-surface-variant: '#434750'
  inverse-surface: '#283044'
  inverse-on-surface: '#eef0ff'
  outline: '#737781'
  outline-variant: '#c3c6d1'
  surface-tint: '#3a5e99'
  primary: '#00234d'
  on-primary: '#ffffff'
  primary-container: '#0a3871'
  on-primary-container: '#81a3e3'
  inverse-primary: '#abc7ff'
  secondary: '#006398'
  on-secondary: '#ffffff'
  secondary-container: '#5bb8fe'
  on-secondary-container: '#00476e'
  tertiary: '#500004'
  on-tertiary: '#ffffff'
  tertiary-container: '#790008'
  on-tertiary-container: '#ff7a6f'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#d7e3ff'
  primary-fixed-dim: '#abc7ff'
  on-primary-fixed: '#001b3f'
  on-primary-fixed-variant: '#1f4680'
  secondary-fixed: '#cce5ff'
  secondary-fixed-dim: '#93ccff'
  on-secondary-fixed: '#001d31'
  on-secondary-fixed-variant: '#004b73'
  tertiary-fixed: '#ffdad6'
  tertiary-fixed-dim: '#ffb4ab'
  on-tertiary-fixed: '#410002'
  on-tertiary-fixed-variant: '#93000d'
  background: '#faf8ff'
  on-background: '#131b2e'
  surface-variant: '#dae2fd'
typography:
  headline-xl:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.75rem
    fontWeight: '700'
    lineHeight: 2.25rem
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.375rem
    fontWeight: '600'
    lineHeight: 1.75rem
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.125rem
    fontWeight: '600'
    lineHeight: 1.5rem
    letterSpacing: -0.01em
  title-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.9375rem
    fontWeight: '600'
    lineHeight: 1.375rem
  body-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.875rem
    fontWeight: '400'
    lineHeight: 1.25rem
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.8125rem
    fontWeight: '400'
    lineHeight: 1.125rem
  label-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.75rem
    fontWeight: '600'
    lineHeight: 1rem
    letterSpacing: 0.04em
  label-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.6875rem
    fontWeight: '600'
    lineHeight: 0.875rem
    letterSpacing: 0.05em
  numeric-table:
    fontFamily: Plus Jakarta Sans
    fontSize: 0.875rem
    fontWeight: '500'
    lineHeight: 1.25rem
  numeric-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 1.25rem
    fontWeight: '700'
    lineHeight: 1.5rem
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1rem
  margin: 1.5rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 0.75rem
  space-lg: 1rem
  space-xl: 1.5rem
---

## Brand & Style

This design system powers the administrative and operational back-office for industrial water treatment, municipal pool maintenance, and commercial chemical distribution in hot, high-volume regional hubs (Villavicencio, Meta). The UI operates as a dependable, zero-friction utility tool built for dispatch managers, warehouse controllers, and billing clerks.

### Aesthetic Paradigm
- **Industrial Functionalism & Corporate Precision:** Focused on density, high scannability, and high-speed data entry. Eliminates whimsical ornamentation, decorative gradients, and floating novelty components.
- **Atmosphere:** Clean, reliable, and strictly utilitarian. Surfaces provide immediate visual stability under intense daily usage, high ambient light, and dense information flows.
- **Tone & Ergonomics:** Crisp, authoritative, and responsive. Visual affordances prioritize fast keyboard flows, explicit system statuses (especially third-party ERP/Ribisoft integration syncs), and unambiguous currency and stock balances.

## Colors

The palette is engineered for rapid visual hierarchy in high-density data environments. Contrast levels strictly surpass WCAG AAA standards on critical typography and interactive controls.

### Color Architecture
- **Primary (`#0A3871` - Institutional Deep Navy):** Anchors navigation sidebars, table bulk-selection headers, primary form submission actions, and active enterprise context. Conveys technical stability and authority.
- **Secondary (`#0284C7` - Technical Cyan/Blue):** Reserved for contextual navigation, interactive links, active table filters, pagination highlights, and secondary informative callouts.
- **Tertiary / Critical (`#D62828` - Alert Crimson):** Dedicated exclusively to critical friction points: Ribisoft synchronization failures, database rollbacks, stock-out emergencies, critical customer claims (PQRs), and irreversible batch deletions.
- **Neutral Core:**
  - Base Canvas: `#F8FAFC` (Slate 50) minimizes eye strain over long administrative shifts while avoiding pure stark white fatigue.
  - Card & Table Surfaces: `#FFFFFF` (Pure White).
  - Structural Hairlines: `#E2E8F0` (Slate 200) for sharp, distraction-free grid segmentation.
  - Primary Text: `#0F172A` (Slate 900) ensures maximum contrast and optical clarity.
  - Subdued Text / Metadata: `#64748B` (Slate 500).

### Status Tonal Tokens
- **Ribisoft Synced / Success:** Foreground `#047857`, Surface `#ECFDF5`, Border `#A7F3D0`.
- **Payment Pending / Warning:** Foreground `#B45309`, Surface `#FFFBEB`, Border `#FDE68A`.
- **Ribisoft Error / Danger:** Foreground `#B91C1C`, Surface `#FEF2F2`, Border `#FECACA`.
- **Draft / Processing / Info:** Foreground `#0369A1`, Surface `#F0F9FF`, Border `#BAE6FD`.
- **Direct Dispatch WhatsApp:** Foreground `#15803D`, Surface `#F0FDF4`, Border `#BBF7D0`.

## Typography

The typographic hierarchy is standardized on **Plus Jakarta Sans**, chosen for its tall x-height, open counter spaces, and exceptional legibility when rendering dense alphanumeric inventory lists and Colombian chemical safety sheets.

### Numerical & Tabular Integrity
- **Mandatory Currency & SKU Formatting:** All monetary prices (`$ 135.900 COP`), chemical percentages (`Cloro al 91%`), batch timestamps, and warehouse stock units must enforce `font-variant-numeric: tabular-nums` (CSS property) to guarantee flawless vertical decimal and column alignment across inventory tables.
- **Labels:** Uppercase styles (`label-md`, `label-sm`) are reserved for table headers, metadata badges, and form grouping dividers, paired with expanded tracking (`0.04em` to `0.05em`).
- **Headlines:** Scaled conservatively to ensure desktop density; screen titles never overwhelm the operational viewport.

## Layout & Spacing

The layout is structured around an administrative fluid-canvas architecture with strict lateral anchoring to maximize horizontal workspace for broad enterprise tables.

### Layout Mechanics
- **App Shell Framework:** Fixed 260px left primary navigation sidebar (`#0A3871`) paired with a dynamic 100% fluid body canvas. Body content retains a 1600px maximum constraint for ultrawide monitors to prevent excessive line length.
- **Grid Structure:** 12-column responsive layout utilizing standard 16px (`1rem`) gutters on desktop/tablet views and 24px (`1.5rem`) canvas margins.
- **Density Scaling:**
  - **Compact Row Spacing:** Table rows utilize a strict 40px to 44px vertical envelope to display 15-20 rows simultaneously without scrolling.
  - **Form Cadence:** Vertical field rhythm strictly adheres to `space-md` (0.75rem) to maintain tight semantic cohesion between inputs and their labels.
- **Breakpoints:**
  - `Desktop (>= 1280px)`: Full permanent sidebar, full multi-column data views, sticky summary bars.
  - `Laptop / Tablet (768px - 1279px)`: Collapsible iconized sidebar (64px), horizontal scroll table viewports with sticky freeze-panes for identifiers and actions.
  - `Mobile (< 768px)`: Bottom-sheet drawers replace dialogs; tables switch to stacked transactional cards.

## Elevation & Depth

This design system rejects heavy, blurry shadows in favor of **structural containment** and **low-contrast micro-borders** (`#E2E8F0`), creating a technical tool environment where borders define boundaries.

### Elevation Hierarchy
- **Level 0 (Flat / Canvas):** Main background surface (`#F8FAFC`). No borders, no shadows.
- **Level 1 (Panels & Table Cards):** White backgrounds (`#FFFFFF`) with a 1px solid border (`#E2E8F0`). Flat elevation; no drop shadow. Separates distinct operational zones.
- **Level 2 (Dropdowns, Popovers & Context Menus):** White background, 1px border (`#CBD5E1`), and a tight directional ambient shadow: `box-shadow: 0 4px 6px -1px rgba(15, 23, 42, 0.08), 0 2px 4px -2px rgba(15, 23, 42, 0.05)`.
- **Level 3 (Modals & Sync Notification Banners):** Floating centralized surfaces flanked by a 1px border and high-definition backdrop containment: `box-shadow: 0 20px 25px -5px rgba(15, 23, 42, 0.12), 0 8px 10px -6px rgba(15, 23, 42, 0.08)`. Modals trigger a 40% opacity dimming backdrop (`rgba(15, 23, 42, 0.40)` with `backdrop-filter: blur(2px)`).

## Shapes

The design system enforces a **Soft (`1`)** shape profile (0.25rem / 4px base radius) to maximize usable screen real estate, align strictly with tabular cell boundaries, and preserve an intentional industrial aesthetic.

### Corner Radius System
- **Buttons, Form Inputs, Table Cells, and Badges:** `0.25rem` (4px). Provides a clean, disciplined geometry that does not waste corner space.
- **Cards, Data Tables, and Panel Containers:** `0.375rem` (6px) or `0.5rem` (8px max). Establishes subtle framing without turning UI blocks into toys.
- **Modals and Alert Drawers:** `0.5rem` (8px).
- **Pills / Specialized Badges:** Full roundness is strictly disallowed; status tags and indicators use standard 4px rounded rectangles with internal padding to maintain tabular structure.

## Components

### 1. Data Tables
- **Headers:** 36px height, background `#F8FAFC`, bottom border 1px solid `#CBD5E1`. Typography: `label-md`, text `#64748B`, text-transform uppercase.
- **Cells:** Padding 8px 12px, border-bottom 1px solid `#F1F5F9`. Hover state on row: `#F8FAFC`.
- **Numerical Formatting:** All numeric columns (Precios, Stock, Galones, Kilos) right-aligned with `tabular-nums`.

### 2. Status Chips
Status chips must combine text and an associated visual color token simultaneously to avoid ambiguity:
- **Pendiente de Pago:** Text `Pendiente`, background `#FFFBEB`, text color `#B45309`, border 1px solid `#FDE68A`, leading 6px dot `#D97706`.
- **Pagado:** Text `Pagado`, background `#ECFDF5`, text color `#047857`, border 1px solid `#A7F3D0`, leading 6px checkmark icon.
- **Enviado a Ribisoft:** Text `Ribisoft OK`, background `#F0FDF4`, text color `#166534`, border 1px solid `#BBF7D0`, leading sync icon.
- **Error Ribisoft:** Text `Error Sync Ribisoft`, background `#FEF2F2`, text color `#B91C1C`, border 1px solid `#FECACA`, leading exclamation icon.
- **PQR Urgente:** Text `PQR Crítico`, background `#D62828`, text color `#FFFFFF`, border none.

### 3. Action Buttons & WhatsApp Trigger
- **Primary Action:** Solid `#0A3871` with white text. Hover: `#082C59`. Active: `#062143`. Border radius: 4px.
- **Secondary Action:** White background with 1px border `#CBD5E1`, text `#0F172A`. Hover: `#F8FAFC`.
- **Destructive Action:** Solid `#D62828` with white text. Used for canceling orders, deleting batches, or marking bad debt.
- **Direct WhatsApp Dispatch Button:** Surface `#15803D`, hover `#166534`, text `#FFFFFF`. Includes the WhatsApp glyph aligned left with direct CTA text: "Contactar Cliente", triggering pre-configured transactional templates with order summaries.

### 4. Form Fields & Search Inputs
- **Base Input:** 36px height, background `#FFFFFF`, border 1px solid `#CBD5E1`, padding 0 10px, text `#0F172A`.
- **Focus State:** 1px solid `#0284C7`, outline 2px solid rgba(2, 132, 199, 0.2). No floating labels; persistent top labels (`label-md`).
- **Table Search Bar:** Embedded search with clear button, prepended search icon in `#64748B`, placeholder text: "Buscar por NIT, Cliente, N° Pedido o SKU...".

### 5. Ribisoft Synchronization Banners & Modals
- **Sync Notice Bar:** Sticky notification strip positioned beneath the main navigation bar whenever offline queue entries exist or when the ERP bridge is reconciling.
- **Confirmation Modals:** Explicit dialogs for ERP dispatch. Requires confirmation of fiscal details (e.g., "Confirmar Facturación Electrónica en Ribisoft"). Destructive modals require deliberate typing of the order number or an explicit toggle before enabling the `#D62828` confirm button.