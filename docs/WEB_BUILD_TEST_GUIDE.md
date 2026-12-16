# Texas Holdem Poker H5 网页打包与测试说明

文档日期：2026-12-16  
适用范围：基础网页包（Vite `dist`），不包含 Android APK

## 1. 交付结论

当前代码已通过 TypeScript 类型检查和 Vite 生产构建，可以转移到其他环境生成基础网页包。网页包不需要 Java、Android SDK 或 Gradle；Gradle 只用于 Android APK。

正式发布前必须在目标环境确认 `.env.production` 的接口地址，并完成本文第 7 节的人工回归。构建产物是 `dist` 目录的内容，不应把 `android` 目录或 `artifacts` 中的 APK 放进网页发布包。

## 2. 本次改动总览

### 2.1 视觉系统与 PWA 外观

- 新增 `src/styles/theme.css`，统一深色翡翠主题、语义色、圆角、阴影、安全区和触控尺寸变量。
- `src/style.css` 大范围改为使用主题变量，统一首页、点单、订单、我的、积分、存酒、消息、设置等页面的卡片、按钮、输入框和弹层样式。
- `src/main.ts` 引入新主题文件。
- `DESIGN.md` 更新页面布局、颜色、字体、按钮、卡片、列表、动效及使用规范。
- `index.html` 与 `public/manifest.webmanifest` 将浏览器/PWA 主题色改为 `#07110e`，启用深色配色和沉浸式状态栏。
- 网页 Logo 素材仍使用项目原有黑色几何标识：`favicon.*`、`apple-touch-icon.png`、`pwa-icon-192.png`、`pwa-icon-512.png` 和 `pwa-icon.svg`。本次验证确认这些文件被原样复制到 `dist`。

### 2.2 导航与页面动效

- `src/components/AppTabBar.vue` 增加四个 Lucide 图标、活动胶囊指示器、弹簧移动动画、窗口尺寸重新测量和“减少动态效果”兼容。
- `src/layouts/MainLayout.vue` 根据一级路由顺序计算前进/后退方向，为页面切换提供方向类。
- `src/views/HomeView.vue` 在首页顶部增加消息与设置快捷入口。

### 2.3 通用底部抽屉

- 新增 `src/hooks/useBottomSheet.ts`，提供打开/关闭弹簧动画、背景滚动锁定、下拉关闭、快速甩动关闭、向上拖动阻尼、忙碌状态回弹及减少动态效果兼容。
- `src/components/TableSeatPicker.vue`、`src/views/HomeView.vue`、`src/views/MenuView.vue` 和 `src/views/PointsDepositView.vue` 接入通用抽屉，并补充拖动把手和 Teleport/Transition。
- 涉及的弹层包括选桌选座、机构选择、营业结算、点单结账和积分提取工单明细。

### 2.4 扫码与赛事遥控页

- `src/components/QrScanSheet.vue` 改为与深色翡翠主题一致的玻璃质感、扫码框、状态文字和操作按钮样式；扫码业务逻辑未改变。
- `src/views/TournamentRemoteView.vue` 重构页面视觉：深色渐变背景、品牌标识、玻璃卡片、计时器、盲注进度、状态标签、成员列表、模式/方案控件及幸运手牌样式；本次差异集中在样式区，赛事业务逻辑未改变。

### 2.5 仓库内其他现有差异

- Android 配置中存在 `compileSdkVersion 34`、`buildToolsVersion 34.0.0` 和相关兼容开关调整。
- `artifacts/texas-holdem-poker-debug.apk` 已更新，并存在日期版 Debug APK。
- 上述 Android/APK 文件不参与本次基础网页包构建，也不影响 `npm run build`。

## 3. 推荐构建环境

本次验证环境：

- Node.js：20.19.5
- npm：10.8.2
- 构建命令：`npm run build`
- 构建脚本实际执行：`vue-tsc -b && vite build`

推荐在目标环境使用 Node.js 20 LTS。首次或干净环境优先使用 `npm ci`，保证依赖按 `package-lock.json` 安装。

## 4. 生产配置确认

当前 `.env.production`：

```dotenv
VITE_API_BASE_URL=https://api.wulin.uno
VITE_API_PREFIX=
VITE_SOCKET_URL=https://api.wulin.uno
VITE_OSS_BASE_URL=https://api.wulin.uno/oss
```

打包前确认：

1. API、Socket 和 OSS 域名属于目标环境。
2. 页面使用 HTTPS 时，接口和 WebSocket 也必须使用 HTTPS/WSS，避免混合内容拦截。
3. 目标接口已允许网页部署域名的 CORS 请求。
4. 当前 Vite 使用默认根路径 `/`，Manifest 的 `start_url` 和 `scope` 也为 `/`。如果部署到子目录，必须先统一调整 Vite `base`、Manifest 路径及图标引用，再构建。

## 5. 目标环境打包步骤

1. 将完整源码复制或检出到目标环境。
2. 检查并按目标环境修改 `.env.production`。
3. 安装依赖：

   ```bash
   npm ci
   ```

4. 执行生产构建：

   ```bash
   npm run build
   ```

5. 确认命令退出码为 0，并检查 `dist/index.html`、`dist/assets`、`dist/manifest.webmanifest` 和各 Logo 文件存在。
6. 仅发布 `dist` 目录内的文件。若需要压缩包，应压缩 `dist` 的内容，使解压后的站点根目录直接包含 `index.html`。
7. 用静态服务器启动 `dist` 并完成第 7 节测试，不能直接双击 `index.html` 代替服务器测试。

## 6. Web 服务器要求

项目使用 Vue Router history 路由。服务器必须把不存在的前端路由回退到 `index.html`，否则刷新 `/menu`、`/orders`、`/tournament-remote` 等地址会返回 404。

Nginx 示例：

```nginx
location / {
    try_files $uri $uri/ /index.html;
}
```

缓存建议：

- `index.html` 和 `manifest.webmanifest` 使用不缓存或短缓存。
- `assets` 中带哈希的 JS/CSS/图片使用长期缓存并标记 `immutable`。
- `favicon`、PWA 图标更新后应刷新 CDN/浏览器缓存；如终端仍显示旧图标，先清除站点数据并删除旧的主屏幕快捷方式后重装。

## 7. 最终测试清单

### 7.1 自动验证结果

| 项目 | 结果 | 说明 |
| --- | --- | --- |
| TypeScript 类型检查 | 通过 | `vue-tsc -b`，由 `npm run build` 执行 |
| Vite 生产构建 | 通过 | 5086 个模块完成转换，退出码 0 |
| 构建产物 | 通过 | 14 个文件，总计约 1.35 MB |
| 本地首页 | 通过 | `/` 返回 HTTP 200 |
| History 路由 | 通过 | `/menu` 回退到页面入口并返回 HTTP 200 |
| PWA Manifest | 通过 | `/manifest.webmanifest` 返回 HTTP 200 |
| Logo 静态资源 | 通过 | favicon、180/192/512 图标请求均正常 |
| Logo 文件一致性 | 通过 | 7 个 Logo/Manifest 文件的 `public` 与 `dist` SHA-256 完全一致 |

### 7.2 Logo 与 PWA

- [ ] 浏览器标签页显示原始黑色几何 Logo，不是默认框架图标。
- [ ] iOS 添加到主屏幕后图标、名称和启动背景正确。
- [ ] Android/Chrome 安装 PWA 后 192 和 512 图标正确。
- [ ] 状态栏、浏览器主题色和启动背景为 `#07110e`。
- [ ] 清除旧站点缓存后再次安装，确认没有命中历史图标缓存。

### 7.3 登录、首页与一级导航

- [ ] 登录、退出及登录失效跳转正常。
- [ ] 首页消息和设置快捷入口可进入对应页面。
- [ ] 無鳞、点单、订单、我的四个底部入口均可切换。
- [ ] 活动胶囊指示器位置正确，连续快速切换无错位。
- [ ] 页面前进/后退方向符合入口顺序；横竖屏切换后指示器重新定位。
- [ ] 系统启用“减少动态效果”后可直接切换，无持续弹簧动画。

### 7.4 底部抽屉与触控

- [ ] 选桌选座、机构选择、营业结算、点单结账和积分提取明细均能正常打开/关闭。
- [ ] 点击遮罩关闭行为符合业务限制。
- [ ] 从把手或标题区域下拉超过约三分之一高度时关闭；轻微拖动会回弹。
- [ ] 快速向下甩动可关闭；向上拖动有阻尼且不会越界。
- [ ] 拖动按钮、输入框、选择框时不会误触关闭。
- [ ] 抽屉打开时背景页面不滚动；关闭后滚动恢复。
- [ ] 输入法弹出/收起后抽屉与底部安全区没有遮挡。

### 7.5 主要业务回归

- [ ] 机构与门店切换、桌台/座位选择正常。
- [ ] 点单、购物车、结账和取消流程正常。
- [ ] 订单列表、筛选、详情与状态显示正常。
- [ ] 积分充值/提取预览、提交及工单明细正常。
- [ ] 存酒相关查询与操作正常。
- [ ] 扫码页摄像头授权、识别、相册选择、关闭及错误提示正常。
- [ ] 赛事遥控页连接、计时、盲注、成员、模式、方案和幸运手牌操作正常。
- [ ] 消息未读数与 Socket 连接在目标网络中正常。

### 7.6 兼容性与视觉

- [ ] iOS Safari、Android Chrome 和桌面 Chrome 至少各测试一轮。
- [ ] 360 px 左右窄屏、常规手机、大屏手机和横屏无横向溢出。
- [ ] 刘海屏安全区、底部 Home Indicator 和固定导航不遮挡内容。
- [ ] 深色主题文字对比度足够；危险、成功、禁用状态可区分。
- [ ] 长用户名、长桌台名、长赛事名称不会破坏布局。

## 8. 已知构建警告

以下警告未阻断本次构建，但建议后续治理：

1. `src/services/basis/basis.ts` 中部分自动生成的 `/*#__PURE__*/` 注释位置无法被 Rolldown 识别；构建会忽略这些注释。
2. `@f_anaan/ytt` 依赖包含直接 `eval`，构建工具给出安全与压缩兼容性提示。
3. 主 JS 文件约 1.01 MB，gzip 后约 266 KB，超过 500 KB 分块提示阈值；可后续按路由做动态导入和代码分包。
4. 项目当前没有 `test` 或 `lint` 脚本，因此本次自动验证仅覆盖类型检查、生产构建、静态资源和 HTTP 冒烟测试，业务行为仍需按第 7 节人工回归。

## 9. 发布验收标准

满足以下条件后可发布：

- `npm run build` 在目标环境退出码为 0。
- 生产接口、Socket、OSS 地址已复核。
- Logo/PWA、登录、一级导航、底部抽屉和核心业务流程通过人工测试。
- 服务器已配置 history 路由回退，直接访问和刷新所有主要路由不返回 404。
- 浏览器控制台没有阻断业务的错误，接口不存在持续 4xx/5xx 或 CORS/混合内容错误。
- 最终发布目录只包含本次生成的 `dist` 内容，并保留上一个可回滚版本。

