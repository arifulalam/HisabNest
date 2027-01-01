export const SCHEMA = `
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
`;

export const MIGRATION_2 = `
CREATE TABLE account_detail (
  account_id TEXT PRIMARY KEY REFERENCES account(id),
  provider TEXT NOT NULL DEFAULT '',  -- bank or mobile banking company
  number TEXT NOT NULL DEFAULT '',    -- account or mobile number
  kind TEXT NOT NULL DEFAULT ''       -- Savings, DPS, Personal, Agent...
);
UPDATE account SET subtype='bank' WHERE class='asset' AND name='Bank';
UPDATE account SET subtype='mobile' WHERE class='asset' AND name='bKash';
`;

export const RECENT_SQL = `SELECT t.id,t.type,t.txn_date AS date,c.name AS category,m.name AS account,l.total_minor AS amount,t.occurred_at AS at,m.id AS moneyId,c.id AS categoryId,NULL AS toId,0 AS fee
   FROM txn t JOIN txn_line l ON l.txn_id=t.id JOIN account c ON c.id=l.category_id
   JOIN entry e ON e.txn_id=t.id AND e.account_id<>c.id JOIN account m ON m.id=e.account_id
   WHERE t.status='posted' AND t.type IN ('expense','income')
UNION ALL
SELECT t.id,'transfer',t.txn_date,
  CASE WHEN f.total_minor IS NULL THEN 'Transfer' ELSE printf('Transfer (charge %.2f)', f.total_minor/100.0) END,
  s.name || ' → ' || d.name, de.amount_minor, t.occurred_at, s.id, NULL, d.id, COALESCE(f.total_minor,0)
FROM txn t
JOIN entry se ON se.txn_id=t.id AND se.amount_minor<0 JOIN account s ON s.id=se.account_id
JOIN entry de ON de.txn_id=t.id AND de.amount_minor>0 JOIN account d ON d.id=de.account_id AND d.class='asset'
LEFT JOIN txn_line f ON f.txn_id=t.id
WHERE t.type='transfer' AND t.status='posted'
ORDER BY date DESC, at DESC LIMIT 100`;
