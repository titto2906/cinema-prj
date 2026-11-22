# ---- Stage 1: build React ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install --no-audit --no-fund
COPY . .
RUN npm run build

# ---- Stage 2: Nginx phục vụ file tĩnh + proxy /api sang Backend (VM2) ----
FROM nginx:1.27-alpine
# Image nginx tự thay ${BACKEND_HOST} ${BACKEND_PORT} trong *.template khi container khởi động
ENV BACKEND_HOST=backend BACKEND_PORT=8000
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
