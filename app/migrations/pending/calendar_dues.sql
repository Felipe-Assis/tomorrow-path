CREATE TABLE fixed_bill (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 120),
    day_of_month INTEGER NOT NULL CHECK(day_of_month BETWEEN 1 AND 31),
    amount_cents INTEGER NOT NULL CHECK(amount_cents BETWEEN 0 AND 9007199254740991),
    category_id INTEGER REFERENCES category(id),
    active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0, 1)),
    created_on TEXT NOT NULL CHECK(length(created_on) = 10),
    deactivated_on TEXT CHECK(deactivated_on IS NULL OR length(deactivated_on) = 10),
    revision INTEGER NOT NULL DEFAULT 1 CHECK(revision >= 1)
);
CREATE TABLE fixed_bill_link (
    fixed_bill_id INTEGER NOT NULL REFERENCES fixed_bill(id),
    month TEXT NOT NULL CHECK(length(month) = 7),
    transaction_id INTEGER UNIQUE REFERENCES [transaction](id),
    PRIMARY KEY(fixed_bill_id, month)
);
