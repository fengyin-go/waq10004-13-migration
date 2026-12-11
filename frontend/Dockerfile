# 生态监测台生产镜像：
# 一次构建装配两套发布到同一个站点根：
#   dist/                旧根发布（/ 工作台、/desk.html 旧书签）
#   dist/ranger/         分站子路径发布（/ranger/ 工作台与图册）
# 运行时用零依赖 Node 静态服务器托管 dist/，保留旧书签并提供 /ranger/ 分站入口。

FROM node:20-alpine AS build
WORKDIR /srv/web

# 先拷依赖清单，充分利用层缓存
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# 拷贝源码并执行完整发布装配（vue-tsc 类型检查 + 根发布构建 + /ranger/ 分站构建）
COPY . .
RUN npm run build

FROM node:20-alpine AS runtime
WORKDIR /srv/web
ENV NODE_ENV=production

# 仅拷贝运行所需的装配产物与静态服务器脚本
COPY --from=build /srv/web/dist ./dist
COPY --from=build /srv/web/scripts/serve-site.mjs ./scripts/serve-site.mjs

EXPOSE 5173
# 站点根为 dist：/ 与 /desk.html 是旧根发布；/ranger/ 与 /ranger/desk.html 是分站发布。
CMD ["node", "scripts/serve-site.mjs", "--root", "dist", "--port", "5173", "--host", "0.0.0.0"]
