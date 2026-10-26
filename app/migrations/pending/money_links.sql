-- WP 1.6: proteger a identidade de parcela e a referência única ao IOF.
CREATE TRIGGER purchase_total_covers_installments BEFORE UPDATE OF total_count ON installment_purchase
WHEN EXISTS (SELECT 1 FROM installment WHERE purchase_id = NEW.id AND number > NEW.total_count)
BEGIN
    SELECT RAISE(ABORT, 'Total menor que uma parcela existente.');
END;

CREATE UNIQUE INDEX transaction_iof_active ON [transaction](iof_of_id)
WHERE iof_of_id IS NOT NULL AND voided_at IS NULL;

-- Uma conciliação pertence à revisão dos itens, não apenas ao cabeçalho da fatura.
CREATE TRIGGER invoice_items_insert AFTER INSERT ON [transaction]
WHEN NEW.invoice_id IS NOT NULL
BEGIN
    UPDATE invoice SET reconciled_at = NULL, revision = revision + 1,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.invoice_id;
END;

CREATE TRIGGER invoice_items_update AFTER UPDATE OF invoice_id, amount_cents, kind,
    review_state, category_id, installment_id, reversal_of_id, iof_of_id, voided_at ON [transaction]
BEGIN
    UPDATE invoice SET reconciled_at = NULL, revision = revision + 1,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id IN(OLD.invoice_id, NEW.invoice_id);
END;
