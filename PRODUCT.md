# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Primary: office workers and students on a computer who take a short screen break to ease tired eyes. They arrive mid-work, want something quick and low-effort, and leave after a few minutes.

## Product Purpose
BlinkCamp is a free, open-source browser page where a dot moves across the screen in set patterns and the user follows it with their eyes. Success is a short, pleasant break the user actually completes and comes back to.

## Positioning
Free, no sign-up, no install: one static page that starts moving the moment it opens. An optional reaction mode turns passive watching into an active task, which research suggests is what makes eye-movement training effective.

## Operating Context
Used on a desktop or laptop browser, during work breaks, for a few minutes at a time. Controlled by mouse or keyboard.

## Capabilities and Constraints
- Plain HTML, CSS and JavaScript in `public/`, with no build step and no Node.js. Keep it that way.
- Existing controls: switch routine, speed slider, size slider.
- Google Analytics tag stays.
- Reaction-mode scores and finished sessions are saved in the browser's IndexedDB so users can track progress over time. Local to one browser and device; no accounts, no server.
- Undecided: mobile support (listed as a TODO in the README).

## Brand Commitments
Name: BlinkCamp. Dot favicon (`public/Assets/dot.svg`). Discord and GitHub links stay.

## Evidence on Hand
No testimonials, user counts or clinical results. Never claim that BlinkCamp restores vision, reverses myopia or replaces glasses: controlled trials show eye exercises do not do this. Allowed framing: a screen break and practice for eye-movement control.

## Product Principles
1. Starts instantly; no setup in the way of the break.
2. Honest claims only: relief and practice, never cure.
3. Passive by default, active when the user opts in.
4. Stays tiny: one page, one script, no tooling.
