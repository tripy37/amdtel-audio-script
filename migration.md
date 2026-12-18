# Migration Checklist – Vite/Lit → Astro + Lit + Open Props

## Preparation (on current branch)

- [ ] Commit any uncommitted work
- [ ] Rename `src` → `src-ref` (keep as read-only reference)
- [ ] Delete old Vite-specific files if desired:
  - `index.html`
  - `vite.config.js` (if present)
  - old `package-lock.json` / `node_modules`
  - Keep `public/` if it has useful assets (or move scripts into `src-ref` or `public/scripts`)
- [ ] Add the new root files:
  - `package.json`
  - `astro.config.mjs`
  - `tsconfig.json`
  - `AGENTS.md`
  - `.github/copilot-instructions.md`

## Scaffold Astro

- [ ] Run `pnpm install`
- [ ] Create the target folder structure:

```
src/
  pages/
    index.astro
  components/
  lib/
  styles/
public/
docs/
tests/
```

- [ ] Create a minimal `src/pages/index.astro` that loads a Lit root component
- [ ] Verify `pnpm dev` works

## Migration Order (recommended)

1. **Domain model** (`src/lib/script-model.js`)
   - Stable `lineId` generation
   - Normalize stage directions vs dialogue
   - Helpers to get lines for a character

2. **Storage** (`src/lib/storage.js`)
   - IndexedDB for takes (port logic from `src-ref/src/services/storage-service.js`)

3. **Script viewer** (Lit component)
   - Port and simplify from `src-ref`

4. **Recording**
   - Port MediaRecorder logic
   - Link takes to `lineId`

5. **Cue / “my lines” mode**

6. **Director assembly view**
   - Sequence preferred takes → export audio

## Cleanup

- [ ] Once equivalent features exist, remove or archive `src-ref`
- [ ] Update README
- [ ] Add basic tests for the script model and storage

## Notes

- Prefer rewriting over copy-paste
- Keep IPFS optional and lightweight (do not re-introduce full Helia unless needed)
- Reference `AGENTS.md` and `.github/copilot-instructions.md` when prompting Copilot
