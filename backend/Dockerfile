# syntax=docker/dockerfile:1

# ---------- base: Node + openssl (Prisma schema engine cần khi migrate) ----------
FROM node:24-slim AS base
WORKDIR /app
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

# ---------- build: cài đủ thư viện, sinh Prisma client, build NestJS ----------
# Image này còn đủ devDependencies (prisma CLI, tsx), nên service `migrate`
# trong docker-compose.app.yml dùng nó để chạy migrate + seed.
FROM base AS build
# prisma.config.ts đọc DATABASE_URL. Lúc build chỉ cần một giá trị giả để `prisma generate` chạy được.
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build
# tsconfig.json phải có trước `prisma generate`: Prisma dựa vào nó để sinh import đuôi `.js` (thiếu sẽ sinh `.ts`, Node không chạy được)
COPY package.json package-lock.json .npmrc prisma.config.ts tsconfig.json ./
COPY prisma ./prisma
# postinstall tự chạy `prisma generate`.
# --foreground-scripts: chạy script cài đặt lần lượt, tránh lỗi ETXTBSY của esbuild khi chạy song song
RUN npm ci --foreground-scripts
COPY . .
RUN npm run build

# ---------- prod-deps: bỏ devDependencies ----------
FROM build AS prod-deps
RUN npm prune --omit=dev

# ---------- runtime: image chạy API ----------
FROM node:24-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=prod-deps /app/package.json ./
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# Thư mục ảnh upload thuộc user node, để volume mount vào vẫn ghi được
RUN mkdir -p uploads private-uploads payment-receipts cloudinary-cleanup && chown node:node uploads private-uploads payment-receipts cloudinary-cleanup && chmod 700 private-uploads payment-receipts cloudinary-cleanup
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
