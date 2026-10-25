# Sugestão automática do ui-ux-pro-max (registro bruto)

Consulta: `search.py "personal life planner calm finance budget habits goals reading gaming journal almanac" --design-system -p "Tomorrow Path"`, 2026-10-24. Registro para comparação; avaliação em `docs/brand/03-identidade-visual.md`.

## Design System: Tomorrow Path

### Pattern
- **Name:** Product Demo + Features
- **Conversion Focus:** Use an interactive demo only when it explains value better than static media. Provide captions, transcript, visible play/pause controls, and a non-video fallback; do not autoplay under reduced motion. Pause media when offscreen or hidden and keep the final product state available as static content.
- **CTA Placement:** Video center + CTA right/bottom
- **Color Strategy:** Video surround: Brand color overlay. Features: Icon color #0080FF. Text: Dark #222
- **Sections:** Hero > Product video/mockup (center) > Feature breakdown per section > Comparison (optional) > CTA

### Style
- **Name:** Glassmorphism
- **Mode Support:** Light supported | Dark supported
- **Keywords:** Frosted glass, transparent, blurred background, layered, vibrant background, light source, depth, multi-layer
- **Best For:** Modern SaaS, financial dashboards, high-end corporate, lifestyle apps, modal overlays, navigation
- **Performance:** cost:low|drivers:none | **Accessibility:** risk:conditional|requires:contrast-text-4.5,keyboard,visible-focus,reduced-motion

### Colors
| Role | Hex | CSS Variable |
|------|-----|--------------|
| Primary | `#1E40AF` | `--color-primary` |
| On Primary | `#FFFFFF` | `--color-on-primary` |
| Secondary | `#3B82F6` | `--color-secondary` |
| On Secondary | `#000000` | `--color-on-secondary` |
| Accent/CTA | `#059669` | `--color-accent` |
| On Accent/CTA | `#000000` | `--color-on-accent` |
| Background | `#0F172A` | `--color-background` |
| Foreground | `#FFFFFF` | `--color-foreground` |
| Card | `#192134` | `--color-card` |
| Card Foreground | `#FFFFFF` | `--color-card-foreground` |
| Muted | `#101A34` | `--color-muted` |
| Muted Foreground | `#94A3B8` | `--color-muted-foreground` |
| Border | `rgba(255,255,255,0.08)` | `--color-border` |
| Destructive | `#DC2626` | `--color-destructive` |
| On Destructive | `#FFFFFF` | `--color-on-destructive` |
| Ring | `#FFFFFF` | `--color-ring` |

*Notes: Trust blue + profit green on dark*

### Typography
- **Heading:** Caveat
- **Body:** Quicksand
- **Mood:** handwritten, personal, friendly, casual, warm, charming
- **Best For:** Personal blogs, invitations, creative portfolios, lifestyle brands
- **Google Fonts:** https://fonts.googleapis.com/css2?family=Caveat:wght@400;500;600;700&family=Quicksand:wght@300;400;500;600;700&display=swap
- **CSS Import:**
```css
@import url('https://fonts.googleapis.com/css2?family=Caveat:wght@400;500;600;700&family=Quicksand:wght@300;400;500;600;700&display=swap');
```

### Key Effects
Backdrop blur (10-20px), subtle border (1px solid rgba white 0.2), light reflection, Z-depth

### Avoid (Anti-patterns)
- Pure white backgrounds

### Pre-Delivery Checklist
- [ ] No emojis as icons (use SVG: Heroicons/Lucide)
- [ ] cursor-pointer on all clickable elements
- [ ] Hover states with smooth transitions (150-300ms)
- [ ] Light mode: text contrast 4.5:1 minimum
- [ ] Focus states visible for keyboard nav
- [ ] prefers-reduced-motion respected
- [ ] Responsive: 375px, 768px, 1024px, 1440px


## Buscas por domínio

### style: editorial calm warm almanac
## UI Pro Max Search Results
**Domain:** style | **Query:** editorial calm warm almanac
**Source:** styles.csv | **Found:** 3 results

### Result 1
- **Style ID:** fluent-2
- **Style Category:** Fluent 2
- **Aliases:** Fluent UI|Microsoft Fluent 2
- **Status:** active
- **Parent Style ID:** 
- **Preferred Mode:** auto
- **Type:** Platform/System
- **Keywords:** fluent 2, microsoft, enterprise, calm, rounded, tokenized, cross-platform, copilot
- **Primary Colors:** Fluent neutral palette with brand and status tokens
- **Effects & Animation:** Subtle depth, calm transitions, platform-adaptive motion
- **Best For:** Microsoft 365, Windows, Copilot, and enterprise line-of-business tools
- **Light Mode ✓:** supported
- **Dark Mode ✓:** supported
- **Performance:** cost:moderate|drivers:animation,blur
- **Accessibility:** risk:conditional|requires:contrast-text-4.5,keyboard,visible-focus,reduced-motion
- **Framework Compatibility:** custom
- **Complexity:** Medium
- **AI Prompt Keywords:** Design a Fluent 2 product surface using calm hierarchy, standardized corners, semantic tokens, subtle depth, and platform-aware components. Preserve Microsoft interaction patterns and accessible focus states.
- **CSS/Technical Keywords:** design tokens, semantic color, component states, focus-visible, reduced motion
- **Implementation Checklist:** Use official tokens and components; preserve platform conventions; test keyboard, contrast, zoom, motion preferences, and responsive behavior
- **Design System Variables:** --color-primary, --color-surface, --color-on-surface, --radius-control, --motion-duration, --focus-ring

### Result 2
- **Style ID:** editorial-grid-magazine
- **Style Category:** Editorial Grid / Magazine
- **Aliases:** Editorial Grid
- **Status:** active
- **Parent Style ID:** 
- **Preferred Mode:** auto
- **Type:** General
- **Keywords:** Magazine layout, asymmetric grid, editorial typography, pull quotes, drop caps, column layout, print-inspired
- **Primary Colors:** High contrast: Black #000000, White #FFFFFF, accent brand color
- **Effects & Animation:** Smooth scroll, reveal on scroll, parallax images, text animations, page-flip transitions
- **Best For:** News sites, blogs, magazines, editorial content, long-form articles, journalism, publishing
- **Light Mode ✓:** supported
- **Dark Mode ✓:** supported
- **Performance:** cost:low|drivers:none
- **Accessibility:** risk:low|requires:contrast-text-4.5,keyboard,visible-focus,reduced-motion
- **Framework Compatibility:** css-grid|tailwind
- **Complexity:** Low
- **AI Prompt Keywords:** Design an editorial magazine layout. Use: asymmetric grid, pull quotes, drop caps, multi-column text, large imagery, bylines, section dividers, print-inspired typography, article hierarchy, white space balance.
- **CSS/Technical Keywords:** display: grid with named areas, column-count for text, ::first-letter for drop caps, blockquote styling, figure/figcaption, gap variations, font: serif for body, variable widths
- **Implementation Checklist:** ☐ Grid asymmetric, ☐ Typography editorial, ☐ Pull quotes styled, ☐ Drop caps present, ☐ Images large/impactful, ☐ Mobile reflows well
- **Design System Variables:** --grid-cols: asymmetric, --body-font: Georgia/Merriweather, --heading-font: bold sans, --drop-cap-size: 4em, --pull-quote-size: 1.5em, --column-gap: 2rem

### Result 3
- **Style ID:** e-ink-paper
- **Style Category:** E-Ink / Paper
- **Aliases:** E-Ink Paper|E-Ink/Paper
- **Status:** active
- **Parent Style ID:** 
- **Preferred Mode:** auto
- **Type:** General
- **Keywords:** Paper-like, matte, high contrast, texture, reading, calm, slow tech, monochrome
- **Primary Colors:** Off-White #FDFBF7, Paper White #F5F5F5, Ink Black #1A1A1A
- **Effects & Animation:** No motion blur, distinct page turns, grain/noise texture, sharp transitions (no fade)
- **Best For:** Reading apps, digital newspapers, minimal journals, distraction-free writing, slow-living brands
- **Light Mode ✓:** supported
- **Dark Mode ✓:** not-recommended
- **Performance:** cost:low|drivers:none
- **Accessibility:** risk:low|requires:contrast-text-4.5,keyboard,visible-focus,reduced-motion
- **Framework Compatibility:** tailwind|css
- **Complexity:** Low
- **AI Prompt Keywords:** Design an e-ink/paper style interface. Use: high contrast black on off-white, paper texture, no animations (instant transitions), reading-focused, minimal UI chrome, distraction-free, calm aesthetic, monochrome.
- **CSS/Technical Keywords:** background: #FDFBF7 (paper white), color: #1A1A1A, transition: none, font-family: serif for reading, no gradients, border: 1px solid #E0E0E0, texture overlay (noise)
- **Implementation Checklist:** ☐ Paper background color, ☐ High contrast text, ☐ No animations, ☐ Reading optimized, ☐ Distraction-free, ☐ Print-friendly
- **Design System Variables:** --paper-bg: #FDFBF7, --ink-color: #1A1A1A, --pencil-grey: #4A4A4A, --border-color: #E0E0E0, --font-reading: Georgia, --transition: none


### style: personal finance dashboard calm
## UI Pro Max Search Results
**Domain:** style | **Query:** personal finance dashboard calm
**Source:** styles.csv | **Found:** 3 results

### Result 1
- **Style ID:** data-dense-dashboard
- **Style Category:** Data-Dense Dashboard
- **Aliases:** Data-Dense
- **Status:** active
- **Parent Style ID:** 
- **Preferred Mode:** auto
- **Type:** BI/Analytics
- **Keywords:** Multiple charts/widgets, data tables, KPI cards, minimal padding, grid layout, space-efficient, maximum data visibility
- **Primary Colors:** Neutral primary (light grey/white #F5F5F5), data colors (blue/green/red), dark text #333333
- **Effects & Animation:** Hover tooltips, chart zoom on click, row highlighting on hover, smooth filter animations, data loading spinners
- **Best For:** Business intelligence dashboards, financial analytics, enterprise reporting, operational dashboards, data warehousing
- **Light Mode ✓:** supported
- **Dark Mode ✓:** supported
- **Performance:** cost:low|drivers:none
- **Accessibility:** risk:low|requires:contrast-text-4.5,keyboard,visible-focus,reduced-motion
- **Framework Compatibility:** recharts|chartjs|d3
- **Complexity:** Medium
- **AI Prompt Keywords:** Design a data-dense dashboard. Use: multiple chart widgets, KPI cards row, data tables with sorting, minimal padding (8-12px), efficient grid layout, filter sidebar, dense but readable typography, maximum information density.
- **CSS/Technical Keywords:** display: grid, grid-template-columns: repeat(12, 1fr), gap: 8px, padding: 12px, font-size: 12-14px, overflow: auto for tables, compact card design, sticky headers
- **Implementation Checklist:** ☐ Grid layout 12 columns, ☐ KPI cards responsive, ☐ Tables sortable, ☐ Filters functional, ☐ Loading states for data, ☐ Export functionality
- **Design System Variables:** --grid-gap: 8px, --card-padding: 12px, --font-size-small: 12px, --table-row-height: 36px, --sidebar-width: 240px, --header-height: 56px

### Result 2
- **Style ID:** fluent-2
- **Style Category:** Fluent 2
- **Aliases:** Fluent UI|Microsoft Fluent 2
- **Status:** active
- **Parent Style ID:** 
- **Preferred Mode:** auto
- **Type:** Platform/System
- **Keywords:** fluent 2, microsoft, enterprise, calm, rounded, tokenized, cross-platform, copilot
- **Primary Colors:** Fluent neutral palette with brand and status tokens
- **Effects & Animation:** Subtle depth, calm transitions, platform-adaptive motion
- **Best For:** Microsoft 365, Windows, Copilot, and enterprise line-of-business tools
- **Light Mode ✓:** supported
- **Dark Mode ✓:** supported
- **Performance:** cost:moderate|drivers:animation,blur
- **Accessibility:** risk:conditional|requires:contrast-text-4.5,keyboard,visible-focus,reduced-motion
- **Framework Compatibility:** custom
- **Complexity:** Medium
- **AI Prompt Keywords:** Design a Fluent 2 product surface using calm hierarchy, standardized corners, semantic tokens, subtle depth, and platform-aware components. Preserve Microsoft interaction patterns and accessible focus states.
- **CSS/Technical Keywords:** design tokens, semantic color, component states, focus-visible, reduced motion
- **Implementation Checklist:** Use official tokens and components; preserve platform conventions; test keyboard, contrast, zoom, motion preferences, and responsive behavior
- **Design System Variables:** --color-primary, --color-surface, --color-on-surface, --radius-control, --motion-duration, --focus-ring

### Result 3
- **Style ID:** e-ink-paper
- **Style Category:** E-Ink / Paper
- **Aliases:** E-Ink Paper|E-Ink/Paper
- **Status:** active
- **Parent Style ID:** 
- **Preferred Mode:** auto
- **Type:** General
- **Keywords:** Paper-like, matte, high contrast, texture, reading, calm, slow tech, monochrome
- **Primary Colors:** Off-White #FDFBF7, Paper White #F5F5F5, Ink Black #1A1A1A
- **Effects & Animation:** No motion blur, distinct page turns, grain/noise texture, sharp transitions (no fade)
- **Best For:** Reading apps, digital newspapers, minimal journals, distraction-free writing, slow-living brands
- **Light Mode ✓:** supported
- **Dark Mode ✓:** not-recommended
- **Performance:** cost:low|drivers:none
- **Accessibility:** risk:low|requires:contrast-text-4.5,keyboard,visible-focus,reduced-motion
- **Framework Compatibility:** tailwind|css
- **Complexity:** Low
- **AI Prompt Keywords:** Design an e-ink/paper style interface. Use: high contrast black on off-white, paper texture, no animations (instant transitions), reading-focused, minimal UI chrome, distraction-free, calm aesthetic, monochrome.
- **CSS/Technical Keywords:** background: #FDFBF7 (paper white), color: #1A1A1A, transition: none, font-family: serif for reading, no gradients, border: 1px solid #E0E0E0, texture overlay (noise)
- **Implementation Checklist:** ☐ Paper background color, ☐ High contrast text, ☐ No animations, ☐ Reading optimized, ☐ Distraction-free, ☐ Print-friendly
- **Design System Variables:** --paper-bg: #FDFBF7, --ink-color: #1A1A1A, --pencil-grey: #4A4A4A, --border-color: #E0E0E0, --font-reading: Georgia, --transition: none


### typography: editorial serif humanist warm
## UI Pro Max Search Results
**Domain:** typography | **Query:** editorial serif humanist warm
**Source:** typography.csv | **Found:** 3 results

### Result 1
- **Font Pairing Name:** SaaS Mobile Boutique (Calistoga + Inter)
- **Category:** Display Serif + Sans + Mono
- **Heading Font:** Calistoga
- **Body Font:** Inter
- **Mood/Style Keywords:** saas, boutique, electric, warm, editorial, bold, premium, fintech, business, dual font, human warmth
- **Best For:** B2B SaaS mobile, fintech apps, analytics dashboards, marketing tools, operations platforms
- **Google Fonts URL:** https://fonts.googleapis.com/css2?family=Calistoga:ital@0;1&family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap
- **CSS Import:** @import url('https://fonts.googleapis.com/css2?family=Calistoga:ital@0;1&family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');
- **Tailwind Config:** fontFamily: { display: ['Calistoga', 'serif'], body: ['Inter', 'sans-serif'], mono: ['JetBrains Mono', 'monospace'] }
- **Notes:** Tri-stack: Calistoga (adds human warmth) for heroes 36–42pt leading-1.1; Inter 400–600 for body/UI 16–18pt; JetBrains Mono 12pt uppercase tracking-[1.5] for data labels and section badges. Scale: Hero 36–42pt, Section H2 28–32pt, Body 16–18pt, Label 12pt. Avoid italic Calistoga except editorial call...

### Result 2
- **Font Pairing Name:** Minimalist Monochrome Editorial
- **Category:** Serif + Serif + Mono (Triple Stack)
- **Heading Font:** Playfair Display
- **Body Font:** Source Serif 4
- **Mood/Style Keywords:** monochrome, editorial, austere, typographic, pocket manifesto, luxury, high contrast, brutalist mobile
- **Best For:** Luxury fashion mobile apps, editorial publications, digital exhibitions, portfolio apps, high-contrast e-reader aesthetics
- **Google Fonts URL:** https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=Playfair+Display:ital,wght@0,400;0,700;0,900;1,400&family=Source+Serif+4:ital,wght@0,300;0,400;0,600;1,300
- **CSS Import:** @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=Playfair+Display:ital,wght@0,400;0,700;0,900;1,400&family=Source+Serif+4:ital,wght@0,300;0,400;0,600;1,300&display=swap');
- **Tailwind Config:** fontFamily: { display: ['Playfair Display', 'serif'], body: ['Source Serif 4', 'serif'], mono: ['JetBrains Mono', 'monospace'] }
- **Notes:** Triple stack: Playfair Display 900 tracking-tighter leading-[0.9] for heroes (text-5xl–text-6xl breaks words graphically). Source Serif 4 300–600 for body legibility. JetBrains Mono 400–500 uppercase tracking-widest for tags/dates/labels. NO UI sans-serif — 100% serif/mono.

### Result 3
- **Font Pairing Name:** Editorial Classic
- **Category:** Serif + Serif
- **Heading Font:** Cormorant Garamond
- **Body Font:** Libre Baskerville
- **Mood/Style Keywords:** editorial, classic, literary, traditional, refined, bookish
- **Best For:** Publishing, blogs, news sites, literary magazines, book covers
- **Google Fonts URL:** https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=Libre+Baskerville:wght@400;700&display=swap
- **CSS Import:** @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=Libre+Baskerville:wght@400;700&display=swap');
- **Tailwind Config:** fontFamily: { heading: ['Cormorant Garamond', 'serif'], body: ['Libre Baskerville', 'serif'] }
- **Notes:** All-serif pairing for traditional editorial feel.


### chart: cash flow budget sankey calendar heatmap
## UI Pro Max Search Results
**Domain:** chart | **Query:** cash flow budget sankey calendar heatmap
**Source:** charts.csv | **Found:** 4 results

### Result 1
- **Data Type:** Flow / Process Data
- **Keywords:** flow, process, sankey, distribution, source, target, transfer, accessible chart, keyboard accessible chart
- **Best Chart Type:** Sankey Diagram
- **Secondary Options:** Alluvial, Chord Diagram
- **When to Use:** Showing how quantities flow between nodes; multi-source multi-target distribution
- **When NOT to Use:** Flow directions form loops (use network graph); fewer than 3 source-target pairs; mobile-primary context
- **Data Volume Threshold:** <50 flows: SVG; ≥50: Canvas; >200 flows: aggregate minor flows into 'Other' node
- **Color Guidance:** Gradient from source to target color. Flow opacity: 0.4–0.6. Node labels always visible
- **Accessibility Grade:** deprecated: use Accessibility Risk
- **Accessibility Risk:** risk:conditional
- **Accessibility Notes:** Label source, target, and value; use line style or node symbols in addition to gradient color. Do not rely on color alone.
- **A11y Fallback:** Source-to-target flow table plus flow summary. Keyboard: focus reveals hover values; Enter/Space drills into a node; Back returns.
- **Library Recommendation:** D3.js (d3-sankey), Plotly
- **Interactive Level:** Hover + Drilldown

### Result 2
- **Data Type:** Heatmap / Intensity
- **Keywords:** heatmap, heat-map, intensity, density, matrix, calendar, accessible chart, keyboard accessible chart
- **Best Chart Type:** Heat Map or Choropleth
- **Secondary Options:** Grid Heat Map, Bubble Heat
- **When to Use:** Showing intensity/density across a 2D grid; time-based patterns (e.g., activity by hour × day)
- **When NOT to Use:** Fewer than 20 cells (use bar); user needs to read exact values; colorblind users without pattern fallback
- **Data Volume Threshold:** Up to 10,000 cells efficiently; beyond that aggregate; calendar heatmap: 365 cells max per SVG
- **Color Guidance:** Gradient: Cool (blue) to Hot (red). Divergent scale for ±data. Always include numeric color legend
- **Accessibility Grade:** deprecated: use Accessibility Risk
- **Accessibility Risk:** risk:conditional
- **Accessibility Notes:** Print values or symbols in cells and use texture/labels in addition to the color scale. Do not rely on color alone.
- **A11y Fallback:** Grid data table plus intensity summary. Keyboard: focus reveals cell values; +/- buttons zoom; Reset restores the grid.
- **Library Recommendation:** D3.js, Plotly, ApexCharts
- **Interactive Level:** Hover + Zoom

### Result 3
- **Data Type:** Funnel / Flow
- **Keywords:** funnel, flow, conversion, drop-off, pipeline, stages, accessible chart, keyboard accessible chart
- **Best Chart Type:** Funnel Chart or Sankey
- **Secondary Options:** Waterfall (for flows)
- **When to Use:** Sequential multi-stage process; showing conversion or drop-off rates between defined stages
- **When NOT to Use:** Stages aren't sequential; values don't decrease monotonically (use bar); fewer than 3 stages
- **Data Volume Threshold:** 3–8 stages optimal; beyond 8 stages group minor steps into 'Other'
- **Color Guidance:** Stages: single color gradient (start → end). Show conversion % between each stage. Highlight biggest drop
- **Accessibility Grade:** deprecated: use Accessibility Risk
- **Accessibility Risk:** risk:conditional
- **Accessibility Notes:** Keep stage names and values visible and distinguish stages with text and boundaries, not only a gradient. Do not rely on color alone.
- **A11y Fallback:** Linear stage table/list plus conversion summary. Keyboard: focus reveals stage values; Enter/Space drills in; Back returns.
- **Library Recommendation:** D3.js, Recharts, Custom SVG
- **Interactive Level:** Hover + Drill

### Result 4
- **Data Type:** Hierarchical / Nested Data
- **Keywords:** hierarchy, nested, treemap, parent, children, breakdown, drill, accessible chart, keyboard accessible chart
- **Best Chart Type:** Treemap
- **Secondary Options:** Sunburst, Nested Donut, Icicle
- **When to Use:** Showing size relationships within a hierarchy; overview of proportional structure (e.g., budget breakdown)
- **When NOT to Use:** Hierarchy depth > 3 levels (too complex to read); user needs to compare sibling values precisely
- **Data Volume Threshold:** <200 nodes: SVG; 200–1000: Canvas; >1000: paginate or pre-filter before rendering
- **Color Guidance:** Parent nodes: distinct hues. Children: lighter shades of same hue. White separator borders: 2–3px
- **Accessibility Grade:** deprecated: use Accessibility Risk
- **Accessibility Risk:** risk:high
- **Accessibility Notes:** Label hierarchy nodes and use borders/patterns as well as hue; make the tree table the primary accessible view. Do not rely on color alone.
- **A11y Fallback:** Collapsible tree table plus hierarchy summary; treemap remains supplementary. Keyboard: focus reveals hover values; Enter/Space drills or expands; Back collapses/returns.
- **Library Recommendation:** D3.js, Recharts, ApexCharts
- **Interactive Level:** Hover + Drilldown

