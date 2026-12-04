# Current Feature: Collection Actions (Edit, Delete, Favorite)

## Status

In Progress

## Goals

- On `/collections/[id]`, add Edit, Delete and Favorite buttons
- Favorite is icon/button only — no favorite functionality yet
- Edit opens a modal to edit the collection's metadata (name, description)
- Delete shows a confirmation dialog before proceeding
- Deleting a collection must NOT delete its items; items simply no longer belong to that collection (remove the collection and its item associations only)
- On collection cards at `/collections` and the dashboard, the 3-dots icon opens a dropdown with Edit, Delete and Favorite
- Clicking anywhere else on a card navigates to that collection's page (3-dots menu must not trigger navigation)

## Notes

- Favorite action is a UI placeholder only; no persistence or logic yet
- Reuse the same edit modal and delete confirmation across the detail page and the card dropdowns
- Server actions for update/delete must verify the collection belongs to the current user
- Delete removes only the ItemCollection join rows, leaving items intact

## History

<!-- Append completed features here -->
