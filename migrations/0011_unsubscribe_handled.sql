-- Lets the store record when an opt-out has been applied to its WhatsApp/email lists.
ALTER TABLE marketing_unsubscribes ADD COLUMN handled_at TEXT;
