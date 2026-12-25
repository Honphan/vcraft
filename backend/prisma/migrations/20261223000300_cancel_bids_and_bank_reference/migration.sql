ALTER TABLE "orders" ADD COLUMN "payment_reference" VARCHAR(160);

UPDATE "bids" AS b SET status = 'CANCELLED', updated_at = CURRENT_TIMESTAMP
FROM "rfqs" AS r
WHERE r.id = b.rfq_id AND r.status = 'CANCELLED'
  AND b.status IN ('SUBMITTED', 'ACCEPTED');
