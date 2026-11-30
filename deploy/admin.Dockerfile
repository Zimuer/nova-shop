# 管理端镜像：node 构建静态资源 → nginx 托管 + 反向代理
FROM node:20-alpine AS build
WORKDIR /app
COPY admin/package.json admin/package-lock.json* ./
RUN npm ci --no-audit --no-fund 2>/dev/null || npm install --no-audit --no-fund
COPY admin/ ./
ARG VITE_API_BASE=""
ENV VITE_API_BASE=$VITE_API_BASE
RUN npm run build

# 固定版本：最新 nginx:alpine 在 CentOS 7 内核 3.10 上写 /run/nginx.pid 会失败
FROM nginx:1.27-alpine
COPY deploy/nginx/admin.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
