---
name: "CHRONO//BREACH V2"
description: "A cream chronograph on launch and a dark flight display in the arena."
colors:
  signal: "#bd321e"
  paper: "#f1eee5"
  ink: "#141c25"
  panel: "#101923"
  card: "#15222e"
  rule: "#46515e"
  muted: "#b4c1cc"
  cy: "#aee3ec"
  hover: "#bde7eb"
  selected: "#b0e3dd"
  equipped: "#1a3038"
  focus: "#ffae79"
  tab: "#ff775c"
  health: "#fa705e"
  level: "#78cbfc"
  energy: "#f9dc80"
  charge: "#ffe375"
typography:
  display:
    fontFamily: "Shoulders, 'Arial Narrow', sans-serif"
    fontSize: "min(12.7vw, 20vh, 214px)"
    fontWeight: 900
    lineHeight: 0.85
    letterSpacing: "-0.022em"
  headline:
    fontFamily: "Shoulders, 'Arial Narrow', sans-serif"
    fontSize: "clamp(32px, 4.8vw, 60px)"
    fontWeight: 800
    lineHeight: 1
  launch:
    fontFamily: "Shoulders, 'Arial Narrow', sans-serif"
    fontSize: "clamp(22px, 2vw, 32px)"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "0.025em"
  title:
    fontFamily: "Shoulders, 'Arial Narrow', sans-serif"
    fontSize: "18px"
    fontWeight: 750
    lineHeight: 1.15
    letterSpacing: "0.02em"
  body:
    fontFamily: "'Segoe UI', Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.4
  action:
    fontFamily: "'Segoe UI', sans-serif"
    fontSize: "14px"
    fontWeight: 750
    lineHeight: 1.25
    letterSpacing: "0.025em"
  label:
    fontFamily: "Fragment, Consolas, monospace"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  square: "0px"
  control: "2px"
  card: "3px"
  panel: "4px"
  pill: "99px"
  circle: "50%"
spacing:
  tight: "6px"
  icon: "8px"
  actions: "10px"
  grid: "12px"
  card: "16px"
  gutter: "24px"
components:
  play:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.paper}"
    typography: "{typography.launch}"
    rounded: "{rounded.square}"
    padding: "0 clamp(21px, 2.4vw, 38px)"
  loadout:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.launch}"
    rounded: "{rounded.square}"
    padding: "0 clamp(21px, 2.4vw, 38px)"
  play-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
  button-primary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.action}"
    rounded: "{rounded.control}"
    padding: "11px 18px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.paper}"
    typography: "{typography.action}"
    rounded: "{rounded.control}"
    padding: "11px 18px"
  button-primary-hover:
    backgroundColor: "{colors.hover}"
    textColor: "{colors.ink}"
  callsign:
    backgroundColor: "#07101e"
    textColor: "#fff"
    rounded: "{rounded.control}"
    padding: "12px 20px"
    width: "210px"
  category:
    textColor: "{colors.muted}"
    rounded: "{rounded.square}"
    padding: "13px 12px"
  skill:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.card}"
    padding: "{spacing.card}"
  skill-equipped:
    backgroundColor: "{colors.equipped}"
    rounded: "{rounded.card}"
    padding: "{spacing.card}"
  power:
    backgroundColor: "rgba(6,12,23,.8)"
    rounded: "{rounded.pill}"
    padding: "4px 11px"
  charge-ring:
    rounded: "{rounded.circle}"
    size: "36px"
  practice-dial:
    textColor: "{colors.ink}"
    width: "min(100%, 64vh, 760px)"
---

# Design System: CHRONO//BREACH V2

## Overview

**Creative North Star: "The Chronograph Plate"**

The launch screen looks like a printed instrument face. A red hand sweeps behind the ship. The same red marks the double slash and Play, tying the game's name to the action that starts a run.

In flight, the ship and incoming fire need the strongest contrast. The arena goes dark, the gauges move to the edges and the dial returns as a charge indicator. Condensed headings and monospaced measurements carry through to equipment, settings and results.

**Key Characteristics:**
- Fine registration marks, hatched wings and graduated rings in inline SVG.
- Large, closely set titles beside compact numerical readouts.
- A clear aiming area with instructions and controls around its edges.

## Colors

- **Signal red** picks out the pilot emblem, ship details, seconds hand, double slash and primary launch action. It also marks keyboard focus on paper.
- **Cyan and mint** distinguish progress, hover and equipped gear on dark panels. Coral underlines the active category. Peach marks keyboard focus.
- **Health, level and energy** use coral, blue and yellow bars. A brighter yellow fills the chrono ring.
- **Paper and ink** reverse roles between launch and flight. Slate rules divide dark panels, and muted blue-gray carries secondary labels.

**The Status Rule.** Pair each status color with a value, label or shape. A player can read “Equipped” without recognizing the mint border.

## Typography

Big Shoulders and Fragment Mono ship locally under the names Shoulders and Fragment. Set the wordmark in the heaviest weight and keep the red double slash tight. Use condensed capitals for screen headings and the launch buttons. Equipment names use a smaller, lighter cut.

Use Segoe UI for descriptions and instructions. Reserve Fragment Mono for keys, costs, times and scores. Keep tabular numerals on so the columns stay aligned as values change.

## Layout

- **Launch.** A centered frame (90% wide, up to 1490px) holds the pilot strip, a two-column center (49% and 51%) and a ruled footer. At portrait widths up to 720px or any width up to 580px, the wordmark fits one line above the dial. Play and Loadout sit side by side. Short landscape screens retain both columns.
- **Equipment.** The header and footer stay visible while the catalog scrolls. At widths up to 920px, equipped items move above the catalog. At 700px wide or 520px tall and below, equipment fills the viewport. Respect safe-area insets.
- **Sectors.** When width falls to 920px or height to 540px, the plotted route becomes a list. Place the details below it under 660px wide.
- **Flight.** Keep vitals at upper left, progression at top center and score at upper right. Touch flight uses landscape, with movement on the left and aim and actions on the right.

## Elevation & Depth

Use rules and changes in surface color to separate panels. A dark scrim dims the canvas behind dialogs. Text shadows help lesson prompts stay legible over moving objects. The arena uses glow for ships, shots and effects.

**The Plate Rule.** Keep the launch artwork flat. Use ticks, hatching and stroke weight to describe the ship and dial.

## Shapes

Square launch buttons echo the corners around the dial. Small radii soften panel controls, equipment cards and dialogs. Circles carry time, charge and movement. A diamond distinguishes a boss from ordinary round wave markers.

## Components

- **Actions.** Play is filled and Loadout outlined. Both invert to ink on hover. Dark panels use paper for primary actions and a thin outline for Back. Both use pale cyan on hover. Standard keyboard focus uses a visible outline (3px with a 3px offset).
- **Practice dial.** Hover or keyboard focus slows the seconds hand to 13% of normal speed, matching Time Fracture. Activating the dial opens flight training. Touch users see “Practice” in place of the key. Reduced motion holds the hand still and disables interface transitions.
- **Guided flight.** Show one instruction above the live arena, with Pause and Skip lesson at the edges. Keep the target and player visible together.
- **Loadout and upgrades.** Put the icon, name and cost or ownership first, then the effect, measurements and action. An equipped skill gets a mint border, teal fill and explicit state. Use the same underlined category controls for the leaderboard.
- **Charge and effects.** Drive the Q ring and energy bar from the same percentage. Change the readout to “READY” at full charge. Timed effects show their names and seconds remaining.
- **Results and settings.** Center the score above retry and navigation actions. Keep the optional callsign field readable during entry. Align settings labels to the left of their switches and sliders.

## Do's and Don'ts

- **Do** keep the double slash and V2 visible when the wordmark changes line count.
- **Do** show the actual equipped skill, charge and cooldown in flight.
- **Do** keep keyboard focus visible and touch controls clear of the ship.
- **Don't** put a profile form between a guest and Play.
- **Don't** make the player rely on the moving hand to find practice or read the duration.
