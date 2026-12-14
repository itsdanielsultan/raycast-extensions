# Craft for Raycast

Read your Daily Note, check what’s due and capture new work from Raycast. The extension uses the [Craft API](https://connect.craft.do/api-docs/space/). It requires an internet connection. Opening links in the desktop app requires Craft or Craft via Setapp.

## Connect a Space

1. In Craft, open **Imagine** and create an API connection. Choose **All Documents** for search, folders and documents. A **Daily Notes and Tasks** connection is enough for the journal and planner. Give write access only if you want to make changes.
2. Copy the API URL ending in `/api/v1`. In Raycast Settings → Extensions → Craft, paste it into **Craft API URL**. Enter the optional key separately. Use a Craft API URL, not an MCP endpoint.
3. Run **Manage Spaces**. Check the Space name and select **Use This Space** if needed. The first connection is the default. Two more connections can be configured in extension preferences. Use one per Space.
4. Open **Today** to read the current note. To test writing, use **Add to Daily Note** in a disposable Space.

**Upgrading from local search** — This build replaces the local SQLite index with connected Spaces. Offline search and automatic Space discovery are unavailable. Connect each Space and set its display name again. Existing command IDs are preserved. The former local database is never modified.

## Commands

| Command | What you can do |
| --- | --- |
| Today | Read today’s note alongside due, overdue and tomorrow’s tasks. |
| Search Blocks | Browse recent edits, type to search or create a document from your query. Enable the preview in command preferences. |
| Daily Notes | Enter a calendar date or a phrase like *last Monday*. Open the note, read it in Raycast or add an entry. |
| Add to Daily Note | Choose a date, text or task, and insertion position. Timestamps use local time. |
| Manage Tasks | Filter by list. Complete, reopen or reschedule work and edit deadlines. |
| Quick Add Task | Type a title and press Return to put it in the active Space’s Inbox. |
| Create Task | Set a schedule, deadline and optional Daily Note destination. |
| Create Document | Create an unsorted document with an optional Markdown body. |
| Browse Folders | Browse nested folders and create documents in place. |
| Pinned Documents | Open shortcuts saved for the current Space. |
| Manage Spaces | Check connections, rename Spaces in Raycast, enable or disable them and switch the active Space. |

Use **⌘E** to add to a document, **⇧⌘P** to toggle a pin and **⌘R** to refresh. From a task, **⇧⌘T** schedules it for tomorrow.

## Raycast AI

Use `@craftdocs` to search across enabled Spaces, read a document in order, list tasks or add a note. Tell it which Space to use. Review the destination and proposed changes in the confirmation before approving a write. The Craft API tool also supports structured updates, moves and deletions within the connection’s permissions.

## Data and recovery

Treat API URLs like passwords. Connection details stay in Raycast preferences. Space aliases, the active Space, visibility and pinned document IDs and titles are stored in Raycast locally. Daily Note form submissions copy the formatted entry by default. Disable this in the Clipboard preference if desired.

If a write is unconfirmed, check Craft before retrying. Creating a document with a body takes two requests. If only the title is confirmed, the form switches to adding text to that document. Check the document before submitting again. If a Space is unavailable, review the connection scope and key in **Manage Spaces**. Commands do not silently redirect writes to another Space.
