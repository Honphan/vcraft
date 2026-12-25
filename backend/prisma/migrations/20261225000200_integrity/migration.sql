-- Dừng nếu đang có mã giao dịch trùng: cần người đối soát, không tự sửa dữ liệu tiền.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "orders" WHERE "payment_reference" IS NOT NULL
    GROUP BY "payment_reference" HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Có nhiều đơn dùng chung payment_reference. Đối soát và sửa các đơn này rồi chạy lại migration.';
  END IF;
END $$;
CREATE UNIQUE INDEX "orders_payment_reference_key" ON "orders"("payment_reference");

-- Không cho xóa tranh đã có lô, để mã QR đã in luôn mở được.
ALTER TABLE "production_batches" DROP CONSTRAINT "production_batches_artwork_id_fkey";
ALTER TABLE "production_batches" ADD CONSTRAINT "production_batches_artwork_id_fkey"
    FOREIGN KEY ("artwork_id") REFERENCES "artworks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "order_refunds" ADD CONSTRAINT "order_refunds_requested_by_fkey"
    FOREIGN KEY ("requested_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "order_refunds" ADD CONSTRAINT "order_refunds_resolved_by_fkey"
    FOREIGN KEY ("resolved_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
