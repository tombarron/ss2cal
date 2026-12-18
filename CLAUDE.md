# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A Google Apps Script bound to a Google Sheets workbook. It syncs bill rows from the workbook's first sheet to a Google Calendar as all-day events. The sync is one-way: changes made in the calendar are never read back. `README.md` is the user-facing setup guide, and its screenshots live in `img/`.

## Development and testing

There is no build, linter or test suite. `package.json` (gitignored) only installs `@types/google-apps-script` for editor autocompletion.

- Syntax check locally: `node --check ss2cal.js && node --check helpers.js`. A PostToolUse hook in `.claude/settings.json` runs this automatically after every edit to either file and reports any syntax error. The code can't run outside Apps Script, because it uses the `SpreadsheetApp`, `CalendarApp` and `BetterLog` globals.
- Real testing happens in the maintainer's sample spreadsheet. The maintainer pastes `ss2cal.js` and `helpers.js` into the Apps Script editor as `ss2cal.gs` and `helpers.gs`, runs `scheduleBills`, and checks the spreadsheet's _Log_ tab and the calendar. Replace each file's whole contents when pasting; a partial paste over old code causes syntax errors.
- `clasp` is an alternative way to deploy. The repo has no `.clasp.json`.
- Git: commit directly to `main`; the maintainer pushes.

## Architecture

- `ss2cal.js` holds the entry point `scheduleBills()` and the event operations.
  - `scheduleBills()` sets up the logger, reads the Calendar ID from `'Calendar ID'!A1`, reads all rows of the first sheet (`getSheets()[0]`, not the active sheet), and checks that the required columns exist.
  - For each row, it calls `clearCalendarEvent` (status `DELETE`), `refreshCalendarEvent` (the row has an Event ID) or `createCalendarEvent` (no Event ID).
  - `buildDescription()` maps each Status value to the event description text.
- `helpers.js` holds:
  - `setupLogger()`, which sets the BetterLog level.
  - `getRowDataMap()`, which turns a row into a `Map` keyed by column header name.
  - Date and currency formatting, which is US-only.
  - `onOpen()`, which adds the _Sync to Calendar › Schedule bills_ menu.
- `appsscript.json` is the Apps Script manifest. It sets the BetterLog library (v27), the `America/New_York` time zone and the V8 runtime.

Things that span files:
- **Columns are found by header name**, not position, via `header.indexOf(...)` in `getRowDataMap`. "Event ID", "Status", "Date" and "Payee" are required (`checkRequiredColumns`). Renaming a column in the sheet means changing the code to match, and also the README.
- **The Event ID column is the only link between a row and its calendar event.** If a run creates an event but fails to write its ID back, the next run creates a duplicate. Keep validation ahead of any calendar call.
- **`Logger` is reassigned to the BetterLog logger** (`severe`, `warning`, `info`, `finer`, `finest`). Expected, repeating situations log at `finer`; `warning` is for things a user should act on.
- **Status values in the sheet's dropdown must match the `switch` cases in `buildDescription()`.** Unrecognized statuses fall through to a generic description.

## Keep in sync

The README documents the code's behavior in detail and quotes code: the `buildDescription` switch, the DELETE check, and the `setupLogger` and calendar-ID screenshots. It also covers column names, the menu name, log levels and time zones. When code behavior changes, update the matching README text. Tell the maintainer when a screenshot in `img/` becomes stale; they retake screenshots themselves. Image filenames are case-sensitive on GitHub and must match the README references exactly.
