# Project memory

## Product intent & audience

- RESQ — Flood Response System: an interactive React (Vite) emergency-operations dashboard for evidence-aware urban flood response decision support.
- Audience: emergency-response operators/decision makers; also serves as a demoable concept prototype (TRL 2) for stakeholders.
- Core principles baked into the product: evidence-aware routing, never route through BLOCKED segments, urgency and reliability always shown as two separate scores (never combined), every action (approve/modify/reject) requires explicit human decision with note + timestamp.
- All data is synthetic/simulated and clearly labelled as such (DEMO MODE badge, "simulated" labels on distances/times, simulated road graph).

## Brand personality & voice

- Operations-centre tone: precise, calm, procedural — copy reads like an emergency dispatch tool, not a consumer app.
- Transparency is a voice trait: every recommendation explains "why this route", every queue item states its reason, everything synthetic is labelled simulated.

## Visual design & UX direction

- Dark navy operations-centre aesthetic; left sidebar navigation; header with RESQ branding, persistent DEMO MODE badge, slide-out notifications panel with mark-all-read.
- Six-section layout: Overview, Incident Management, Road Intelligence, Route Recommendations, Verification Queue, Scenario Testing.
- Leaflet map (OpenStreetMap) with colour-coded road segments: green = OPEN, red = BLOCKED, dashed amber = UNKNOWN, plus incident markers; side ledger lists segments with source, last update, expiry.
- Urgency/reliability rendered as visual bars; sortable tables; detail drawers for incidents; forms with validation.
- Status colour language: red alerts for route withdrawal, step-tracker panel for demo walkthrough.
- Stack conventions: Tailwind CSS, lucide-react icons, `@/` path alias; no extra UI/icon packages.

## Decisions, constraints & rationale

- Deliberate separation between deterministic domain logic (scoring, duplicate detection, routing) and UI so a real backend can replace the simulated data layer later.
- Route safety rules: BLOCKED segments are hard-excluded; UNKNOWN segments get penalties + warnings; NO ROUTE shown when no valid path exists.
- Conflicting road claims from different sources are surfaced together with a task raised; road stays excluded while a valid BLOCKED claim stands.
- Change-responsive routing: if a road on an active route becomes BLOCKED, route is instantly marked WITHDRAWN with alert + one-click recalculation.
- Scenario Testing includes 7 runnable scenarios (duplicate surge, new closures, stale info, missing data, limited teams, conflicting reports) and B1/B2/RESQ comparison (arrival-ordered baseline vs urgency-ranked evidence-aware).
- Signature RUN RESQ DEMONSTRATION: 8-step scripted story (report → duplicate → merge confirm → route → blockage → withdrawal → alternative → decision) with live step tracker and RESET DEMO.
- State persists locally across reloads.

## Open questions & assumptions

- Backend/real data-feed integration is not yet designed — only a clean separation exists; confirm which services/APIs would replace the simulated layer.
- Authentication, roles, and multi-operator workflows (e.g., who can approve) are not yet addressed.
- Whether the demo walkthrough and scenario suite should survive into production or remain prototype-only tooling.