CREATE TABLE "order_refunds" (
    "id" UUID PRIMARY KEY,
    "order_id" UUID NOT NULL REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "requested_by" UUID NOT NULL,
    "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" VARCHAR(500) NOT NULL,
    "resolved_by" UUID,
    "resolved_at" TIMESTAMP(3),
    "rejection" VARCHAR(500),
    "reference" VARCHAR(160),
    "amount" DECIMAL(14,2),
    "goods_returned" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "refund_resolution" CHECK (
        ("resolved_at" IS NULL AND "resolved_by" IS NULL AND "rejection" IS NULL AND "reference" IS NULL AND "amount" IS NULL)
        OR ("resolved_at" IS NOT NULL AND "resolved_by" IS NOT NULL AND (
            ("rejection" IS NOT NULL AND "reference" IS NULL AND "amount" IS NULL)
            OR ("rejection" IS NULL AND "reference" IS NOT NULL AND "amount" IS NOT NULL AND "amount" > 0)
        ))
    )
);
CREATE UNIQUE INDEX "order_refunds_reference_key" ON "order_refunds"("reference");
CREATE UNIQUE INDEX "order_refunds_pending" ON "order_refunds"("order_id") WHERE "resolved_at" IS NULL;
CREATE INDEX "order_refunds_order_id_requested_at_idx" ON "order_refunds"("order_id", "requested_at");
