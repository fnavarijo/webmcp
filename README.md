# Boards

Kanban boards for your projects, running entirely in the browser. Create as many projects as you need; each has one board with three fixed columns: Todo, In Progress and Done. Add tickets, drag them between columns, and see progress per project.

There is no account and no backend.

## Your data lives in this browser only

Projects and tickets are stored in this browser's IndexedDB. They are not synced anywhere. **Clearing the site data for this app, or the browser's storage, erases your boards.** There is no export yet.

## Running it

```bash
pnpm install
pnpm dev
```

Then open [http://localhost:3000](http://localhost:3000).

| Script           | What it does                 |
| ---------------- | ---------------------------- |
| `pnpm dev`       | Start the development server |
| `pnpm build`     | Production build             |
| `pnpm test`      | Run the store tests (Vitest) |
| `pnpm typecheck` | Type-check with `tsc`        |
| `pnpm lint`      | Lint with ESLint             |

## Using it

- **Add a ticket**: "Add ticket" at the bottom of a column, or press `N` to add to Todo. Enter creates the ticket and keeps the field open; Escape closes it.
- **Move a ticket**: drag it, or use the move button on the card. With the keyboard: focus a card, Space to pick it up, arrow keys to move, Space to drop, Escape to cancel.
- **Edit a ticket**: click it (or press Enter on a focused card). Changes save automatically. Deleting a ticket offers Undo.
- **Project actions**: click the project name to rename it; the "…" menu has rename, change color and delete.
- **Theme**: follows your system setting until you use the toggle in the header.

## How it is built

- Next.js 16 (App Router), React 19, Tailwind 4, TypeScript.
- `lib/store.ts` is the only module that touches the database (IndexedDB through Dexie). It holds every business rule: ordering, timestamps, validation and cascades. Its functions take and return plain serializable values. Components read through Dexie live queries, which also keep multiple tabs in sync.
- `lib/store.test.ts` tests the store through its public operations, against `fake-indexeddb`.
- Drag and drop uses `@dnd-kit`; dialogs, menus and toasts use Radix primitives.

The spec this was built from is in [`docs/specs/kanban-board.md`](docs/specs/kanban-board.md).
