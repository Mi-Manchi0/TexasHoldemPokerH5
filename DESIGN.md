---
name: "Texas Holdem Poker H5"
description: "無鳞现场服务员使用的移动端运营界面，强调清晰状态、低误操作和克制质感。"
colors:
  ink: "#111111"
  ink-deep: "#050505"
  canvas: "#ffffff"
  page-soft: "#f7f7f8"
  surface-soft: "#fafafb"
  menu-paper: "#f8f8f7"
  success: "#135c43"
  danger: "#ba1e35"
  gold: "#d8c786"
  progress-gold: "#d7c078"
  badge-brown: "#70501f"
  focus-blue: "#002fa7"
typography:
  display:
    fontFamily: "'Helvetica Neue', Helvetica, Arial, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "clamp(48px, 13vw, 64px)"
    fontWeight: 900
    lineHeight: 0.9
    letterSpacing: "0"
  headline:
    fontFamily: "'Helvetica Neue', Helvetica, Arial, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "clamp(22px, 6.1vw, 30px)"
    fontWeight: 900
    lineHeight: 1
    letterSpacing: "0"
  title:
    fontFamily: "'Helvetica Neue', Helvetica, Arial, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "16px"
    fontWeight: 900
    lineHeight: 1.1
    letterSpacing: "0"
  body:
    fontFamily: "'Helvetica Neue', Helvetica, Arial, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "12px"
    fontWeight: 800
    lineHeight: 1.45
    letterSpacing: "0"
  label:
    fontFamily: "'Helvetica Neue', Helvetica, Arial, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "10px"
    fontWeight: 900
    lineHeight: 1.2
    letterSpacing: "0"
  input:
    fontFamily: "'Helvetica Neue', Helvetica, Arial, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "16px"
    fontWeight: 800
    lineHeight: 1.4
    letterSpacing: "0"
rounded:
  xs: "4px"
  sm: "6px"
  md: "8px"
  pill: "999px"
  circle: "50%"
spacing:
  xxs: "3px"
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  page-edge: "clamp(12px, 4vw, 20px)"
  page-edge-tight: "clamp(7px, 2.4vw, 11px)"
  page-gap: "clamp(9px, 3vw, 15px)"
  touch-size: "clamp(34px, 9.6vw, 42px)"
  tabbar-link-height: "clamp(48px, 12vw, 58px)"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.canvas}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "42px"
  button-secondary:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "34px"
  button-pill:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.canvas}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 10px"
    height: "28px"
  field-search:
    backgroundColor: "{colors.page-soft}"
    textColor: "{colors.ink}"
    typography: "{typography.input}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "42px"
  surface-card:
    backgroundColor: "{colors.surface-soft}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "12px"
  status-success:
    backgroundColor: "{colors.success}"
    textColor: "{colors.canvas}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 8px"
    height: "24px"
  status-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.canvas}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 8px"
    height: "24px"
  bottom-tab:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    height: "{spacing.tabbar-link-height}"
---

# Design System: Texas Holdem Poker H5

## 1. Overview

**Creative North Star: "吧台账本"**

这套界面像一册放在吧台旁、随时能被服务员翻开的运营账本：黑白底色建立确定性，少量墨绿、酒红和金色只在状态、进度和品牌辅助位出现。它不是管理驾驶舱，也不是赌场娱乐界面；它服务于营业现场的连续动作，帮助服务员在小屏幕上确认对象、读懂状态、减少误操作。

视觉系统的主语是“当前要处理的事情”。页面以固定移动端高度、底部 Tab、紧凑卡片、步骤条、时间线和底部结算栏组织信息。字体统一使用系统无衬线，靠 800-900 的重字重建立可扫读层级；圆角克制在 8px，只有标签、进度条和图标容器使用胶囊或圆形。

**Key Characteristics:**
- 高对比黑白基础，服务员在暗光或移动中也能快速读到关键文字。
- 8px 卡片圆角和 999px 胶囊标签并存，区分容器与状态控件。
- 状态色稀有且功能化：墨绿表示通过、完成、有效；酒红表示待处理、风险、驳回；金色表示桌位进度和品牌温度。
- 页面密度偏高，但每个操作区必须保持明确的门店、桌位、会员或工单上下文。
- 动效只服务状态反馈，常见时长 140-220ms，不做装饰性入场。

## 2. Colors

整体是克制的黑白运营界面，状态色只在服务流程需要判断的地方出现。

### Primary
- **墨黑主墨** (`ink`): 主按钮、激活标签、底部 Tab 激活态、关键图标和主要文字使用。它是系统的默认行动色，不是装饰色。
- **深墨标题** (`ink-deep`): 大标题、卡片标题和高优先级数字使用，和主墨接近但更沉，适合承担视觉锚点。

### Secondary
- **存续墨绿** (`success`): 已通过、已完成、有效、可继续等正向状态使用。它不应用作普通品牌装饰。
- **待审酒红** (`danger`): 待审核、驳回、错误、风险提醒和关键数量徽标使用。它必须配文字，不单独依赖颜色传达风险。
- **吧台金** (`gold` / `progress-gold`): 桌位进度、轻量选中背景和品牌温度使用。金色只做低面积辅助，不能变成大面积主题色。

### Tertiary
- **焦点蓝** (`focus-blue`): 键盘焦点轮廓的技术色。它只用于可访问性焦点，不参与品牌配色。
- **数量棕** (`badge-brown`): 购物车数量徽标的辅助色，只在需要和黑色主按钮分离的小面积徽标上使用。

### Neutral
- **白色画布** (`canvas`): 绝大多数页面、表单、弹层和底部导航的基础背景。
- **冷白底层** (`page-soft`): 根背景和输入底色，提供比纯白更柔和的层次。
- **雾白卡面** (`surface-soft`): 首页快捷卡、订单卡和会员卡的主表面色。
- **菜单纸面** (`menu-paper`): 点单区域的轻暖白，只在菜单工作流里作为局部纸面感。

### Named Rules
**The ≤10% Status Rule.** 墨绿、酒红和金色合计不应占据任一屏超过约 10% 的视觉面积；它们的稀缺性让状态更可信。

**The No Casino Rule.** 禁止把红、金、黑组合成赌场感。红是风险/待处理，金是进度/温度，黑是行动/结构。

## 3. Typography

**Display Font:** Helvetica Neue / system-ui stack  
**Body Font:** Helvetica Neue / system-ui stack  
**Label/Mono Font:** 无独立等宽字体；所有数据和标签继续使用同一系统无衬线。

**Character:** 字体系统是单一家族、高字重、零字距的移动端工具语言。它不追求编辑感，而追求扫读、确认和现场可靠性。

### Hierarchy
- **Display** (900, `clamp(48px, 13vw, 64px)`, 0.9): 只用于登录品牌字样，不进入日常操作页。
- **Headline** (900, `clamp(22px, 6.1vw, 30px)`, 1): 页面主标题、订单/工单概览标题使用。
- **Title** (900, `16px`, 1.1): 面板标题、步骤标题、卡片主标题使用。
- **Body** (800, `12px`, 1.45): 卡片描述、订单明细、消息正文使用。长正文应保持 65-75ch 内，移动端卡片文本优先截断或换行。
- **Label** (900, `9-11px`, 1.2): 状态标签、字段名、英文辅助词和小型元数据使用。允许大写英文，但不要加字距。
- **Input** (800, `16px`, 1.4): 所有输入控件至少 16px，避免移动浏览器自动放大。

### Named Rules
**The Heavy Means Useful Rule.** 900 字重只给对象名、金额、状态和主操作；不要把所有辅助说明都加粗到同等优先级。

**The No Tracking Rule.** 新增标签和标题的 `letter-spacing` 必须保持 `0`。现有少数大字距英文可以逐步收敛，不能扩展成新模式。

## 4. Elevation

系统使用混合层次：普通页面靠白色/冷白色分层，卡片用很轻的阴影和 1px 细边界，弹层和底部栏使用更高的阴影与背景模糊。阴影服务于触控层级，不服务装饰。

### Shadow Vocabulary
- **Card Lift** (`0 12px 24px rgba(17, 17, 17, 0.042), inset 0 1px 0 rgba(255, 255, 255, 0.9)`): 常规列表卡、设置项、消息卡使用。
- **Panel Lift** (`0 14px 28px rgba(17, 17, 17, 0.052), inset 0 1px 0 rgba(255, 255, 255, 0.94)`): 表单面板、步骤面板和浮动票据使用。
- **Modal Lift** (`0 22px 52px rgba(17, 17, 17, 0.22)`): 弹层、扫码面板和关键确认层使用。
- **Bottom Bar Lift** (`0 -10px 24px rgba(17, 17, 17, 0.045)`): 底部导航、底部购物车栏使用。

### Named Rules
**The Functional Lift Rule.** 阴影只表达层级、浮动、弹层或可操作状态。普通内容不要为了“高级感”叠加更深阴影。

**The Blur With Purpose Rule.** `backdrop-filter` 只允许用于底部栏、浮层、对话框和需要压住背景的操作面板；不要把所有卡片都做成装饰性玻璃。

## 5. Components

### Buttons
- **Shape:** 默认轻弧矩形 (8px)。筛选、状态和小型文本按钮可使用胶囊 (999px)。图标按钮使用圆形 (50%)。
- **Primary:** 墨黑背景 (`ink`) + 白字 (`canvas`)，高度 42-48px，字重 900，通常配 14-18px 图标。
- **Hover / Focus:** 移动端以 active/disabled 为主；键盘焦点使用 `1px rgba(0, 47, 167, 0.34)` 外轮廓。桌面 hover 不应改变布局尺寸。
- **Secondary / Ghost:** 白色或透明背景、墨黑文字、8px 圆角；用于返回、刷新、重新选择、查看详情等低风险动作。

### Chips
- **Style:** 999px 胶囊，10-11px 高字重标签。默认灰底黑字，激活态黑底白字。
- **State:** 成功态使用墨绿底白字，风险态使用酒红底白字，弱状态使用浅灰底深灰字。状态标签必须配文本。

### Cards / Containers
- **Corner Style:** 默认 8px，禁止新增长到 24px 以上的卡片圆角。
- **Background:** 以白色和雾白卡面为主；可用轻透明白色覆盖移动端背景。
- **Shadow Strategy:** 常规卡片使用 Card Lift；可点卡片和面板使用 Panel Lift；普通信息分组可以只用边界和背景。
- **Border:** 1px 黑色低透明边界为默认。不要新建大于 1px 的彩色侧边条作为状态表达。
- **Internal Padding:** 小卡 8-12px，面板 12-16px，首页大卡最多 16px。

### Inputs / Fields
- **Style:** 输入高度不低于 42px，文本 16px，8px 圆角，浅灰或白色背景，1px 低透明边框。
- **Focus:** 边框加深或使用全局焦点轮廓。焦点不能只靠阴影表达。
- **Error / Disabled:** 错误使用酒红文字和明确错误文案；禁用态降低透明度但保留可读文字。

### Navigation
- **Style:** 底部 Tab 固定在底部，白色 96% 背景、顶部细边界、轻阴影和 18px 背景模糊。Tab 主标签 14px/900，副标签 9px/900。
- **Active State:** 激活态文字变墨黑并增加 18px x 2px 黑色短横线。不要使用大面积彩色导航背景。
- **Mobile Treatment:** 页面底部必须为 Tab 和安全区预留空间；键盘打开时隐藏底部导航和浮动操作条。

### Step Flows
- **Style:** 步骤块使用数字圆点、8px 面板、明确 active/complete/locked 状态。当前步骤用黑色，完成步骤用墨绿，锁定步骤用浅灰。
- **Behavior:** 步骤推进必须保持当前会员、菜品、数量或工单状态可见，避免用户在提交前失去上下文。

### Timeline / Orders
- **Style:** 订单和工单使用时间线、状态点、卡片详情和状态标签组合。状态必须同时有色彩、文本和位置。
- **Future Rule:** 不要继续扩展 4px 彩色侧边条；新设计应优先使用状态点、完整边界色、标签或图标来表达状态。

### Dialogs / Sheets
- **Style:** 对话框使用白色面板、8px 圆角、Modal Lift、背景遮罩和明确关闭按钮。底部 Sheet 顶部可保留 8px 8px 0 0 圆角。
- **Behavior:** 关键操作对话框必须有取消和确认两个清楚动作；扫码、结算、退菜、审核等流程不能只靠点击遮罩退出。

## 6. Do's and Don'ts

### Do:
- **Do** 保持黑白为主，墨绿、酒红、金色只用于状态、进度和少量品牌辅助。
- **Do** 在每个提交动作附近展示门店、桌位、会员、订单或工单上下文。
- **Do** 使用 8px 作为默认卡片、输入、面板和按钮圆角。
- **Do** 让状态同时通过文字、颜色和位置表达，尤其是待审核、已通过、已驳回、已完成。
- **Do** 给输入控件保持 16px 字号，给常用触控目标保持约 42px 以上高度。
- **Do** 把失败、空状态和权限受限写成下一步动作，而不只是“暂无数据”。

### Don't:
- **Don't** 做成“通用企业后台”或“密集的公司管理系统”；页面应服务现场动作，不服务管理报表感。
- **Don't** 做成“装饰性的赌场主题 App”；禁止扑克牌/筹码/霓虹赌桌符号化装饰。
- **Don't** 新增大于 1px 的彩色 `border-left` / `border-right` 作为卡片状态条。
- **Don't** 新增 `repeating-linear-gradient(...)` 条纹背景；已有纹理视为历史样式，触及时优先收敛。
- **Don't** 使用渐变文字、过度玻璃拟态、超大圆角卡片或宽模糊阴影来制造“高级感”。
- **Don't** 只靠颜色表达审核、错误、支付、退菜等关键状态。
