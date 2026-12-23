---
name: "AegisOS — Tactical Obsidian"
description: "A dark-mode command OS design system for classified document sharing, clearance-tiered folders, and inline redaction."
---

# AegisOS Design System

## Overview

AegisOS is a classified document sharing operating system built for government defense operations and enterprise compliance teams. The interface pairs a translucent dark obsidian desktop canvas with a subtle touch of green (`#0F1412`), dark surface-matched action controls (`#1F2924`) with muted sage-green accents (`#6BA888`), and crimson clearance alerts (`#D52022`).

## Colors

The system uses a dark-first **Tactical Obsidian** palette with a restrained hint of green. Translucent charcoal-pine surfaces (`surface`, `surface-container-low`, `surface-container`) establish clear window and pane hierarchy without pure `#000000` halation. Muted sage green (`primary`) marks active navigation and focus states, while primary buttons use the dark surface fill (`primary-container: #1F2924`) with crisp borders. Crimson (`tertiary`, `tertiary-container`) and amber (`warning`) are reserved for locked states and destructive purge actions.

- **Surfaces:** Tonal obsidian tiers with a subtle green tint (`#0B0F0D` lowest recessed, `#0F1412` desktop ground, `#141A17` window/sidebar, `#18201C` elevated card, `#1F2924` active panel & primary buttons).
- **Primary:** `#6BA888` for subtle accent text/icons/borders on dark, `#1F2924` for primary button fills (`on-primary-container: #E3EAE6`).
- **Clearance & Status:** `tertiary-container` (`#D52022`) for locked states and purge actions, `warning` (`#F59E0B`) for warnings, `success` (`#10B981`) for verified session states.

```yaml
colors:
  primary: "#6BA888"
  on-primary: "#0B120E"
  primary-container: "#166534"
  on-primary-container: "#ECFDF5"
  secondary: "#88B39B"
  on-secondary: "#0B120E"
  secondary-container: "#18201C"
  on-secondary-container: "#BFCAC4"
  tertiary: "#FFB4AB"
  on-tertiary: "#690005"
  tertiary-container: "#D52022"
  on-tertiary-container: "#FFECEA"
  error: "#FFB4AB"
  on-error: "#690005"
  error-container: "#93000A"
  on-error-container: "#FFDAD6"
  warning: "#F59E0B"
  on-warning: "#191C20"
  warning-container: "#451A03"
  on-warning-container: "#FDE68A"
  success: "#10B981"
  on-success: "#052E16"
  success-container: "#064E3B"
  on-success-container: "#A7F3D0"
  background: "#0F1412"
  on-background: "#E3EAE6"
  surface: "#0F1412"
  surface-dim: "#0F1412"
  surface-bright: "#2D3A33"
  surface-container-lowest: "#0B0F0D"
  surface-container-low: "#141A17"
  surface-container: "#18201C"
  surface-container-high: "#1F2924"
  surface-container-highest: "#27332D"
  on-surface: "#E3EAE6"
  surface-variant: "#2B3831"
  on-surface-variant: "#BFCAC4"
  outline: "#84948B"
  outline-variant: "#2B3831"
  inverse-surface: "#E3EAE6"
  inverse-on-surface: "#1F2924"
  inverse-primary: "#1F2924"
  shadow: "#000000"
  scrim: "#000000"
```

## Typography

AegisOS pairs **Space Grotesk** for window titles, agency headers, and modal headings with **Commissioner** for crisp UI labels and body copy, and **Space Mono** for clearance codes, file hashes, timestamps, and audit log entries. All numeric readouts, timestamps, and file sizes use `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Space Grotesk"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Space Grotesk"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Space Grotesk"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Space Grotesk"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.2px
  title-lg:
    fontFamily: "Space Grotesk"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  title-md:
    fontFamily: "Commissioner"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-md:
    fontFamily: "Commissioner"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Commissioner"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Commissioner"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Commissioner"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.4px
  label-sm:
    fontFamily: "Commissioner"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.5px
  mono-md:
    fontFamily: "Space Mono"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Space Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0.2px
```

## Layout & Spacing

The OS workspace uses a full-viewport (`min-h-screen`) split-pane command explorer at `1280px+` desktop width: a fixed `48px` top OS status bar, a `260px` left clearance-tiered directory & Trash tree, a fluid center folder/file workspace with an action toolbar, and a `360px` right dossier & redaction inspector. Spacing follows a strict `4px` base grid.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 20px
```

## Elevation & Depth

Hierarchy relies on **tonal surface layering** paired with **1px structural hairline borders** (`border-outline-variant`). Drop shadows are omitted on flat tactical panels; only active OS modal dialogs use a subtle dark scrim (`bg-scrim/70`).

## Shapes

Sharp, mechanical `2px` corners (`rounded-DEFAULT`) for buttons, inputs, folder tiles, and window panes reinforce an engineered intelligence-system feel. Classification stamps and status badges use `2px` or `4px` (`rounded-md`) corners; user avatars and status dots use `full`.

```yaml
rounded:
  sm: 2px
  DEFAULT: 2px
  md: 4px
  lg: 6px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp and mechanical. Hover and selection states respond in `100ms` (`ease-out`). Modal overlays and inspector drawers enter in `180ms` and exit in `120ms`. Nothing loops or pulses decoratively.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 180ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 120ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Authoritative, clinical, concise. Use operational terms (`Clearance`, `Dossier`, `Redacted`, `Purge`, `Restore`, `Audit Log`) rather than casual consumer phrasing.
- **Capitalisation:** Title Case for OS window headers and folder names; UPPERCASE with `mono-sm` for classification stamps (`TOP SECRET`, `SECRET`, `CONFIDENTIAL`, `UNCLASSIFIED`); Sentence case for descriptions and empty states.
- **Action labels:** Verb-led (`Authenticate Session`, `Create Document`, `Upload to Folder`, `Restore from Trash`, `Purge Permanently`).
- **Timestamps & sizes:** ISO-style or tabular UTC timestamps (`2026-12-19 14:22 UTC`) and exact file sizes (`2.4 MB`, `840 KB`) with `tabular-nums`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
