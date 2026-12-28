CREATE TYPE "refund_status" AS ENUM (
    'PENDING_ADMIN',
    'AWAITING_WORKSHOP',
    'WORKSHOP_SUBMITTED',
    'REFUNDED',
    'REJECTED'
);

CREATE TYPE "refund_image_kind" AS ENUM (
    'BUYER_EVIDENCE',
    'WORKSHOP_PROOF'
);

ALTER TABLE "order_refunds"
    ADD COLUMN "status" "refund_status" NOT NULL DEFAULT 'PENDING_ADMIN',
    ADD COLUMN "bank_bin" VARCHAR(6),
    ADD COLUMN "bank_account_number" VARCHAR(19),
    ADD COLUMN "bank_account_holder" VARCHAR(100),
    ADD COLUMN "forwarded_by" UUID,
    ADD COLUMN "forwarded_at" TIMESTAMP(3),
    ADD COLUMN "admin_note" VARCHAR(500),
    ADD COLUMN "workshop_submitted_by" UUID,
    ADD COLUMN "workshop_submitted_at" TIMESTAMP(3),
    ADD COLUMN "workshop_note" VARCHAR(500);

UPDATE "order_refunds"
SET "status" = CASE
    WHEN "resolved_at" IS NOT NULL AND "rejection" IS NOT NULL THEN 'REJECTED'::"refund_status"
    WHEN "resolved_at" IS NOT NULL AND "rejection" IS NULL THEN 'REFUNDED'::"refund_status"
    ELSE 'PENDING_ADMIN'::"refund_status"
END;

ALTER TABLE "order_refunds" DROP CONSTRAINT "refund_resolution";

ALTER TABLE "order_refunds"
    ADD CONSTRAINT "order_refunds_forwarded_by_fkey"
        FOREIGN KEY ("forwarded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "order_refunds_workshop_submitted_by_fkey"
        FOREIGN KEY ("workshop_submitted_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "order_refunds_bank_account_complete" CHECK (
        ("bank_bin" IS NULL AND "bank_account_number" IS NULL AND "bank_account_holder" IS NULL)
        OR ("bank_bin" IS NOT NULL AND "bank_account_number" IS NOT NULL AND "bank_account_holder" IS NOT NULL)
    ),
    ADD CONSTRAINT "refund_resolution" CHECK (
        (
            "status" = 'PENDING_ADMIN'
            AND "forwarded_at" IS NULL AND "forwarded_by" IS NULL
            AND "workshop_submitted_at" IS NULL AND "workshop_submitted_by" IS NULL
            AND "resolved_at" IS NULL AND "resolved_by" IS NULL
            AND "rejection" IS NULL AND "reference" IS NULL AND "amount" IS NULL
        )
        OR (
            "status" = 'AWAITING_WORKSHOP'
            AND "forwarded_at" IS NOT NULL AND "forwarded_by" IS NOT NULL
            AND "workshop_submitted_at" IS NULL AND "workshop_submitted_by" IS NULL
            AND "resolved_at" IS NULL AND "resolved_by" IS NULL
            AND "rejection" IS NULL AND "reference" IS NULL AND "amount" IS NULL
        )
        OR (
            "status" = 'WORKSHOP_SUBMITTED'
            AND "forwarded_at" IS NOT NULL AND "forwarded_by" IS NOT NULL
            AND "workshop_submitted_at" IS NOT NULL AND "workshop_submitted_by" IS NOT NULL
            AND "resolved_at" IS NULL AND "resolved_by" IS NULL
            AND "rejection" IS NULL AND "reference" IS NOT NULL AND "amount" IS NULL
        )
        OR (
            "status" = 'REJECTED'
            AND "resolved_at" IS NOT NULL AND "resolved_by" IS NOT NULL
            AND "rejection" IS NOT NULL AND "reference" IS NULL AND "amount" IS NULL
        )
        OR (
            "status" = 'REFUNDED'
            AND "resolved_at" IS NOT NULL AND "resolved_by" IS NOT NULL
            AND "rejection" IS NULL AND "reference" IS NOT NULL AND "amount" IS NOT NULL AND "amount" > 0
        )
    );

CREATE INDEX "order_refunds_status_requested_at_idx" ON "order_refunds"("status", "requested_at");

CREATE TABLE "order_refund_images" (
    "id" UUID NOT NULL,
    "refund_id" UUID NOT NULL,
    "kind" "refund_image_kind" NOT NULL,
    "storage_key" VARCHAR(220) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "order_refund_images_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "order_refund_images_refund_id_fkey"
        FOREIGN KEY ("refund_id") REFERENCES "order_refunds"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "order_refund_images_storage_key_key" ON "order_refund_images"("storage_key");
CREATE INDEX "order_refund_images_refund_id_kind_idx" ON "order_refund_images"("refund_id", "kind");
