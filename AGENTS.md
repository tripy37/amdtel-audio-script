# AGENTS.md

This file provides guidance to AI coding assistants (Copilot, Claude, etc.) working on the Audio Audition / Script project.

## Project Overview

A local-first web application for actors and directors to work with scripts:

- Actors can learn their lines, receive cues, and record takes
- Directors can coordinate script changes and stitch actor recordings into a rough table-read
- Built with **Astro** (pages & routing), **Lit** (interactive web components), and **Open Props** (styling)
- Primary storage is local (IndexedDB). Optional IPFS for sharing takes or scripts later
- Not a production multi-user system yet. Focus on a strong single-user / small-group experience first

## Development Environment

- **Package manager**: pnpm
- **Node**: >= 22
- **Framework**: Astro
- **Components**: Lit web components
- **Styling**: Open Props
- **Dev server**: `pnpm dev` (or `astro dev --background`)
- Prefer the same conventions and folder layout used in the DDAP project (`phase/04-social-discovery`)

## Folder Structure (target)

```
src/
  pages/          # Astro routes
  components/     # Lit elements (interactive UI)
  lib/            # Domain logic, storage, script model, audio helpers
  styles/         # Open Props + global styles
src-ref/          # Temporary reference to the original Vite/Lit implementation
                    # Copy from here as needed, then remove once migrated
docs/
tests/
.github/
AGENTS.md
```

When migrating, treat `src-ref/` as read-only reference. Do not edit it unless explicitly asked. Prefer rewriting logic cleanly into the new Astro + Lit structure rather than wholesale copy-paste.

## Core Domain Concepts

### Script Model
- A Script contains metadata + acts → scenes → lines
- Each Line should have a stable `lineId` (do not rely only on act/scene/index)
- Distinguish spoken lines from stage directions
- Support character names (and later multi-character lines)

### Take / Recording
- A Take is linked to a `lineId` (and optionally actor identity)
- Store audio locally (IndexedDB)
- Support preferred take marking
- Later: optional IPFS CID for sharing

### Key User Flows (priority order)
1. View script and navigate lines
2. “My lines” filter + cue playback (previous line or recorded cue)
3. Record a take for a line
4. Director assembly view: sequence preferred takes → export rough table-read audio
5. Light script change coordination (line notes, change flags)

## Architecture Rules

- **Astro for pages**, **Lit for interactive components**. Do not put heavy logic in `.astro` files.
- Keep components focused. Prefer small, composable Lit elements.
- Domain logic and storage live in `src/lib/` (not inside components).
- Local-first: IndexedDB is the source of truth for recordings. IPFS is optional and secondary.
- Do not introduce a backend or real-time sync unless explicitly requested.
- Prefer simple, readable code over clever abstractions at this stage.

## Styling

- Use Open Props for design tokens, spacing, typography, and colors.
- Keep CSS close to components (Lit `static styles`) or in `src/styles/`.
- Mobile-friendly layouts are preferred.

## Data & Privacy

- Treat scripts and recordings as user-owned content.
- Default to local storage only.
- Do not invent cryptographic schemes. If encryption or decentralized identity is added later, document the approach and trade-offs clearly.
- Use synthetic or public-domain scripts for testing.

## Auth (Placeholder)

- Current sign-in is local-only: a `localStorage` flag (`src/lib/session.js`) gates `/app`.
- A local role (`actor` or `director`) is chosen at sign-in for testing. `/assembly` requires `director`.
- Future idea: directors may edit the master script that actors read.
- Real wallet auth (Cardano + Midnight style, as in DDAP) is planned for later. Do not treat the placeholder as security.

## Testing & Quality

- Add focused tests for the script model, line identification, and storage layer when practical.
- Prefer `node --test` style tests (matching DDAP) unless a different approach is agreed.
- Keep the dependency tree small.

## Migration Guidance (from src-ref)

- The original implementation lives in `src-ref/` (formerly `src`).
- Useful reference areas:
  - Script navigation and store pattern
  - MediaRecorder usage and level metering
  - IndexedDB storage of recordings
- When porting a feature, rewrite it to fit the new structure rather than copying files blindly.
- Remove `src-ref/` once the equivalent functionality exists in the new codebase.

## Commit & Branch Style

- Prefer clear, conventional commit messages.
- Feature work can happen on this branch or short-lived feature branches.
- Document significant design decisions in `docs/` when they affect the model or storage approach.

## What Not To Do

- Do not add a full collaborative editor or real-time multi-user sync yet.
- Do not re-introduce the heavy Helia/libp2p browser node unless there is a clear need (prefer lighter IPFS HTTP client if sharing is required).
- Do not store audio only in memory — persist takes.
- Avoid large, monolithic components.
