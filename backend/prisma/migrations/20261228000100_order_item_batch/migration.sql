-- AlterTable
ALTER TABLE "order_items" ADD COLUMN "batch_id" UUID;

-- CreateIndex
CREATE INDEX "order_items_batch_id_idx" ON "order_items"("batch_id");

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "production_batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
