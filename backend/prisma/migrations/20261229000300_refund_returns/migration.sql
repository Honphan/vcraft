CREATE TABLE "refund_returns" (
  "id" UUID PRIMARY KEY,
  "refund_id" UUID NOT NULL REFERENCES "order_refunds"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "reference" VARCHAR(160) NOT NULL,
  "note" VARCHAR(500),
  "goods_returned" BOOLEAN NOT NULL,
  "submitted_by" UUID NOT NULL,
  "submitted_at" TIMESTAMP(3) NOT NULL,
  "returned_by" UUID NOT NULL,
  "returned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reason" VARCHAR(500) NOT NULL
);
CREATE INDEX "refund_returns_refund_id_returned_at_idx" ON "refund_returns"("refund_id", "returned_at");
ALTER TABLE "order_refund_images" ADD COLUMN "return_id" UUID
  REFERENCES "refund_returns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
