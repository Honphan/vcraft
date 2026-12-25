ALTER TABLE "artworks"
ADD COLUMN "first_published_at" TIMESTAMP(3);

UPDATE "artworks"
SET "first_published_at" = "created_at"
WHERE "status" = 'PUBLISHED';
