# Personal and Business Finance Tracker: Development Specification

**Version:** 4.1 (free cloud tiers only)
**Date:** 31 December 2026
**Status:** Ready for Phase 0. Confirm the defaults in section 2 before Phase 1.

---

## 1. Product summary

An offline-first income and expense tracker **mobile app** (Android first, then iOS) for individuals, families, and businesses. There is no separate web or desktop app. To work on a computer, the user turns on server mode and opens the phone's address in a browser on the same Wi-Fi or hotspot.

All records are saved in SQLite on the phone. To back up and sync across devices, users connect **their own** Google Drive or Firebase project. The app ships with no cloud project, keys, or links of its own.

### 1.1 Requirement traceability

| # | Requirement | Section | Phase |
|---|---|---|---|
| R0 | Mobile app; local SQLite; GitHub repo | 3, 10 | 0, 1 |
| R1 | Cash, bank, mobile banking accounts with cross-transfers | 4, 5 | 1 |
| R2 | Loans linked to money accounts | 5.3 | 2 |
| R3, R4 | Categories and tags | 4.3 | 1 |
| R5 | Parent and child transactions | 4.4 | 1 |
| R6 | Browser access through the phone server | 9 | 4 |
| R11 | Added business, safety and daily-use features | 5.6, 8.6, 12 | 1–8 |
| R7 | Reports, charts, PDF | 7 | 3 |
| R8 | Editable transactions | 5.5 | 1 |
| R9 | Standout features | 12 | 2–9 |
| R10 | User-provided Drive or Firebase settings, kept in SQLite | 8 | 6, 7 |

### 1.2 Not in version 1

- Standalone web or desktop apps, or a hosted website.
- Any cloud service, database, or credential provided by the developer.
- Moving real money, automatic bank feeds, tax filing, payroll, inventory.
- Currency conversion (one currency per book).
- Access to the phone server from outside the local network.

## 2. Default decisions

| Topic | Default |
|---|---|
| Launch order | Android first; iOS after |
| Users | Single user with many books first; shared books through the owner's Firebase |
| Locale | English and Bangla; BDT; Asia/Dhaka; lakh/crore grouping; configurable |
| Cloud | None by default. The user adds a connection (section 8) |
| Sign-in | None for local use; Drive authorization, or email and password for Firebase |
| Price model | Undecided; no billing code in version 1 |
| Running cost | Users must never need to enable billing (section 8.7) |

GitHub holds source code, database schema, and migrations only. It never holds user databases, receipts, backups, or anyone's cloud settings.

## 3. Architecture

| Layer | Choice |
|---|---|
| Language | TypeScript (strict), pnpm monorepo |
| Mobile app | React Native with Expo development builds; `expo-sqlite` with SQLCipher |
| Phone server | Native module serving HTTPS on the local network |
| Browser interface | Small React and Vite app, built into the mobile app and served by the phone |
| Cloud | Firebase JS SDK configured at run time; Google Drive REST API |
| Tests | Vitest, Maestro (phone), Playwright (browser interface) |

"No web version" means no separately hosted app. A browser interface is still needed for server mode. It keeps no database of its own and reads and writes through the phone's API.

```
Phone screens ----------------------\
                                     -> Domain services -> SQLite (on phone)
Browser -> HTTPS API (phone server) -/                        |
                                                  Outbox -> user's Drive or Firebase
```

Repository layout:

```
apps/mobile/         Expo app, screens, server module
apps/browser-ui/     UI served to computer browsers
packages/domain/     posting rules, validation, money math
packages/db/         SQL migrations, repositories
packages/api/        shared request and response types
packages/sync/       outbox, Drive and Firebase adapters
packages/reports/    queries, PDF and CSV templates
packages/i18n/       en, bn
firebase-template/   security rules users copy into their own project
docs/                this spec, user setup guides
```

## 4. Core concepts

### 4.1 Books

A **book** is one separate set of records: a person ("Me", "Spouse"), or a business ("Shop A"). It owns its accounts, categories, tags, members, and reports, and has one currency. Books can be grouped (for example "Family") for combined reports. Sharing and permissions apply per book.

### 4.2 Accounts

Money accounts: cash, bank, mobile banking (bKash, Nagad, Rocket, etc.), card, savings, other. Loan accounts: receivable (money you lent) and payable (money you borrowed).

Balances are always calculated from entries and never typed over. An opening balance is itself a transaction. To correct a balance, post an adjustment.

### 4.3 Categories and tags

- Categories are two levels or deeper, separate for income and expense: House Rent, Conveyance, Food & Beverage, Medicines, Electricity Bill, Water Bill, Gas, Internet, Education, Salary, Sales, and so on.
- Users can add, rename, reorder, merge, and archive. A category in use cannot be deleted.
- Tags are free labels (`eid-2027`, `project-x`) on a whole transaction or a single child line. A transaction tag applies to all its lines in reports, without double counting.
- A payee/person list records who was paid, who owes, and which family member spent.

### 4.4 Parent and child records

**Parent:** date and time, type, book, payee, memo, paying or receiving account(s), total, status, attachments, tags.

**Child (line):** description, quantity, unit, unit price, discount, tax, line total, category, tags, note.

Example parent: *Expense, 31 Dec 2026, "Vegetable market", paid from Cash, total ৳740.00*

| Item | Qty | Unit | Unit price | Line total | Category |
|---|---|---|---|---|---|
| Potato | 3 | kg | 30.00 | 90.00 | Food & Beverage |
| Onion | 2 | kg | 60.00 | 120.00 | Food & Beverage |
| Eggs | 12 | pcs | 12.50 | 150.00 | Food & Beverage |
| Cooking oil | 2 | bottle | 190.00 | 380.00 | Food & Beverage |

Rules:

- Units: kg, g, litre, ml, pcs, dozen, bottle, can, packet, plus user-defined.
- Quantity and unit price are optional. A simple expense is one line.
- The line total is the accounting figure. Quantity × price fills it in, and the user may override it (bargaining).
- The parent total is the sum of the lines. It is never entered separately from them.
- One transaction may be paid from several accounts (part cash, part bKash). Payments must equal the total.

## 5. Ledger rules

### 5.1 Double-entry underneath, simple on screen

Users see "Expense", "Income", "Transfer", "Loan". Internally each saves **entries that sum to zero**, which provides the automatic cross-record. Debit is positive and credit is negative. Categories are stored as ledger accounts.

| Action | Debit (+) | Credit (−) |
|---|---|---|
| Opening balance | Money account | Opening equity |
| Expense | Expense categories | Money account(s) |
| Income | Money account(s) | Income categories |
| Transfer with fee | Destination; Charges expense | Source (amount + fee) |
| Lend money | Receivable loan | Money account |
| Receive repayment | Money account | Receivable (principal); Interest income |
| Borrow money | Money account | Payable loan |
| Repay borrowing | Payable (principal); Interest expense | Money account |
| Forgive or write off a receivable | Bad-debt expense | Receivable loan |

A credit purchase (shop *baki*) is an expense credited to a payable loan account.

### 5.2 Transfers between books

A transaction belongs to exactly one book. A cross-book transfer creates **two linked transactions**, one per book, sharing a `link_group_id`. The user picks what it means:

| Purpose | Source book records | Destination book records |
|---|---|---|
| Owner investment or drawing | Owner equity (debit) | Owner equity (credit) |
| Loan between books | Receivable | Payable |
| Family support or gift | Expense | Income |
| Payment on the other's behalf, to be repaid | Due from other book | Expense, plus due to other book |

The money account side is credited in the source and debited in the destination. In the last case only the source money account moves.

Both sides are created, edited, and voided together in one database transaction. The user needs write access to both books. Combined reports eliminate linked amounts between the included books.

### 5.3 Loans

- Fields: counterparty, direction, principal, start and due dates, interest type (none, flat, reducing), rate, installment schedule, status, notes.
- Each disbursement and repayment links to a money account.
- Each repayment is split into principal, interest, and fees. The app suggests the split and the user can change it.
- Views: outstanding by person, overdue, next due, full history, shareable statement.

### 5.4 Money and validation

- Money is stored as an integer in minor units (৳740.00 is `74000`). Floating point is never used.
- Quantity is stored in thousandths (2.5 kg is `2500`).
- Round half up, per line.
- Reject: unbalanced entries, transfers to the same account, accounts from another book, zero-amount transactions.
- Negative balance: warn or block, set per account.

### 5.5 Editing, deleting, and history

- Every transaction, including transfers and loan movements, is editable by permitted users.
- An edit replaces the lines and entries atomically and increases the version number.
- Delete means **void**: removed from balances, kept in history, restorable.
- Every change records who, when, device, and before/after values.
- Optional period lock: after month close, edits require an explicit unlock that is logged.

### 5.6 Credit sales, refunds, and cheques

| Action | Debit (+) | Credit (−) |
|---|---|---|
| Sale on credit | Customer due (receivable) | Income category |
| Customer pays | Money account | Customer due |
| Purchase refund or return | Money account, or supplier due | Original expense category |
| Sales return | Original income category | Money account, or customer due |
| Cheque received | Cheques in hand | Customer due or income |
| Received cheque clears | Bank | Cheques in hand |
| Cheque issued | Expense or supplier due | Cheques issued (liability) |
| Issued cheque clears | Cheques issued | Bank |

- A refund links to the original child line, may be partial, and cannot exceed what remains. Reports show net amounts, so returning 2 eggs at ৳12.50 reduces Food by ৳25.00.
- Cheque states: pending, cleared, bounced, cancelled. A pending cheque does not change the bank balance. A bounce posts a reversal that reopens the due; bank charges are a separate expense.
- Credit sales and purchases are on the books when made. Reports must say whether they show this basis or cash received and paid.

## 6. Screens and main flows

| Screen | Contents |
|---|---|
| Onboarding | Language, currency, first book, accounts and opening balances, sync choice |
| Home | Book switcher, balances, month income and expense, upcoming dues, quick add |
| Quick add | Type, amount, account, category, date; "Itemize" expands child lines |
| Transactions | List, search, filters, bulk tag or category change |
| Transaction detail | Lines, entries, attachments, history, edit, duplicate, void |
| Accounts | Balances, ledger, transfer, reconcile |
| Loans | Given, taken, schedule, repay |
| Due book | Customers and suppliers, balances, statement, reminder |
| Cheques | Pending, due dates, clear or bounce |
| Cash closing | Count notes, compare, record difference |
| Approvals | Pending entries from members |
| Categories and tags | Manage, merge, archive |
| Budgets and recurring | Limits, alerts, scheduled entries |
| Reports | Pick report, filters, chart, table, export |
| Settings | Books, members, cloud connections, server mode, backup, security, language |

Targets: a simple expense takes three required inputs (amount, account, category) and remembers the last choices. The browser interface uses the wider screen, with keyboard shortcuts and a grid for fast child-line entry.

Also required: CSV/Excel import with column mapping, preview, duplicate detection, and undo; multiple receipt attachments (images resized before storage).

## 7. Budgets, reminders, and reports

**Planning:** budgets by category, tag, or book with alert thresholds and optional rollover; recurring transactions that are confirmed before posting; bill and loan reminders; cash-flow forecast. Planned items never affect balances until posted.

**Reports:** income vs expense; category and tag breakdown; cash flow trend; account statement; transfers; loan outstanding and repayment; budget vs actual; item purchase and price history; per-person spending; business profit summary (cash-based, labelled as such).

- Filters: date range, book(s), account, category, tag, payee, type.
- Charts: bar, line, donut, budget progress, each with a data table.
- Export: PDF and CSV. PDF carries title, book, period, filters, currency, generation time, and page numbers.
- **Bangla in PDF:** some PDF libraries do not shape Bengali script correctly. Generate from HTML with the platform print engine and an embedded Bangla font; verify on every platform in Phase 0.

## 8. Cloud connections, sync, and backup

### 8.1 Principles

- The app works fully with no connection.
- No `.env` file, `google-services.json`, built-in key, or default project. Every cloud value is entered by the user and stored in SQLite.
- A **connection** is one saved Drive, Firebase, or phone-to-phone (section 8.6) profile. Each book uses no connection or exactly one. Several connections may exist.
- Each user's cloud usage and limits belong to their own account. Only free tiers are used (section 8.7).

### 8.2 Storing connection settings

| Data | Storage |
|---|---|
| Project IDs, client ID, API key | `sync_connection` table |
| Client secret, refresh token, Firebase session | Same SQLite database, encrypted |
| Database encryption key | Android Keystore / iOS Keychain (a key cannot safely live inside the database it unlocks) |
| Backup passphrase | Never stored in plain text |

Connection settings are never synced, put in backups, written to logs, shown in full after saving, or returned by the phone server API.

**Adding another phone:** the first phone shows a QR code containing the connection settings (no tokens and no passphrase). The second phone scans it and signs in itself. Treat the QR code as sensitive.

### 8.3 Setup wizard

Each connection has step-by-step instructions in English and Bangla, field validation, a **Test connection** button, and clear error messages.

**Google Drive (one person, several phones)**

1. The user creates a Google Cloud project and enables the Drive API.
2. Sets up the consent screen. An external app left in **Testing** status expires sign-in after 7 days, so the user must publish it (or use the Personal audience type if offered).
3. Creates an OAuth client of type **TVs and Limited Input devices**.
4. Enters the client ID and client secret in the app.
5. The app shows a code; the user enters it on Google's device page and approves.

This device flow supports the `drive.appdata` and `drive.file` scopes, which is all the app needs. The usual "Sign in with Google" button is not used, because an Android sign-in client is tied to one app signature and cannot be created separately by every user. The device flow is intended for limited-input devices, so test it early and check Google's policy before release.

**Firebase (several phones and shared books)**

1. The user creates a Firebase project.
2. Enables Authentication (email and password) and Firestore.
3. Copies the security rules from the app into the Firebase console.
4. Enters or pastes API key, project ID, and app ID.
5. Creates an account or signs in.

The project stays on the no-cost **Spark** plan with no payment method. Records sync; receipt files do not (section 8.7).

**Sharing a book:** the owner gives a family member or employee the connection QR code; the member creates an account in that project; the owner approves the account and assigns a role. Rules deny everyone who is not approved.

### 8.4 Sync protocol (both providers)

1. Each save writes the data and an **outbox** record in one SQLite transaction.
2. The unit of sync is a whole transaction (header, lines, entries, tags). Linked cross-book pairs travel together.
3. Each operation has `op_id`, `device_id`, hybrid logical clock, `base_version`, and payload. Applying it twice has no effect.
4. Two edits of the same version: one stays active and the other goes to a **conflict list**. Nothing is silently lost.
5. Voids sync as tombstones.
6. States: queued, syncing, synced, conflict, failed.

**Drive:** each device writes its own immutable, compressed, encrypted change files to the app folder, plus periodic snapshots. The live SQLite file is never used for sync. Sharing between different Google accounts is not supported. Offer visible backup files as well, using `drive.file`.

**Firebase:** `books/{bookId}/transactions/{txnId}` with lines and entries embedded. SQLite remains the local source of truth. Version checks use Firestore transactions. There are no Cloud Functions, so users deploy no server code. Rules enforce membership and role; every receiving phone checks that entries balance and quarantines bad records. Firebase data is not end-to-end encrypted in version 1.

### 8.5 Changing connection, backup, and restore

- Changing provider: back up, connect, upload, verify totals, then switch.
- Removing a connection never deletes local data.
- A versioned backup file (data, attachments, checksums; optional password) can be saved or shared from the phone without any cloud setup.
- Restore previews contents and checks balances. Back up automatically before schema migrations.

### 8.6 Automatic backup, format versions, and phone-to-phone sync

**Automatic backup**

- Scheduled encrypted backups to a folder the user picks; keep a set number of older copies.
- Android may delay background work, so show the last successful backup and warn when it is old.
- A folder on the same phone does not survive losing the phone. Remind the user to keep a copy elsewhere. Some cloud apps do not offer folder selection.

**Format versions**

- Every sync record and backup carries `format_version`.
- An app that receives a newer format does not apply it or overwrite it. It pauses sync for that book, keeps local changes queued, and asks the user to update.

**Phone-to-phone sync (no cloud)**

- One phone (the owner's) is the hub, using the server from section 9. Others pair by QR code and pin its certificate fingerprint.
- It uses the outbox and conflict rules in section 8.4. It is a third connection type, `lan`.
- Both phones must be on the same Wi-Fi or hotspot with the hub running. Changes wait in the queue until then.
- The hub enforces roles and approvals. A revoked phone receives nothing further, though it keeps what it already has.
- Members' phones are not a full backup unless they hold every book, so backups remain necessary.

### 8.7 Free-tier rules

**Allowed:** Firebase Authentication (email and password), the default Firestore database, the Drive API on its standard tier, and the user's existing Drive storage.

**Not allowed:** anything that needs a billing account, including Cloud Storage for Firebase, Cloud Functions, phone SMS sign-in, additional named Firestore databases, and paid Drive quota tiers. The wizard tells users not to add billing.

**Limits to design for (checked 31 December 2026; re-check before release)**

| Service | Free allowance |
|---|---|
| Firestore reads | 50,000 per day |
| Firestore writes and deletes | 20,000 per day each |
| Firestore stored data | 1 GiB |
| Firestore outbound data | 10 GiB per month |
| Drive storage | The user's account allowance, shared with Gmail and Photos |
| Drive API | No cost on the standard tier, with rate limits |

**How the app stays within them**

- SQLite answers all screens and reports; the cloud is read only for changes since the last sync.
- One transaction is one Firestore document. Security-rule lookups also count as reads, so measure them.
- Large imports upload in paced batches.
- Settings shows the app's own estimate of daily usage.
- At a limit, the app keeps working locally, queues changes, explains the pause, and retries later. It never asks the user to pay.
- Drive change files are compacted after snapshots, and receipts are compressed.

**Receipts:** they sync through Drive or phone-to-phone books. In Firebase books they stay on the phone that added them and are included in its backups.

**Other features:** receipt scan and voice entry must run on the device with no paid API. If that is not good enough in Bangla, leave the feature out.

Google can change these allowances. Local use, backup files, and phone-to-phone sync do not depend on them.

## 9. Phone server mode

The phone serves the browser interface and an API over the same Wi-Fi or hotspot. The browser is a client only: **data stays in the phone's SQLite**, and no internet is needed.

**Flow:** user taps Start → app shows address, QR code, and 6-digit pairing code → browser opens the address and enters the code → phone asks to approve → session begins.

**Requirements**

- Off by default; visible running indicator; auto-stop after inactivity.
- HTTPS. A locally generated certificate will trigger a browser warning, so show the certificate fingerprint and instructions. Test this experience in Phase 0.
- Rate-limited pairing, expiring session tokens, device list with revoke, optional read-only session.
- Same validation and permissions as the phone app; no raw SQL access.
- Allow only private-network connections; no port forwarding.
- Android: foreground service with a persistent notification.
- The browser interface covers daily entry, editing, accounts, loans, categories, tags, reports, and PDF download. Cloud connection settings are changed only on the phone.
- Works only if the router lets devices see each other; some public and guest networks block this.
- iOS: assume it works only while the app is open and in the foreground.

**API (v1)**

| Method and path | Purpose |
|---|---|
| `POST /api/v1/pair` | Exchange pairing code for a session |
| `DELETE /api/v1/session` | Sign out |
| `GET /api/v1/books`, `/accounts`, `/categories`, `/tags` | Reference data |
| `GET /api/v1/transactions` | Paged, filtered list |
| `POST /api/v1/transactions` | Create (idempotency key required) |
| `PUT /api/v1/transactions/{id}` | Edit (version required; `409` on conflict) |
| `POST /api/v1/transactions/{id}/void` | Void |
| `GET /api/v1/reports/{type}` | Report data; browser renders the PDF |

Management endpoints for accounts, categories, tags, loans, and attachments follow the same pattern.

## 10. Database schema (core)

All IDs are UUID text. Times are ISO 8601 UTC; `txn_date` is the user's local date. Mutable tables also carry `created_at`, `updated_at`, `version`, and `deleted_at` (omitted below for brevity). Turn on `PRAGMA foreign_keys`.

```sql
CREATE TABLE sync_connection (  -- entered by the user; never synced or exported
  id TEXT PRIMARY KEY, name TEXT NOT NULL,
  provider TEXT NOT NULL CHECK (provider IN ('drive','firebase','lan')),
  config_json TEXT NOT NULL,     -- client ID, or API key, project ID, app ID
  secret_enc BLOB,               -- encrypted client secret and tokens
  last_verified_at TEXT, last_sync_at TEXT, last_error TEXT
);

CREATE TABLE book (
  id TEXT PRIMARY KEY, name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('personal','business')),
  group_name TEXT, currency TEXT NOT NULL,
  connection_id TEXT REFERENCES sync_connection(id)  -- NULL means local only
);

CREATE TABLE account (          -- money, loan, category and equity accounts
  id TEXT PRIMARY KEY, book_id TEXT NOT NULL REFERENCES book(id),
  parent_id TEXT REFERENCES account(id), name TEXT NOT NULL,
  payee_id TEXT REFERENCES payee(id),  -- set on customer and supplier due accounts
  class TEXT NOT NULL CHECK (class IN ('asset','liability','income','expense','equity')),
  subtype TEXT NOT NULL,        -- cash, bank, mobile, card, loan, category, due, opening
  allow_negative INTEGER NOT NULL DEFAULT 1, archived INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE payee (
  id TEXT PRIMARY KEY, book_id TEXT NOT NULL REFERENCES book(id),
  name TEXT NOT NULL, phone TEXT
);

CREATE TABLE txn (
  id TEXT PRIMARY KEY, book_id TEXT NOT NULL REFERENCES book(id),
  type TEXT NOT NULL CHECK (type IN
    ('opening','expense','income','transfer','loan','repayment','adjustment','refund')),
  txn_date TEXT NOT NULL, occurred_at TEXT NOT NULL,
  payee_id TEXT REFERENCES payee(id), memo TEXT,
  status TEXT NOT NULL DEFAULT 'posted' CHECK (status IN ('draft','pending','posted','rejected','void')),
  link_group_id TEXT, version INTEGER NOT NULL DEFAULT 1, deleted_at TEXT
);

CREATE TABLE txn_line (         -- what was bought or received (child records)
  id TEXT PRIMARY KEY, txn_id TEXT NOT NULL REFERENCES txn(id),
  position INTEGER NOT NULL, description TEXT,
  quantity_milli INTEGER, unit TEXT, unit_price_minor INTEGER,
  discount_minor INTEGER NOT NULL DEFAULT 0, tax_minor INTEGER NOT NULL DEFAULT 0,
  total_minor INTEGER NOT NULL,
  category_id TEXT REFERENCES account(id), note TEXT,
  refund_of_line_id TEXT REFERENCES txn_line(id)
);

CREATE TABLE entry (            -- how money moved
  id TEXT PRIMARY KEY, txn_id TEXT NOT NULL REFERENCES txn(id),
  account_id TEXT NOT NULL REFERENCES account(id),
  amount_minor INTEGER NOT NULL CHECK (amount_minor <> 0)  -- debit +, credit -
);

CREATE TABLE tag (
  id TEXT PRIMARY KEY, book_id TEXT NOT NULL REFERENCES book(id),
  name TEXT NOT NULL, UNIQUE (book_id, name)
);
CREATE TABLE txn_tag  (txn_id TEXT REFERENCES txn(id), tag_id TEXT REFERENCES tag(id),
  PRIMARY KEY (txn_id, tag_id));
CREATE TABLE line_tag (line_id TEXT REFERENCES txn_line(id), tag_id TEXT REFERENCES tag(id),
  PRIMARY KEY (line_id, tag_id));

CREATE TABLE loan (
  account_id TEXT PRIMARY KEY REFERENCES account(id),
  payee_id TEXT NOT NULL REFERENCES payee(id),
  principal_minor INTEGER NOT NULL, start_date TEXT NOT NULL, due_date TEXT,
  interest_type TEXT NOT NULL DEFAULT 'none', rate_bps INTEGER NOT NULL DEFAULT 0,
  schedule_json TEXT
);

CREATE TABLE attachment (
  id TEXT PRIMARY KEY, txn_id TEXT NOT NULL REFERENCES txn(id),
  path TEXT NOT NULL, mime TEXT NOT NULL, size_bytes INTEGER NOT NULL, sha256 TEXT NOT NULL
);

CREATE TABLE audit_event (
  id TEXT PRIMARY KEY, entity TEXT NOT NULL, entity_id TEXT NOT NULL,
  action TEXT NOT NULL, actor TEXT, device_id TEXT NOT NULL, at TEXT NOT NULL,
  before_json TEXT, after_json TEXT
);

CREATE TABLE outbox (
  op_id TEXT PRIMARY KEY, book_id TEXT NOT NULL, entity TEXT NOT NULL,
  entity_id TEXT NOT NULL, base_version INTEGER NOT NULL, hlc TEXT NOT NULL,
  format_version INTEGER NOT NULL DEFAULT 1,
  payload_json TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'queued',
  attempts INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE cheque (
  id TEXT PRIMARY KEY, book_id TEXT NOT NULL REFERENCES book(id),
  txn_id TEXT NOT NULL REFERENCES txn(id), bank_account_id TEXT REFERENCES account(id),
  direction TEXT NOT NULL CHECK (direction IN ('received','issued')),
  number TEXT, cheque_date TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending'
    CHECK (state IN ('pending','cleared','bounced','cancelled')),
  settle_txn_id TEXT REFERENCES txn(id)
);

CREATE TABLE cash_count (
  id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES account(id),
  counted_at TEXT NOT NULL, denominations_json TEXT NOT NULL,
  expected_minor INTEGER NOT NULL, counted_minor INTEGER NOT NULL,
  adjustment_txn_id TEXT REFERENCES txn(id)
);

CREATE INDEX ix_line_item ON txn_line(description, unit);
CREATE INDEX ix_txn_book_date ON txn(book_id, txn_date);
CREATE INDEX ix_entry_account ON entry(account_id);
CREATE INDEX ix_entry_txn ON entry(txn_id);
CREATE INDEX ix_line_txn ON txn_line(txn_id);
CREATE INDEX ix_line_category ON txn_line(category_id);

CREATE VIEW account_balance AS  -- show -balance for liability, income and equity
SELECT a.id AS account_id, COALESCE(SUM(e.amount_minor), 0) AS balance_minor
FROM account a
LEFT JOIN (SELECT en.account_id, en.amount_minor FROM entry en
           JOIN txn t ON t.id = en.txn_id
           WHERE t.status = 'posted' AND t.deleted_at IS NULL) e
  ON e.account_id = a.id
GROUP BY a.id;
```

The first migration also adds the remaining common columns. Budget, recurrence, member, conflict, sync cursor, and settings tables are added by migrations in their phases.

**Integrity check (must return no rows):**

```sql
SELECT txn_id FROM entry GROUP BY txn_id HAVING SUM(amount_minor) <> 0;
```

## 11. Security, quality, and engineering standards

**Security and privacy**

- App lock with PIN or biometrics; hide balances option.
- SQLCipher-encrypted database. The browser interface stores no financial data.
- No developer server receives user data.
- Keys and tokens in OS secure storage.
- Roles: owner, admin, contributor, viewer, report-only.
- No amounts, memos, account numbers, or tokens in logs or crash reports.
- Export and delete-account functions.

**Quality targets (verify with a 50,000-transaction test set)**

- Save under 300 ms; list scrolls smoothly; monthly report under 2 s.
- No committed data lost on crash or network failure.
- Accessible labels, contrast, keyboard use, and scalable text.

**Testing**

- Unit tests for every posting rule in section 5.
- Property tests: random create, edit, and void always keeps entries balanced.
- Migration tests from every released schema version.
- Two-device sync tests: offline edits, duplicates, out-of-order delivery, conflicts.
- Firebase rules tests on the emulator; end-to-end tests for main flows.

**Git workflow and CI**

- Protected `main`, short-lived branches, pull requests, conventional commits.
- CI runs type check, lint, tests, and builds; secret scanning on.
- Released migrations are never edited; add a new one.
- Developer test projects are entered through the same settings screen; none are committed. CI scans for leaked keys.

**Definition of done:** acceptance criteria met, tests pass, works offline, both languages translated, migration included, documentation updated.

## 12. Features and their phases

| Feature | What it must do | Phase |
|---|---|---|
| Sync format version | Older apps pause safely | 1 |
| Refunds and returns | Section 5.6 | 1 |
| Templates and one-tap repeat | Save and reuse common entries | 2 |
| Credit sales and due book | Per customer and supplier balance; share reminder by WhatsApp or SMS through the share sheet, sent by the user | 2 |
| Cheques | Section 5.6, with due reminders | 2 |
| Automatic backup | Section 8.6 | 2 |
| Price memory | While typing an item, show last price, date and payee for the same unit | 2 |
| Daily cash closing | Count by denomination; difference posts as a confirmed adjustment | 2 |
| Home screen widget | Quick add only; shows no balances; with app lock on, saves a draft until unlocked | 2 |
| Item price history | Chart per item and unit | 3 |
| Reconciliation | Match bank and wallet balances | 3 |
| Safe-to-spend forecast | Balance minus known dues | 3 |
| Monthly story | On-device sentences from fixed rules: spending changes and coming dues; no AI service | 3 |
| Phone-to-phone sync | Section 8.6 | 5 |
| Family and shop approvals | Member entries stay `pending`, outside balances, until an owner or admin accepts or rejects; editing an accepted entry needs approval again | 5, 7 |
| Shopping list | Turns into an itemized transaction | 9 |
| Receipt scan | OCR fills child lines for review | 9 |
| Paste SMS | Parse bank or wallet text for review | 9 |
| Voice entry | Bangla and English, reviewed before saving | 9 |
| Zakat estimate | Reviewed rules and clear disclaimer | 9 |

## 13. Development phases

Each phase ends with a working, tagged build.

### Phase 0: Proof of concept

- [ ] Monorepo, CI, decision records.
- [ ] Encrypted SQLite and migrations on Android.
- [ ] Phone server: HTTPS to a computer browser over Wi-Fi.
- [ ] Phone to phone: QR pairing with certificate pinning.
- [ ] Firebase started from settings read out of SQLite, with sign-in kept after restart.
- [ ] Drive device-flow authorization with a user-style project.
- [ ] Bangla PDF; wireframes.

**Exit:** each item has a working demo or a recorded alternative.

### Phase 1: Ledger core

- [ ] Schema, money math, posting engine.
- [ ] Books, accounts, categories, tags, payees.
- [ ] Child lines, transfers, cross-book transfers, refunds and returns.
- [ ] Edit, void, history, search, backup and restore file.
- [ ] `format_version` in sync records and backups.

**Exit:** integrity check clean after random edits; partial refunds net correctly; restore gives identical totals.

### Phase 2: Loans, business, and daily use

- [ ] Loans, repayment splits, credit purchases and sales.
- [ ] Customer and supplier due book with shareable reminders.
- [ ] Cheques.
- [ ] Attachments, recurring entries, reminders, CSV import, app lock.
- [ ] Automatic backup.
- [ ] Templates, price memory, daily cash closing, home screen widget.

**Exit:** loan, due, and cheque balances match hand-worked examples, including a bounce; a scheduled backup restores on another phone.

### Phase 3: Reports and planning

- [ ] Dashboard, charts, reports, due ageing, PDF and CSV.
- [ ] Budgets, forecast, item price history, reconciliation, monthly story.

**Exit:** report totals match the ledger in both languages.

### Phase 4: Phone server mode (first public beta)

- [ ] API, pairing, device management, browser interface.

**Exit:** core tasks work from a computer browser; unpaired devices are refused.

### Phase 5: Phone-to-phone sync and approvals

- [ ] Sync engine: outbox, conflict list, status, newer-format handling.
- [ ] QR pairing, certificate pinning, member roles.
- [ ] Approval queue.
- [ ] Receipt file transfer between phones.

**Exit:** two phones converge after offline edits with no internet; a member cannot post without approval when it is required.

### Phase 6: Connections and Google Drive sync

- [ ] Connection storage, setup wizard, QR transfer.
- [ ] Drive change files, snapshots, encryption, receipt files.

**Exit:** three phones edited offline converge to identical totals.

### Phase 7: Firebase sync and shared books

- [ ] Adapter, rules template, member approval, roles.
- [ ] Usage estimate, quota-exceeded handling.
- [ ] Entry approvals enforced by rules.

**Exit:** a test household's heavy day and a large import stay within free limits or pause safely; a viewer cannot write; unapproved accounts cannot read; a member cannot mark their own entry posted when approval is required.

### Phase 8: Version 1.0 release

- [ ] iOS build (including widget), store listings, privacy policy, security review.

**Exit:** section 14 passes.

### Phase 9: Extensions (after 1.0)

- [ ] Shopping list, receipt scan, paste SMS, voice entry, Zakat estimate.

**Exit:** each feature ships separately and nothing is saved without user review.

## 14. Acceptance criteria for version 1.0

1. Separate books for self, family, and business, each with cash, bank, and mobile banking accounts.
2. Cross-book transfers appear in both books and are edited or voided together.
3. A vegetable purchase with four child lines totals ৳740.00 and reduces Cash by exactly that.
4. Loan principal changes balances; only interest counts as income or expense.
5. Every transaction is editable with history.
6. Categories and tags filter without double counting.
7. Reports show charts and export PDF.
8. A fresh install makes no cloud connection and works fully.
9. A user can connect their own Drive or Firebase inside the app, and it persists after restart.
10. Sync creates no duplicates and silently loses no edits.
11. A paired computer browser uses the phone's data over the local network with no internet.
12. No cloud secret appears in the repository, app package, logs, or backup files.
13. Credit sales, refunds, and cheques follow section 5.6.
14. Automatic backups restore correctly.
15. Two phones sync over Wi-Fi with no cloud account.
16. Pending entries never affect balances.
17. Every feature works for a user with no billing account, and reaching a free limit loses no data.

## 15. Main risks

| Risk | Mitigation |
|---|---|
| Cloud setup is too hard for ordinary users | Wizard with screenshots, test button, QR transfer; local use and backup files need no setup |
| Google changes or restricts device-flow use | Verify in Phase 0; keep the provider adapter replaceable; backup files as fallback |
| Wrong Firebase rules expose data | Ship tested rules; connection test checks that unsigned access is refused |
| Phone server limits (certificate warning, iOS background) | Test in Phase 0; Android first |
| Phone lost with no sync | Backup reminders |
| Free allowances run out or change | Read only changes, pace uploads, queue safely; local use unaffected |
| Lost passphrase | Recovery key and clear warning |

## 16. References

Carried over from the previous draft; the product pages were not re-checked for this revision.

- [CashBook India](https://cashbook.in/)
- [CashBook Bangladesh](https://cashbook.com.bd/)
- [Riaz-Mahmud/cashbook](https://github.com/Riaz-Mahmud/cashbook)
- [Income Expense on Google Play](https://play.google.com/store/apps/details?id=incomeexpense.incomeexpense)
- [Happy Giraffe](https://happygiraffe.org/budgeting-app)
- [Bookipi Expense](https://bookipi.com/expense/)
- [Spendee](https://www.spendee.com/)
- [Money Pro for Windows](https://money.pro/windows/)

Platform facts checked for this revision:

- [Google Drive API scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)
- [Cloud Storage for Firebase plan requirement](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024)
- [Expo SQLite](https://docs.expo.dev/versions/v57.0.0/sdk/sqlite/)
- [Google device authorization flow](https://developers.google.cn/identity/protocols/oauth2/limited-input-device.md.txt)
- [Google app audience and testing expiry](https://support.google.com/cloud/answer/15549945)
- [Firestore free quota](https://cloud.google.com/firestore/quotas)
- [Drive API quotas and tiers](https://developers.google.com/workspace/drive/api/guides/quotas)
