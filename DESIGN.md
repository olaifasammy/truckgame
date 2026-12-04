# DESIGN.md — game UI rules (the agent must follow these exactly)

This is a browser GAME (truck management sim), not a website. Look and feel: mature business sim — dark slate panels, one amber accent, dense data, flat surfaces, restrained color. Think trading terminal / logistics control room, not marketing page.

## Frame
- Full-screen app shell: `<div class="app">` = top bar (money, date, speed controls) + main (map/fleet view + side panels) + optional bottom log. No page scroll: `html,body{height:100dvh;overflow:hidden}`. Only panels scroll inside.
- No navbar links, no footer, no hero, no page title heading, no centered card-on-white layouts, no underlined links.
- Mobile first: phone width (360px) must work: the side panel becomes a bottom sheet / tab, tap targets >= 40px.

## Use the kit, don't invent
- All styling comes from `design/game-ui.css` (tokens as CSS variables + components). Reuse its classes: `.app .topbar .main .panel .panel-h .panel-b .kpi .kpis .tbl .chip .bar .tabs .btn .toast .modal .list .row`.
- Colors ONLY via `var(--...)`. No raw hex/rgb outside the :root block. Spacing ONLY from the scale 4/8/12/16/24/32 (via `var(--s1..s6)`). Radius 4px (`--r`). No shadows except `--shadow-pop` on modals/toasts.
- Type: system UI font, 13px body, 11-12px labels (uppercase, letter-spacing), numbers use `.num` (tabular, monospace). Never below 11px.
- Meaning by color: green = profit/good, red = loss/danger, amber = accent/warning/selected, blue = info. Don't use color for decoration.

## Feel
- Dense and information-first: label + value pairs, small tables, bars, chips. Prefer 12-16px padding in panels, not 32px.
- Everything live: numbers tick/flash (`.up` green, `.down` red for 600ms), progress bars for trips/jobs, toasts for events. No static brochure tables.
- Every interactive element needs :hover, :active, :focus-visible and :disabled states (the kit has them).
- Every list/table needs an empty state; every action gives feedback (toast or flash).
- Icons: inline SVG or CSS shapes, not emoji.

## Process
1. Before UI work: read this file and design/reference.html.
2. After UI work: call the `design_check` tool and fix every finding before saying you are done.
