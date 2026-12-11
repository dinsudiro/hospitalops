# runtut — Design Guidelines v1

Approved direction: account/access and patient-directory designs, followed by monitoring, visual analytics, partner segmentation, reference directory and field settings.

## Purpose and layout

- Lead with the task or result. One left-aligned page title; no repeated card title.
- Use one primary action in each context. Put secondary actions in an accessible menu.
- Show essential quality and completeness states; put formulas and technical explanations behind a disclosure.
- Desktop emphasizes comparison tables. Mobile reorders information into meaningful lists, responsive charts and compact controls. Do not shrink a desktop canvas to fit a phone.
- Keep search visible. Group advanced filters and show removable active selections where supported.
- Use a white surface, cool pale background, charcoal text and emerald `#087C65`. Borders are subtle; shadows and rounding are restrained.
- Typography: aim for 16 px content, 14 px controls, 12–13 px metadata. Controls have a minimum 44 px touch area. Preserve natural word boundaries.

## Shared components

`runtut-design.js` supplies menus, disclosures, semantic segment badges, progress bars and paired desktop/mobile views. `runtut-design.css` styles analysis/settings pages. Existing account and patient-directory components remain available.

- Tabs navigate related sections; settings remain separate from operational results.
- Cakupan analisis is a compact disclosure with explicit included/excluded counts and amounts.
- Tables use sortable headings; horizontal scrolling retains labels where necessary. Show all calculation inputs and source status in accessible details.
- Field editing uses a side drawer on desktop and a full-width dialog on mobile.
- Badges convey semantics, never decoration. RFM segments are distinct from data-quality conditions.

## Data integrity

- Empty, zero, unavailable, unmapped and not applicable are different states.
- Revenue selects nonzero Total Asuransi, otherwise nonzero Total Billing. Never add both source amounts.
- Lab tariff matching has its own configured nominal source and does not change revenue.
- Monitoring uses discharge dates, effective calendars, exclusive service allocation and confirmed completeness. Do not sum incompatible volume units. The summary and daily chart identify the selected service.
- Missing targets and missing/incomplete data cannot be presented as target achievement. Do not invent a projection when the required completeness is absent.
- RFM segments remain separate from data quality: show provisional calculated segments with a clickable incomplete-visit count; use explicit unavailable states when all dates or monetary values are absent. Period totals use discharge dates and disclose excluded undated visits. Private payment buckets can be filtered separately without rewriting payer references.
- Segmentation uses the actual configured observation period and as-of date. No transactions and needs review are quality states, separate from the five RFM segments.
- Existing IDs, records, authorizations, audit, snapshots, imports, patient attribution and fee rules remain authoritative. UI changes must not silently reclassify or rewrite them.

## Review and verification

Review representative desktop and mobile widths with synthetic data. Verify search, filters, sorting, pagination, drilldown, settings forms, empty states and recovery actions. Keep authentication/access and calculation regressions passing. Preserve source data during read-only verification.
