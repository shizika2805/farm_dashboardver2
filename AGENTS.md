# Rules for this app

Keep this app organized so a beginner can read it.

- Screens go in `pages/`.
- Shared pieces go in `components/`.
- Saving and loading goes in `data/`.
- One job per file.
- No file over 300 lines.

Before writing anything new, check if it already exists.

## How these rules map to this Next.js app

- Next.js already uses `src/app/` for routes. Do NOT create a folder named `pages/` inside `src/`, because Next.js would treat it as a second routing system and break the app.
- Screen code lives in `src/screens/`. The `page.tsx` files in `src/app/` stay tiny and just show a screen.
- Saving and loading code (database, local browser storage) lives in `src/data/`.

## Cleanup rules

- Clean up one folder at a time.
- Never change what the app does. Move and split code, do not rewrite behavior.
- After each folder: run `npm run typecheck` and `npm run lint`, then make a git commit.
- Save point: git tag `save-point-before-cleanup`.
