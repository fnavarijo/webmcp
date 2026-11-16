# Spec: Project kanban boards

Status: ready-for-agent

## Problem Statement

I work on several projects at once and have no lightweight way to see how far along each one is. I want to write down the work as tickets, see which are waiting, which are being worked on and which are finished, and get an honest sense of progress per project. I don't want to sign up for a service or run a backend to do that.

## Solution

A kanban app that runs entirely in the browser. I create as many projects as I need, and each project has exactly one board with three fixed columns: Todo, In Progress and Done. I add tickets to a column, drag them between columns as work advances, and see a progress bar and per-column counts for every project. Everything is saved in the browser, so the boards are still there when I come back. The app is calm to look at, works in light and dark mode, and is usable on a phone.

## Vocabulary

- **Project**: a named, colored container for work. Owns exactly one board.
- **Board**: the three-column view of one project's tickets.
- **Column**: one of the three fixed statuses rendered as a vertical list.
- **Status**: `todo`, `in-progress` or `done`. A ticket has exactly one.
- **Ticket**: a unit of work with a title, optional description and a priority.
- **Priority**: `low`, `medium` or `high`.
- **Progress**: done tickets divided by total tickets in a project.

## User Stories

### Projects

1. As a user, I want to create a project with a name, so that I can track a piece of work separately from the others.
2. As a user, I want to pick a color for a project from a fixed set of swatches, so that I can tell projects apart at a glance.
3. As a user, I want to create as many projects as I need, so that the app fits however much I have going on.
4. As a user, I want each project to have its own single board, so that tickets from different projects never mix.
5. As a user, I want to see all my projects in a sidebar, so that I can switch between them in one click.
6. As a user, I want the sidebar order to stay stable (oldest first, new ones appended), so that projects never jump around.
7. As a user, I want the selected project highlighted in the sidebar, so that I always know which board I'm looking at.
8. As a user, I want each board to have its own URL, so that refresh, bookmarks and the back button work.
9. As a user, I want to rename a project by clicking its title on the board, so that fixing a name is quick.
10. As a user, I want rename and delete in a menu in the board header, so that the actions sit next to the thing they affect.
11. As a user, I want to change a project's color after creating it, so that I'm not stuck with my first choice.
12. As a user, I want to be asked to confirm before a project is deleted, so that I don't lose a whole board by accident.
13. As a user, I want deleting a project to remove all its tickets, so that no orphaned data is left behind.
14. As a user, I want to be taken somewhere sensible after deleting the project I'm viewing, so that I'm not left on a dead page.
15. As a user, I want project names to be required and trimmed, so that I can't create a blank project.
16. As a user, I want to be allowed to give two projects the same name, so that the app doesn't block me over something harmless.

### Tickets

17. As a user, I want an "Add ticket" control at the bottom of every column, so that I can create a ticket directly in the right status.
18. As a user, I want to type a title and press Enter to create a ticket, so that capturing work takes seconds.
19. As a user, I want the field to stay open after I press Enter, so that I can add several tickets in a row.
20. As a user, I want Escape to close the add field without creating anything, so that I can back out.
21. As a user, I want new tickets to appear at the bottom of their column, so that the order is predictable.
22. As a user, I want new tickets to default to medium priority, so that I don't have to decide up front.
23. As a user, I want to press `N` to start adding a ticket to Todo, so that I can capture work without the mouse.
24. As a user, I want a ticket card to show its title, a labelled priority chip and an icon when it has a description, so that I can scan a column quickly.
25. As a user, I want to click a ticket to open its details, so that I can read and edit everything about it.
26. As a user, I want to edit a ticket's title, description, priority and status in that dialog, so that all editing happens in one place.
27. As a user, I want my edits saved automatically, so that I never lose a change by forgetting to save.
28. As a user, I want to write a multi-line plain-text description, so that I can record context for the work.
29. As a user, I want to see when a ticket was created, so that I can tell how long it has been around.
30. As a user, I want ticket titles to be required and trimmed, so that I can't create or save a blank ticket.
31. As a user, I want to delete a ticket from its dialog, so that I can remove work that is no longer relevant.
32. As a user, I want an Undo option right after deleting a ticket, so that a mistaken delete costs nothing.
33. As a user, I want an undone delete to restore the ticket to its previous column and position, so that undo is a true undo.

### Moving tickets

34. As a user, I want to drag a ticket to another column, so that I can update its status as work advances.
35. As a user, I want to drag a ticket up or down within a column, so that I can order work by what matters.
36. As a user, I want a ticket dropped onto a column (not between cards) to land at the bottom, so that drops behave predictably.
37. As a user, I want the order I set to be remembered, so that the board looks the same when I return.
38. As a user, I want the card to move instantly when I drop it, so that the board never flickers or snaps back.
39. As a user, I want a clear visual indication of where a dragged ticket will land, so that I can drop it precisely.
40. As a keyboard user, I want to pick up, move and drop tickets with the keyboard, so that I don't need a mouse.
41. As a user, I want a "Move to…" option on a ticket, so that I can change its status without dragging.
42. As a user, I want changing status in the ticket dialog to move the card to that column, so that both ways of changing status agree.

### Progress

43. As a user, I want a progress bar and percentage on the board header, so that I can see how far along the project is.
44. As a user, I want a count on each column, so that I can see how work is distributed.
45. As a user, I want progress shown for every project in the sidebar, so that I can compare projects without opening them.
46. As a user, I want progress to update the moment I move a ticket, so that the numbers are always current.
47. As a user, I want a project with no tickets to show 0% rather than an error or a blank, so that empty projects look intentional.

### Persistence

48. As a user, I want my projects and tickets saved in the browser automatically, so that they survive a refresh or restart.
49. As a user, I want the app to work with no account and no network service, so that I can start immediately.
50. As a user, I want changes made in one tab to appear in another open tab, so that I never see stale data.
51. As a user, I want to be told that clearing browser data erases my boards, so that I'm not surprised by it.

### First run, empty and missing states

52. As a new user, I want a welcome screen with a single "Create your first project" action, so that I know how to start.
53. As a new user, I want to start with no sample data, so that I don't have to clean anything up.
54. As a returning user, I want the app to open on the project I last viewed, so that I resume where I left off.
55. As a user, I want an empty column to show a muted hint and still accept drops, so that I can move tickets into it.
56. As a user, I want a clear "Project not found" page with a link home when a URL points at a missing project, so that I can recover.
57. As a user, I want a skeleton while the board loads, so that the layout doesn't jump.

### Look, theme and devices

58. As a user, I want a calm, neutral interface with one accent color, so that the tickets are the focus.
59. As a user, I want each status to have its own color, so that I can orient myself on the board instantly.
60. As a user, I want priority shown with a text label as well as color, so that I'm not relying on color alone.
61. As a user, I want the app to follow my system light or dark setting, so that it matches the rest of my screen.
62. As a user, I want a toggle to override the theme, so that I can choose the one I prefer.
63. As a user, I want my theme choice remembered, so that I don't set it every visit.
64. As a mobile user, I want to swipe horizontally between columns, so that the board is usable on a narrow screen.
65. As a mobile user, I want the sidebar to become a drawer opened from a menu button, so that the board gets the full width.
66. As a keyboard user, I want Escape to close any dialog, drawer or inline field, so that dismissal is consistent.
67. As a screen-reader user, I want dialogs, menus and toasts to manage focus and announce themselves correctly, so that the app is usable without sight.

## Implementation Decisions

### Architecture

- The app is built on the existing scaffold: Next.js 16 App Router, React 19, Tailwind 4, TypeScript, pnpm. The project instructions require reading the bundled Next.js docs before writing code, because this version has breaking changes.
- There is no server-side data. The server renders only the app shell; the sidebar and board are client components that read from the browser database.
- One **store module** owns all reads and writes. Nothing else touches the database. It is the single seam for tests and the future registration point for WebMCP tools, so its functions take and return plain serializable values and contain every business rule (ordering, timestamps, validation, cascades).
- The database is the single source of truth. Components subscribe through live queries. Plain React state is used only for UI concerns (open dialog, drag in progress, inline field open). No Zustand or Redux.

### Persistence

- IndexedDB, accessed through Dexie, with `dexie-react-hooks` for live queries. Live queries also deliver cross-tab updates.
- The schema is versioned from the start so later changes can migrate.
- Two tables:
  - `projects`: `id`, `name`, `color`, `createdAt`.
  - `tickets`: `id`, `projectId`, `title`, `description`, `priority`, `status`, `order`, `createdAt`, `updatedAt`, `completedAt`. Indexed by project, and by project plus status for column reads.
- Ids are generated client-side (UUIDs).
- `order` is a number that sorts tickets within one project and status. The implementer may choose the scheme (dense integers rewritten on move, or fractional keys), as long as a move is a small write and the store tests pass.
- `completedAt` is set when a ticket enters `done` and cleared when it leaves. `updatedAt` changes on every edit or move.
- The last opened project id and the theme override are small per-browser preferences. They may live in `localStorage` rather than IndexedDB.

### Store interface

The store exposes roughly these operations. Names are indicative.

- Projects: create (name, color), rename, change color, delete (cascades to tickets, in one transaction), list (creation order), get by id.
- Tickets: create (project, status, title) appended to the bottom of the column with medium priority; update (title, description, priority); move (ticket, target status, target index), which also covers reordering within a column and status changes from the dialog; delete; restore (re-inserts a deleted ticket with its original id, status and position, for Undo); list by project.
- Progress: per project, the count per status, the total, and the done percentage (0 when the project has no tickets).

### Validation

- Titles are trimmed and required. Ticket titles are at most 120 characters, project names at most 60.
- Duplicate project names are allowed.
- Invalid input is rejected by the store, and the UI also prevents submitting it.

### Routing

- `/` shows the welcome screen when no projects exist. Otherwise it redirects to the last opened project, falling back to the first project if that one is gone.
- `/projects/[id]` shows that project's board, or a "Project not found" page with a link to `/`.
- The ticket dialog is not reflected in the URL.

### Board and interactions

- Three fixed columns in the order Todo, In Progress, Done. Columns cannot be added, renamed or reordered.
- Drag and drop uses `@dnd-kit` (core and sortable) with its keyboard sensor. The drop is rendered optimistically, then written through the store's move operation.
- A ticket dropped on a column rather than between cards goes to the bottom.
- Each ticket has a "Move to…" menu as a non-drag alternative.
- Each column has an inline add field at the bottom: Enter creates and keeps the field open, Escape closes.
- The ticket dialog edits title, description (plain text, multi-line), priority and status, shows the created date, and autosaves with no Save button. Text fields save on blur or after a short debounce; an empty title is not saved.
- Deleting a ticket is immediate and shows a toast with Undo. Deleting a project requires a confirmation dialog.
- Shortcuts: `N` opens the add field in Todo (ignored while typing in a field or when a dialog is open), Escape closes dialogs, drawers and inline fields.

### Layout

- Desktop: a persistent, non-collapsible left sidebar listing projects with their color dot and progress, plus a "New project" button. The board fills the rest.
- The board header shows the project name (click to rename), the progress bar with percentage, the theme toggle and the "…" menu (rename, change color, delete).
- Below the tablet breakpoint the sidebar becomes a slide-over drawer opened from a menu button in the header, and the columns become a horizontally swipeable row.

### Visual design

- Typeface: Geist, already wired in the scaffold. The scaffold's `body` font rule currently overrides it with Arial and must be corrected.
- Surfaces: slate-tinted neutrals. Accent: indigo.
- Status colors: slate (Todo), amber (In Progress), emerald (Done).
- Priority chips: gray (low), blue (medium), red (high), always with a text label.
- Project colors: a fixed set of 8 swatches: indigo, blue, teal, green, amber, orange, rose, purple.
- Colors are defined as theme tokens with light and dark values. The theme follows the system setting, with a manual toggle whose choice is remembered. The theme must be applied before first paint to avoid a flash.
- Text and chip colors must meet WCAG AA contrast in both themes.
- UI primitives: Radix for dialog, dropdown menu and toast, styled with Tailwind. Icons: `lucide-react`. No shadcn/ui and no full component library.

### New dependencies

`dexie`, `dexie-react-hooks`, `@dnd-kit/core`, `@dnd-kit/sortable`, Radix dialog, dropdown menu and toast, `lucide-react`. Dev: `vitest`, `fake-indexeddb`.

## Testing Decisions

- A good test exercises external behavior only: it calls the store's public operations and asserts on what the store returns afterwards. It does not inspect table internals, Dexie calls or the specific `order` values, only the resulting sequence of tickets.
- There is one test seam: the store module, run under Vitest against `fake-indexeddb` with a fresh database per test. This is the highest seam that contains all business rules without needing a browser.
- Behavior to cover:
  - Project create, rename, recolor, list order, and delete cascading to tickets.
  - Ticket create (bottom of column, medium priority, timestamps), update and delete.
  - Move: between columns, reorder within a column, to an empty column, to the top, middle and bottom, and that other tickets keep their relative order.
  - `completedAt` set on entering Done and cleared on leaving; `updatedAt` changing.
  - Restore after delete returning the ticket to its original column and position.
  - Progress: counts per status, percentage, and 0% for an empty project.
  - Validation: empty and whitespace-only titles rejected, trimming, and length limits.
  - Isolation: operations on one project never affect another project's tickets.
  - Persistence: data written through one database instance is read back by a new instance.
- The UI is not tested in v1.
- There is no prior art: the repo has no tests and no test runner. This spec adds Vitest and a `test` script.

## Out of Scope

- Registering WebMCP tools. The store is shaped for it, but no tools are exposed in this work.
- Any backend, account, sync between devices or sharing.
- Export and import of data.
- Custom columns, or renaming or reordering columns.
- Labels, due dates, assignees, attachments, comments, checklists and rich-text descriptions.
- Charts, history, burndown or any use of the stored timestamps beyond showing the created date.
- Manual reordering of projects, and archiving projects.
- Search and filtering.
- A command palette or shortcut help screen.
- Deep links to individual tickets.
- UI and end-to-end tests.

## Further Notes

- The timestamps (`createdAt`, `updatedAt`, `completedAt`) are stored now because they cannot be backfilled later, even though v1 displays only the created date.
- The README should state that data lives only in this browser and is erased when site data is cleared.
- The repo's agent instructions file is regenerated by the dev server and should be committed as is.
