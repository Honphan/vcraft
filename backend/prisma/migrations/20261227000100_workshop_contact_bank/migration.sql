-- Mỗi xưởng tự khai số điện thoại và tài khoản nhận chuyển khoản.
-- Xưởng cũ để trống: chưa khai tài khoản thì khách chỉ đặt được đơn COD.
ALTER TABLE "workshops" ADD COLUMN "contact_phone" VARCHAR(30),
ADD COLUMN "bank_bin" VARCHAR(6),
ADD COLUMN "bank_account_number" VARCHAR(19),
ADD COLUMN "bank_account_holder" VARCHAR(100);

-- Ba trường tài khoản chỉ có nghĩa khi đi cùng nhau.
ALTER TABLE "workshops" ADD CONSTRAINT "workshops_bank_account_complete" CHECK (
  num_nonnulls("bank_bin", "bank_account_number", "bank_account_holder") IN (0, 3)
);
