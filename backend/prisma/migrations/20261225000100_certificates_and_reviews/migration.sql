-- Chứng nhận chất lượng của xưởng, lý do từ chối xưởng và lý do hủy yêu cầu báo giá.
ALTER TABLE "workshops" ADD COLUMN "review_note" VARCHAR(500);
ALTER TABLE "rfqs" ADD COLUMN "cancel_reason" VARCHAR(500);

CREATE TABLE "workshop_certificates" (
    "id" UUID NOT NULL,
    "workshop_id" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "issuer" VARCHAR(200) NOT NULL,
    "issued_on" DATE,
    "image_key" VARCHAR(220),
    "image_url" TEXT,
    "verified_at" TIMESTAMP(3),
    "verified_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "workshop_certificates_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "workshop_certificates_image_key_key" ON "workshop_certificates"("image_key");
CREATE INDEX "workshop_certificates_workshop_id_idx" ON "workshop_certificates"("workshop_id");
ALTER TABLE "workshop_certificates" ADD CONSTRAINT "workshop_certificates_workshop_id_fkey"
    FOREIGN KEY ("workshop_id") REFERENCES "workshops"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "workshop_certificates" ADD CONSTRAINT "workshop_certificates_verified_by_id_fkey"
    FOREIGN KEY ("verified_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
