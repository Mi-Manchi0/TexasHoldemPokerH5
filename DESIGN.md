---
name: "Texas Holdem Poker H5"
description: "無鳞现场服务员的移动端运营界面：暗色无边框、列表优先、圆形图标按钮、白色激活胶囊与悬浮图标 Dock。"
colors:
  ink: "#f2faf6"
  ink-deep: "#ffffff"
  ink-soft: "#9bb5aa"
  ink-faint: "#618074"
  canvas: "#07110e"
  canvas-deep: "#040908"
  surface: "#0e1c18"
  surface-strong: "#12241f"
  surface-2: "#162b25"
  surface-3: "#1c3830"
  active: "#7df2ba"
  active-ink: "#04160f"
  success: "#7df2ba"
  danger: "#ff6b7a"
  warning: "#f0c674"
  divider: "rgba(190,255,225,0.09)"
  accent-mint: "#7df2ba"
  accent-emerald: "#35c98c"
  accent-teal: "#2fb9a0"
  accent-amber: "#f0c674"
typography:
  display:
    fontFamily: "'Inter', 'SF Pro Text', -apple-system, 'PingFang SC', 'Noto Sans SC', 'Microsoft YaHei', ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(30px, 8.8vw, 38px)"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  title:
    fontFamily: "'Inter', 'SF Pro Text', -apple-system, 'PingFang SC', 'Noto Sans SC', 'Microsoft YaHei', ui-sans-serif, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  body:
    fontFamily: "'Inter', 'SF Pro Text', -apple-system, 'PingFang SC', 'Noto Sans SC', 'Microsoft YaHei', ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0"
  label:
    fontFamily: "'Inter', 'SF Pro Text', -apple-system, 'PingFang SC', 'Noto Sans SC', 'Microsoft YaHei', ui-sans-serif, system-ui, sans-serif"
    fontSize: "9.5px"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0.16em"
  input:
    fontFamily: "'Inter', 'SF Pro Text', -apple-system, 'PingFang SC', 'Noto Sans SC', 'Microsoft YaHei', ui-sans-serif, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0"
rounded:
  xs: "12px"
  sm: "16px"
  md: "20px"
  lg: "24px"
  xl: "28px"
  pill: "999px"
  circle: "50%"
spacing:
  page-edge: "clamp(16px, 4.8vw, 22px)"
  page-gap: "clamp(12px, 3.4vw, 16px)"
  row-padding: "14px"
  touch-size: "clamp(40px, 11vw, 46px)"
  dock-link-height: "clamp(50px, 12.4vw, 56px)"
components:
  icon-button:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
    rounded: "{rounded.circle}"
    size: "40px"
  button-primary:
    backgroundColor: "{colors.active}"
    textColor: "{colors.active-ink}"
    typography: "{typography.title}"
    rounded: "{rounded.pill}"
    height: "54px"
  button-secondary:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    height: "40px"
  filter-active:
    backgroundColor: "{colors.active}"
    textColor: "{colors.active-ink}"
    rounded: "{rounded.pill}"
  list-row:
    layout: "图标 + 主文案 + 次文案 + 右侧箭头"
    backgroundColor: "transparent"
    divider: "1px {colors.divider}"
    iconSize: "40px"
  surface-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    border: "0"
    shadow: "none"
  floating-dock:
    backgroundColor: "rgba(26,26,26,0.9)"
    activeBackground: "{colors.active}"
    activeTextColor: "{colors.active-ink}"
    rounded: "{rounded.pill}"
    height: "{spacing.dock-link-height}"
---

# Design System: Texas Holdem Poker H5

## 1. Overview

**Creative North Star: "祖母绿暗室"**

界面像一张暗色的聊天列表：顶部是大号粗体标题，右手边一圈圆形图标按钮；下面是一条条无边框的列表行，用间距、深浅和发丝分割线区分；底部是一枚悬浮的图标 Dock，当前页只用一个白色圆形点亮。没有描边卡片，没有高光渐变，也没有厚重的阴影——层级靠留白、圆角和材质深浅完成。

这次重构的重点是**布局、按钮、卡片、无边框与圆角阴影**，不是配色。所有页面统一为“标题 → 快捷操作/筛选胶囊 → 列表行 → 悬浮 Dock”的结构；卡片只在需要承载一组独立信息时出现，且必须无边框、大圆角、平铺。

**Key Characteristics:**
- 无边框：卡片、面板、输入框全部用背景色区分，不使用 1px 描边。
- 列表优先：设置、个人服务、门店、会员、消息都使用“图标 + 文案 + 箭头”的列表行。
- 圆形按钮：页头动作、返回、刷新、图标入口都是 40px 圆形填充按钮。
- 胶囊控件：筛选、步骤、主按钮、Dock 激活态都是全圆角。
- 大标题：页面标题 30–38px、700 字重、负字距；卡片标题 17px/600。
- 阴影克制：只有悬浮 Dock、弹层和底部结算使用柔和深阴影。
- 氛围色：冷蓝/紫背景光、分组卡的渐变色、按类别着色的圆形图标，避免整屏只有黑与白。

## 2. Layout

### 页面骨架
1. **标题行**：`返回/标题/右侧动作` 或 `大标题 + 圆形图标按钮`。
2. **快捷操作**：2–4 个无边框操作块，或横向胶囊筛选。
3. **列表行**：图标（40px 圆形）+ 主文案 + 次文案 + 右侧时间/金额/箭头；行与行之间 1px 发丝线，行本身无背景。
4. **分组卡片**：仅在“最新订单 / 表单 / 结算”等独立信息块使用，圆角 24，背景 `surface`，无边框无阴影。
5. **悬浮 Dock**：左右 14px、底部 12px 的胶囊，内含四个图标项；当前项图标放进白色圆形，文字转白。

### 首页
- 顶部：`無鳞` 30px 粗体 + 右侧两个圆形图标按钮（消息、设置）。
- 问候行：56px 圆形字母头像 + “欢迎回来，姓名” + 副标题。
- 快捷操作：2 个无边框大卡（开台、核验），图标 42px 圆形，标题 18px。
- 门店行：40px 圆形图标 + 门店名/营业时间 + 状态胶囊。
- 服务行：存积分、存取酒，图标左置 + 文案 + 右箭头。
- 最新订单：24px 圆角无边框卡片，标签 + 标题 + 时间 + 箭头。

### 我的
- 72px 圆形字母头像（無）+ 右侧“我的主页”胶囊。
- 姓名 30–36px 粗体。
- “我的服务”分组标题 + 9 条列表行，图标 40px 圆形，右箭头，发丝分割线。

### 订单 / 点单 / 积分 / 存酒 / 消息 / 设置
- 统一使用大标题 + 数据行/筛选胶囊 + 无边框卡片。
- 统计数字不再放在盒子里，而是“数字 + 标签”横向排列，用上下发丝线分段。
- 空状态使用一块 28px 圆角的 `surface` 面板 + 白色胶囊主按钮。

## 3. Colors

虽然本次重点不是配色，系统仍保持暗色基调，并用少量氛围色制造层次：

- **画布** (`canvas` #121212): 页面底色。
- **卡面** (`surface` #1a1a1a): 卡片、面板、输入框、列表分组。
- **抬高面** (`surface-2` #262626): 圆形图标按钮、次级胶囊、内嵌块。
- **薄荷激活** (`active` #7df2ba + `active-ink` #04160f): 主按钮、激活筛选、Dock 当前项、头像字母。大按钮使用 `#9af7c8 → #35c98c` 渐变并带绿色柔光。
- **文字** (`ink` #f2faf6 / `ink-soft` #9bb5aa / `ink-faint` #618074): 冷白主文案、灰绿次文案、暗绿元数据。
- **氛围色**: 薄荷 `#7df2ba`、祖母绿 `#35c98c`、青绿 `#2fb9a0`、琥珀 `#f0c674`；用于背景光、卡片渐变、分类图标与状态。
- **语义色**: 成功 `#6ee7b7`、风险 `#ff6b81`、金额/进度 `#f0c674`。

**The No Border Rule.** 任何卡片、输入框、按钮都不加描边；需要分隔时只用 `rgba(255,255,255,0.07)` 的发丝线。

**The One Bright Rule.** 一屏只允许一个高亮薄荷面（主按钮、激活胶囊或 Dock 当前项），其余保持深祖母绿。

## 4. Typography

**Font:** Inter / SF Pro Text / PingFang SC（单一无衬线）

- **Display** 700, `clamp(30px, 8.8vw, 38px)`, -0.03em：页面标题、登录品牌。
- **Title** 600, `17px`：卡片标题、分组标题、按钮。
- **Body** 400, `13px`：描述、明细、消息正文。
- **Label** 500, `9.5px`, 0.16em 大写：英文眉标、状态、字段名。
- **Number** 600：金额、统计数字。

**The Title Is the Anchor Rule.** 每页只允许一个 30px 以上的标题；卡片内标题不超过 18px。

## 5. Buttons

- **Primary:** 薄荷渐变胶囊 `#9af7c8 → #35c98c` + 深墨文字，高 54px（表单）/44px（页内），600 字重，带绿色柔光。
- **Secondary:** `surface-2` 胶囊 + 浅色文字，无边框。
- **Icon Button:** 40px 圆形，`surface-2` 背景；返回、刷新、消息、设置全部使用同一规格。
- **Dock:** 图标项 34px 圆形；当前项薄荷渐变实心 + 深色图标，其余透明 + 灰绿图标。
- **Press:** `scale(0.98)`，150ms。

## 6. Cards & Lists

- **List Row:** `display:grid; grid-template-columns:40px 1fr auto;` 内边距 14px，行底 1px 发丝线；无背景、无圆角、无阴影。
- **Group Card:** 背景为半透明玻璃（见下），圆角 24，内边距 16–20，无边框。
- **Floating Glass:** 所有卡片、面板、弹层统一使用 `rgba(15,36,29,0.5)` 半透明底 + `blur(24px) saturate(155%)`；叠加斜向高光 `linear-gradient(135deg, rgba(255,255,255,.17), transparent)`、顶部内高光 `inset 0 1px 0 rgba(228,255,244,.26)`、内描边 `inset 0 0 0 1px rgba(190,255,225,.1)` 和悬浮阴影 `0 26px 52px -24px rgba(0,0,0,.86)`，让卡片像浮在绿色光场上的玻璃片。
- **Floating Surface:** Dock、弹层、底部结算使用 `0 24px 56px rgba(0,0,0,0.62)` 阴影；普通卡片不使用阴影。
- **Dialogs / Sheets:** 背景 `#1b1b1b`，圆角 28，无边框；遮罩 `rgba(0,0,0,0.62)` + 8px 模糊。

## 7. Motion

- **底部导航切换（约 420ms）**：选中项背后是一枚薄荷渐变胶囊。切换时胶囊前沿先出发、后沿延迟 56ms 再跟上，中途被拉长、高度压缩到约 0.82，随后用欠阻尼弹簧（微回弹）停稳；新选中的图标先缩到 0.72 再弹到 1.16 后回落；文字颜色 300ms 渐变。
- **页面内容**：沿点击方向轻推 16px 淡入（420ms，`cubic-bezier(0.22,1,0.36,1)`），不保留位移。
- **底部弹窗**：弹簧从底部升起（约 400–450ms），同时 `.app-layout` 缩放到 0.92、圆角 30px、压暗退后一步；支持拖拽顶部把手/标题区：上拖带 0.18 阻尼（最多 44px），下拖超过 1/3 或速度超过 650px/s 甩出即关闭，否则弹簧回弹；关闭时背景同步恢复。
- 按压：`scale(0.98)`。
- 激活切换：背景与文字 180ms；不做循环动画。
- 尊重 `prefers-reduced-motion`：胶囊切换与页面推入退化为瞬时完成。

## 8. Do's and Don'ts

### Do:
- **Do** 用“大标题 + 圆形图标按钮”开始每一页。
- **Do** 把重复入口做成无边框列表行，用发丝线分隔。
- **Do** 用 24–28px 圆角与纯背景色区分层级。
- **Do** 让激活态变成薄荷胶囊/薄荷圆形，其余保持深祖母绿。
- **Do** 在列表行右侧保留箭头、时间或金额，形成扫读锚点。

### Don't:
- **Don't** 给卡片加 1px 描边或厚重阴影。
- **Don't** 把每一块信息都做成卡片；优先列表行。
- **Don't** 使用渐变、辉光、衬线字体或彩色大面积底。
- **Don't** 在一屏放两个以上的高亮薄荷面。
- **Don't** 用装饰性图片替代关键状态文字。
