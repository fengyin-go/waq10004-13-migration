# 分站部署目录（/ranger/）

本目录 `deploy/ranger/` 是**北岭分站专用的生产构建资源**，由 `frontend/scripts/build-site.mjs`
在 `npm run build` 时生成，只包含分站发布所需的文件：

```text
deploy/ranger/
├── index.html          分站工作台（资源引用前缀 /ranger/assets/...）
├── desk.html           分站现场路线图册（/ranger/desk.html）
└── assets/             app / desk / handoff / profile 等构建产物
```

它与旧根发布（`frontend/dist/` 根目录的 `index.html`、`desk.html`、`assets/`）是两套独立构建，
通过构建期 `VITE_BASE=/ranger/` 与 `VITE_RELEASE_SOURCE=ranger` 区分；
分站 HTML/JS 中不存在对未发布根路径 `/assets/...` 的引用。

## 推荐拓扑一：同一站点根共存（切换期，旧书签保留）

直接托管 `frontend/dist/` 作为站点根，旧根发布与分站子路径同源共存：

```bash
cd frontend
npm run serve                 # node scripts/serve-site.mjs --root dist --port 8000
# 或：python3 -m http.server 8000 --directory dist
```

- `http://host/`、`http://host/desk.html` —— 旧根发布（旧书签）
- `http://host/ranger/`、`http://host/ranger/desk.html` —— 分站发布

## 推荐拓扑二：分站独立部署，网关映射 /ranger/

把 `deploy/ranger/` 放到分站服务器，由网关把 `/ranger/` 映射到该目录；
此时站点根下没有任何根级静态资源，`/assets/...` 不会发布。

Nginx 示例：

```nginx
server {
    listen 80;
    server_name ranger.example.cn;

    # /ranger/  ->  deploy/ranger/
    location /ranger/ {
        alias /srv/eco-ranger/deploy/ranger/;
        index index.html;
        try_files $uri $uri/ /ranger/index.html;
    }

    # 根路径不发布任何静态资源（旧根发布仍由中心站点 / 提供，旧书签指向中心站点）
    location / {
        return 404;
    }
}
```

本地验证该拓扑：

```bash
cd frontend
npm run serve:deploy          # 托管 deploy/，http://127.0.0.1:8001/ranger/desk.html
# http://127.0.0.1:8001/assets/<任意分站哈希>.js 应为 404
```

> 路线交接单台账保存在浏览器 localStorage（键 `eco-monitor:route-handoffs:v1`）。
> 拓扑一同源的 `/` 与 `/ranger/` 共享台账；拓扑二与中心旧根不同源时，
> 两端各自按同一份确定性播种数据运行，领域层的来源隔离与凭证幂等仍保证不会重复确认。
