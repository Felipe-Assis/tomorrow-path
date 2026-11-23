-- Conta que não vence todo mês (IPVA, IPTU): months_count meses seguidos a partir de
-- first_month, repetindo todo ano. Os dois nulos = todo mês, como antes.
ALTER TABLE fixed_bill ADD COLUMN first_month TEXT CHECK (
    first_month IS NULL OR (first_month GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'
        AND substr(first_month, 6, 2) BETWEEN '01' AND '12'));
ALTER TABLE fixed_bill ADD COLUMN months_count INTEGER CHECK (
    (months_count IS NULL) = (first_month IS NULL)
    AND (months_count IS NULL
        OR (typeof(months_count) = 'integer' AND months_count BETWEEN 1 AND 12)));
