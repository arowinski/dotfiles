# Work: list

Run `work-item list`. Each line is tab-separated: status (`open` or `finished`), item, its Steps branches with PR number and state (`open`, `merged`, `gone`), the count of lines in `<ITEM>/follow-ups.md`, and the first Next line of an open branch. Show it as a table in that order:

| Item | Branches | Next | Follow-ups |
|---|---|---|---|

A `finished` item has no open branch. Name the finished items and stop for the user's pick of which to close. Closing one runs its follow-ups first, one at a time: show the line with your call (fix now, a ticket, or drop as no longer true) and its reason, and act on the user's answer. Once none are left, offer to remove the item's file with its `<ITEM>/` folder; delete only on a yes.

Stop after the table and the finished items. Reading one of the listed items is the read mode, on request.
