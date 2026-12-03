<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Rules for this app

Keep this app organized so a beginner can read it.

- Screens go in `src/screens/` (Next.js turns a `pages/` folder into routes, so we don't use that name). The `src/app/**/page.tsx` files stay thin and only show a screen.
- Shared pieces go in `src/components/`.
- Saving and loading goes in `src/data/`.
- One job per file.
- No file over 300 lines.

Before writing anything new, check if it already exists.

Reorganize one folder at a time. Never change what the app does. Commit after each folder.
