# 生态监测台

生态监测站记录野外样方数据，沿样线核对比对植被覆盖与物种分布。

界面使用 Vue 3 + Vite + TypeScript。业务数据由
`frontend/src/data/` 下的本地数据层提供：首次打开用示例数据播种，之后的登记、筛选与状态流转
结果都持久化在浏览器 `localStorage` 里，刷新或重开浏览器都还在。dev server 已关掉自动打开页面，
启动后按终端打印的地址手工打开。

## 目录结构

```text
.
├── frontend/                 Vue 3 + Vite + TypeScript 前端（唯一运行单元）
│   ├── desk.html / desk.js / profile.js / atlas.css  现场路线图册（多页入口，剖面懒加载）
│   ├── scripts/build-site.mjs 双发布装配（dist 旧根 + dist/ranger 分站 + deploy/ranger）
│   ├── scripts/serve-site.mjs 零依赖生产静态服务器（SPA 边界回退、根资源 404 如实返回）
│   ├── src/views/WorkbenchView.vue|tsx  全部模块共享工作台
│   ├── src/views/HandoffView.vue        路线交接单（同号双入口、来源隔离、单一确认）
│   ├── src/handoff/handoff.ts           交接单台账/播种/动作与幂等凭证
│   ├── src/domain/           每个模块独立数据计算与状态逻辑
│   ├── src/api/local-service.ts   本地数据服务：列表、筛选、动作流转、导出
│   ├── src/data/             模块元数据 / 示例数据 / localStorage 持久化
│   └── vite.config.ts        base 随 VITE_BASE 切换（/ 与 /ranger/）
├── .gitignore
├── Makefile                  make build / serve / test
└── docker-compose.yml
```

## 启动

```bash
cd frontend
npm ci
npm run dev
```

前端默认监听 `http://127.0.0.1:5173/`，dev server 不会自动打开浏览器，需要自己访问。

生产构建（同时装配旧根发布与 `/ranger/` 分站发布）：

```bash
cd frontend
npm run build        # = vue-tsc 类型检查 + scripts/build-site.mjs 双发布装配
```

构建产物布局：

```text
frontend/dist/                     站点根（任意静态服务器直接托管）
├── index.html / desk.html         旧根发布工作台与图册（base=/，旧书签继续可用）
├── assets/                        旧根发布构建资源（URL 为 /assets/...）
└── ranger/                       分站子路径发布（base=/ranger/）
    ├── index.html                 分站工作台   -> /ranger/
    ├── desk.html                  分站图册     -> /ranger/desk.html
    └── assets/                    仅分站构建资源（URL 全部为 /ranger/assets/...）

frontend/deploy/ranger/            分站独立部署目录：只含该站需要的构建资源
```

本地验收静态服务（零依赖 Node）：

```bash
cd frontend
npm run serve          # 托管 dist/，http://127.0.0.1:8000/ 与 http://127.0.0.1:8000/ranger/
npm run serve:deploy   # 托管 deploy/，验证分站独立部署下根 /assets 不发布（端口 8001）
# 也可以用 python3 -m http.server 8000 --directory frontend/dist
```

> 注意：不要再用单份 `vite build`（默认 base=/）的产物直接充当分站发布；
> `npm run build` 会分别以 `VITE_BASE=/`（`VITE_RELEASE_SOURCE=root`）和
> `VITE_BASE=/ranger/`（`VITE_RELEASE_SOURCE=ranger`）构建并装配，
> 保证分站 HTML 只引用 `/ranger/assets/...`，剖面 `profile-*.js` 仍是点击后才加载的独立 chunk。
> 开发模式 `npm run dev` 在默认 base=/ 下会把已装配的 `dist/ranger` 挂到 `/ranger/` 供验收。
> 容器部署见 `frontend/Dockerfile`（多阶段构建后用 `scripts/serve-site.mjs` 托管 `dist/`，监听 5173）。

## 分站迁移与旧书签兼容

- 分站入口：`http://<host>/ranger/`（工作台）与 `http://<host>/ranger/desk.html`（现场路线图册），
  验收浏览器为 1280×800 的 Chromium。
- 旧书签在切换期继续可用：`http://<host>/`（旧根工作台）、`http://<host>/desk.html`（旧根图册）。
  两套发布同源同站，交接台账存于 `localStorage` 键 `eco-monitor:route-handoffs:v1`，
  `/` 与 `/ranger/` 共享；跨标签页通过 `storage` 事件同步。
- 分站图册首屏即显示标题、交接单编号与「查看沿线剖面」按钮；剖面脚本（`profile` chunk）
  在点击后才动态加载，渲染原三段：北坡 116 至 238 米、山脊 238 至 351 米、东谷 351 至 127 米。
- 点击剖面后出现「带回路线交接单，回工作台办理」，链接形如
  `/ranger/?handoff=BL-LX-2026-001&version=v2&source=ranger&from=atlas`，
  工作台按原编号打开同一张路线交接单。

## 路线交接单：北岭班组同号双入口

场景固定单号 `BL-LX-2026-001`（北岭班组 · 北岭步道），台账首次打开时播种：

| 版本 | 来源入口 | 材料 | 初始状态 | 办理动作 |
| --- | --- | --- | --- | --- |
| v1 原路线版本 | 旧根发布 `/`（旧书签工作台/图册） | 原三段里程（116–238 / 238–351 / 351–127） | 已受理（2026-11-28 旧窗口） | 「核对原领用凭证」（幂等）、「结案原受理版本」 |
| v2 核验更正版 | 分站发布 `/ranger/`（分站图册携单） | 核验后校正里程（118–241 / 241–354 / 354–124），线位仍是北坡/山脊/东谷 | 已核验（北岭分站 2026-12-09） | 「重领核验更正版」→「确认办理更正版」 |

兼容约定在 `frontend/src/handoff/handoff.ts` 与 `HandoffView.vue` 双重落实：

1. 旧窗口只办理 `source=root` 的 v1（结案已受理原版本）；分站窗口只办理 `source=ranger` 的 v2（重领+确认）。
   构建期 `VITE_RELEASE_SOURCE` 决定按钮闸门，领域层动作再次校验来源，跨来源操作直接拒绝。
2. 每次确认的凭证只快照单一来源的一个版本材料，不存在「一键混签」，旧根与分站材料不会混在一次确认上。
3. 同一版本同一动作的凭证号固定（如 `VCH-BL-LX-2026-001-v1-受理`、`...-v2-确认`），
   重复「重做原领用」或重复提交只返回原凭证，两处入口不会产生两份确认。
4. 已交接旧书签切换后仍可凭原编号 `BL-LX-2026-001` 在工作台「路线交接单」页核对实际路线来源、
   各版本状态与完整凭证台账/时间线；页面底部列出四个切换期链接卡片供接班员实际打开。

领域不变量由 `frontend/tests/handoff.test.ts` 覆盖（`npm test`，共 11 个用例）。


## 业务模块

| 模块 | 目录 | 业务对象 | 主要字段 |
| --- | --- | --- | --- |
| 监测样地 | `plot` | 监测样地 | 样地编号、样地类型、所在区域 |
| 植被样方 | `quadrat` | 植被样方 | 样方编号、植被类型、盖度 |
| 土壤剖面 | `soil` | 土壤剖面 | 剖面编号、土层深度、土壤类型 |
| 水样记录 | `watersample` | 水样记录 | 采样点编号、pH值、溶解氧 |
| 空气质量 | `airquality` | 空气质量 | 监测站点、污染物、浓度值 |
| 动物观测 | `wildlife` | 动物观测 | 物种名称、个体数量、活动类型 |
| 物候记录 | `phenology` | 物候记录 | 物种名称、物候阶段、记录日期 |
| 冠层覆盖 | `canopy` | 冠层覆盖 | 观测点编号、覆盖类型、郁闭度 |
| 凋落物 | `litter` | 凋落物 | 收集器编号、干重、收集日期 |
| 根系采样 | `root` | 根系采样 | 采样深度、根生物量、采样日期 |
| 昆虫诱捕 | `insect` | 昆虫诱捕 | 诱捕器编号、诱捕方式、捕获数量 |
| 鸟类调查 | `bird` | 鸟类调查 | 调查样线、鸟种名称、遇见数量 |
| 两栖调查 | `amphibian` | 两栖调查 | 调查水体、物种名称、数量统计 |
| 栖息地评估 | `habitat` | 栖息地评估 | 评估区域、栖息地类型、质量等级 |
| 干扰记录 | `disturbance` | 干扰记录 | 干扰类型、影响面积、发生日期 |
| 恢复样地 | `restoration` | 恢复样地 | 恢复措施、实施年份、覆盖面积 |
| 碳储量 | `carbon` | 碳储量 | 碳库类型、碳密度、估算方法 |
| 年度汇总 | `summary` | 年度汇总 | 汇总年份、监测指标、汇总人员 |

## 约定

- 所有模块共享 `frontend/src/views/WorkbenchView.vue|tsx`，读写统一走
  `frontend/src/api/local-service.ts`。
- 字段、状态、动作与流转目标集中在 `frontend/src/data/modules.ts`；示例数据在
  `frontend/src/data/seed.ts`。
- 状态流转由 `local-service.ts` 统一落盘，模块级字段校验和动作规则在
  `frontend/src/domain/<模块>.ts`，共享页面不写业务判断。
- 想回到初始数据：清掉浏览器里 `eco-monitor:entries` 这一项，或调用 `resetModule(模块)`。
