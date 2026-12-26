-- Ảnh bìa của bài tin. Bài cũ để trống, trang tin dùng ảnh minh hoạ mặc định.
ALTER TABLE "news_posts" ADD COLUMN "cover_url" TEXT,
ADD COLUMN "cover_public_id" VARCHAR(220);
