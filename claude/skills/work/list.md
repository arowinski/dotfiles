# Work: list

Run `work-item list`. Each line is tab-separated: status (`open` or `finished`), item, its Steps branches with PR number and state (`open`, `merged`, `gone`), the count of lines in `<ITEM>/follow-ups.md`, and the first Next line of an open branch (for a finished item, the follow-ups' age in days). Show it as a table, rows in the printed order (open items first):

| Item | Branches | Next / age | Follow-ups |
|---|---|---|---|

A `finished` item has no open branch. An item keeps its follow-ups until they are triaged, so it stays as long as any are left: the item is their context. Name the finished items with no follow-ups and stop for the user's pick of which to close; closing one is `work-item close <ITEM>`, which deletes the item with its `<ITEM>/` folder and refuses while follow-ups are left.

Stop after the table and the closable items. Reading one of the listed items is the read mode, on request.

## Triage

Only on request ("triage the follow-ups", or an item by name): take the named one, else the finished item with the oldest follow-ups. Read the item first, then one line at a time, show it with your call (fix now, a ticket, or drop as no longer true), its reason and the evidence you checked, and act on the user's answer: a line acted on is deleted from the file. A finished item whose follow-ups are all gone is closed with `work-item close`.
