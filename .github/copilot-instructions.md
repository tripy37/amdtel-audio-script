# Copilot Instructions – Audio Script / Audition App

You are helping build a local-first script and audio recording application for actors and directors.

## Stack & Conventions

- **Astro** for pages and routing
- **Lit** for all interactive UI (web components)
- **Open Props** for styling tokens and utilities
- **pnpm** as the package manager
- Primary storage: **IndexedDB** (local-first)
- Optional later: lightweight IPFS for sharing (not a full Helia browser node)

Match the development style and folder structure used in the DDAP project (`phase/04-social-discovery`).

## Project Goals (priority order)

1. Actors can view a script, filter to their lines, and hear cues
2. Actors can record clean takes of their lines
3. Directors can stitch preferred takes into a rough table-read export
4. Light coordination of script changes (notes / flags on lines)
5. Keep the experience local-first and simple

## Code Style

- Prefer small, focused Lit components
- Put domain logic, script model, and storage in `src/lib/`
- Use stable `lineId`s for associating recordings with lines
- Keep CSS simple and leverage Open Props
- Write clear, readable JavaScript/TypeScript — avoid unnecessary complexity
- When migrating from `src-ref/`, rewrite rather than copy-paste large chunks

## File Organization

```
src/pages/          → Astro routes
src/components/     → Lit elements
src/lib/            → models, storage, audio helpers
src/styles/         → global + Open Props
src-ref/            → original implementation (reference only)
```

## Important Rules

- Do not invent cryptography or claim security properties that are not implemented.
- Do not add a backend or real-time collaboration unless explicitly asked.
- Persist recordings to IndexedDB; do not leave them only in memory.
- Prefer explicit, well-named functions and clear data structures over clever one-liners.
- When suggesting audio assembly, prefer client-side approaches (Web Audio API or simple blob concatenation).

## Helpful Context

- Original recording logic, store pattern, and IndexedDB usage can be found in `src-ref/`.
- Script data is currently structured as acts → scenes → dialogue lines.
- The long-term vision includes director-side assembly of multi-actor audio and light script change coordination.

When in doubt, choose the simpler local-first solution that moves the core actor/director workflows forward.
