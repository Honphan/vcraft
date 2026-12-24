-- Giữ URL cũ ngoài Prisma Client để quản trị viên có thể di chuyển ảnh.
ALTER TABLE production_step_images ADD COLUMN legacy_url TEXT;
UPDATE production_step_images
SET legacy_url = url, url = '/api/v1/trace/images/' || id::text
WHERE url NOT LIKE '/api/v1/trace/images/%';

ALTER TABLE rfqs ADD COLUMN legacy_reference_image_url TEXT;
UPDATE rfqs
SET legacy_reference_image_url = reference_image_url,
    reference_image_url = CASE WHEN reference_image_public_id IS NOT NULL
        THEN '/api/rfqs/' || id::text || '/reference-image' END
WHERE reference_image_url IS NOT NULL AND reference_image_url NOT LIKE '/api/rfqs/%';
