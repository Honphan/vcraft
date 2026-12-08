-- Enforce numeric bounds for every write, including direct SQL and future services.
-- Validate existing rows atomically; never rewrite historical prices or quantities.
BEGIN;

ALTER TABLE "artworks"
ADD CONSTRAINT "artworks_stock_quantity_nonnegative" CHECK ("stock_quantity" >= 0),
ADD CONSTRAINT "artworks_display_price_nonnegative" CHECK (
    "display_price" >= 0 AND "display_price" <> 'NaN'::numeric
);

ALTER TABLE "production_batches"
ADD CONSTRAINT "production_batches_quantity_positive" CHECK ("quantity" > 0);

ALTER TABLE "rfqs"
ADD CONSTRAINT "rfqs_quantity_positive" CHECK ("quantity" > 0);

ALTER TABLE "bids"
ADD CONSTRAINT "bids_offered_quantity_positive" CHECK ("offered_quantity" > 0),
ADD CONSTRAINT "bids_unit_price_nonnegative" CHECK (
    "unit_price" >= 0 AND "unit_price" <> 'NaN'::numeric
);

ALTER TABLE "order_allocations"
ADD CONSTRAINT "order_allocations_allocated_quantity_positive" CHECK ("allocated_quantity" > 0);

ALTER TABLE "orders"
ADD CONSTRAINT "orders_shipping_fee_nonnegative" CHECK (
    "shipping_fee" >= 0 AND "shipping_fee" <> 'NaN'::numeric
),
ADD CONSTRAINT "orders_total_amount_nonnegative" CHECK (
    "total_amount" >= 0 AND "total_amount" <> 'NaN'::numeric
);

ALTER TABLE "order_items"
ADD CONSTRAINT "order_items_quantity_positive" CHECK ("quantity" > 0),
ADD CONSTRAINT "order_items_unit_price_nonnegative" CHECK (
    "unit_price" >= 0 AND "unit_price" <> 'NaN'::numeric
),
ADD CONSTRAINT "order_items_line_total_nonnegative" CHECK (
    "line_total" >= 0 AND "line_total" <> 'NaN'::numeric
);

COMMIT;
