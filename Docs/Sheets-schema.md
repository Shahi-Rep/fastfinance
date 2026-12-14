# FAST Finance 2.5.6 workbook schema

The recovered [gateway](../Desktop/Web/Gateway.gs) creates and manages this schema in a spreadsheet bound to its Apps Script project. `prepareFastFinance` creates the event and journal tabs. The first protocol 2 request initializes the signed state tab through `ffUpgradeStorage`. This release stores the ledger in Google Sheets.

## FAST Finance Events

Each row after the header records a committed operation.

| Column | Value |
| --- | --- |
| A | Operation ID |
| B | Time in UTC |
| C | User ID |
| D | Action |
| E | Request digest |
| F | Event data |

New events use JSON with `changes` and `signature`. Legacy rows can hold a JSON array of changes. The gateway records the legacy count and digest when it initializes the signed state. Each later event links to the prior signature. An operation ID and request digest allow the gateway to recognize a retry without duplicating an accounting entry.

## FAST Finance Journal

This tab is a readable projection of the posted journal lines.

| Column | Value |
| --- | --- |
| A | Operation ID |
| B | Posting date |
| C | Entry type |
| D | Account code |
| E | Account name |
| F | Debit |
| G | Credit |
| H | Base currency |
| I | Entered by |
| J | Reference |
| K | Description |

The event data retains the underlying journal details. New operating expense payments include a type ID, label, and any custom detail in the journal event. These details also appear in the journal tab’s Description column. Currency amounts use integer minor units for calculations. A manually quoted exchange stores its transaction rate in the conversion record as receiving units per source unit, scaled by 100,000,000.

An entry correction saves the reversal, replacement posting, and any related cash or document changes in one signed event. The original posting and its reviews remain in the history. The replacement starts pending review and links to the original with the edit reason and timestamp. Corrections respect period locks, reconciliation, and the sequence of dependent cash, settlement, and stock activity.

## FAST Finance State

The gateway hides this tab at creation. A1 contains the signed head record as JSON and B1 contains its signature. The head records the event sequence, migration boundary, users needed during sign-in, and the current checkpoint descriptor.

Columns C and D store two alternating checkpoint slots starting on row 2. Each row holds up to 40,000 characters of web-safe base64-encoded gzip data. The gateway checks the checkpoint signature before restoring it, then replays the newer events. The 2.5.1 checkpoint fix gives the decoded blob an application/x-gzip content type before it is opened.

## Workspace and user configuration

Apps Script generates and stores the workbook binding, signing keys, setup state, and remembered sign-in records in Script Properties. Session cache records are temporary. The Windows app stores its remembered access with Windows Data Protection in the current user's application data folder.

The original guide lists Google account and deployment options. The manifest template enables the Google Sheets advanced service and leaves the web app deployment to the setup guide.
