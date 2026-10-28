-- X-13: vínculos antigos mantêm 100%; soma entre metas é validada na transação.
ALTER TABLE goal_link ADD COLUMN fraction TEXT NOT NULL DEFAULT '1'
    CHECK (typeof(fraction)='text' AND length(fraction) BETWEEN 1 AND 8
        AND fraction NOT GLOB '*[^0-9.]*'
        AND CAST(fraction AS NUMERIC)>0 AND CAST(fraction AS NUMERIC)<=1);
DROP INDEX goal_investment_primary;
CREATE INDEX goal_investment_allocations ON goal_link(account_id,asset_id)
    WHERE kind='investimento' AND role='progresso';
