# syntax=docker/dockerfile:1

# ---------- build: build React bằng Vite ----------
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
# --foreground-scripts: chạy script cài đặt lần lượt, tránh lỗi ETXTBSY của esbuild khi chạy song song
RUN npm ci --foreground-scripts
COPY . .
RUN npm run build

# ---------- runtime: nginx phục vụ file tĩnh và chuyển /api, /uploads sang backend ----------
FROM nginx:1.27-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY security-headers.conf /etc/nginx/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
