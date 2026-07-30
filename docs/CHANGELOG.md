# 拾方音乐 — 开发日志 (CHANGELOG)

所有与该项目相关的重要变更均记录在此文件中。

---

## v0.4 (2026-07-22)

### 新增
- **主理人招募页** (`pages/recruitment/`): Hero Banner、平台数据、权益宫格 2×3 (CSS Grid)、优秀主理人横向滚动、申请流程 4 步时间线、FAQ 手风琴、底部固定 CTA 按钮
- **底部导航重构**: "公告" Tab 替换为"主理人招募"，4Tab: 首页 / 主理人招募 / 消息 / 我的
- **消息中心整合公告**: 5Tab (全部/系统公告/审核通知/活动通知/报名通知)，`messageManager.list` + `announcementManager.list` 数据合并，未读计数
- **消息类型筛选**: `messageManager` 云函数 `getMessages` 新增可选 `type` 参数

### 优化
- **全局 CSS 变量统一**: 新增 `--color-bg`、`--color-card`、`--color-title`、`--color-body`、`--color-secondary`、`--color-brand`、`--color-error`、`--color-success`、`--radius-card`、`--shadow-card` 含深色模式覆盖
- **响应式布局**: 全局 `box-sizing: border-box` 加固 (activity-detail、draft-box、entry-apply、entry-status、organizer-center、my-activities、index)
- **首页**: 移除脆弱的 `height: calc(100vh - 340rpx)` → `flex: 1` 自适应
- **浮动按钮**: 安全区域适配 `env(safe-area-inset-bottom)`
- **筛选弹窗**: `box-sizing: border-box` 修复水平溢出
- **权益宫格**: layout: `display: grid; grid-template-columns: repeat(3, minmax(0, 1fr))` 替代 `display: flex; flex-wrap: wrap; width: 33.33%`
- **子页面视觉统一**: my-collections (主题支持+不可见文字修复)、my-registrations (spinner+状态标签)、my-orders (双重 color 声明+深色状态标签)、edit-profile (主题支持)、settings (双重 color 声明)、announcement (标签对比度)
- **个人中心**: 深色模式下卡片背景 `#FFFFFF` 错误修复 → `var(--color-card)`，徽章: 浅红背景+红色文字

### 文档
- `CLAUDE.md` 更新 (设计系统、网格约束、box-sizing 约束)
- `项目文档.md` 更新 (v0.4 当前状态、目录树、Roadmap)
- `docs/PROJECT.md` 新建 (所有功能模块完整文档)
- `docs/UI.md` 新建 (全部 25 个页面 + 截图清单)
- `docs/CHANGELOG.md` 新建

---

## v0.3 (2026-06-21)

### 新增
- **主理人入驻系统**: 入驻申请 (4 模块表单)、入驻状态 (状态机 pending/approved/rejected/NOT_APPLY)、入驻协议、撤回+重新申请预填
- **主理人中心**: Banner + 4 项统计 + 3×2 菜单宫格 + 最近活动 + 空状态
- **发布活动**: 4 步向导 (基础信息→活动安排→报名设置→确认发布)，自动保存草稿 (10s)，退出拦截，地图选点，creatorOpenid 数据隔离
- **我的活动**: 卡片列表 + 状态 Tab + 统计 + 浮动发布按钮
- **草稿箱**: 草稿列表 + 完成度进度条
- **审核中心** (`admin-audit`): 3Tab (实名/主理人/活动审核) + 操作日志，统计+搜索+筛选，底部弹窗审核详情，通过/驳回操作
- **云函数**: `auditManager` (13 actions)、`entryManager` (5 actions)
- **数据库集合**: `entry_applications`、`realname_auth`、`organizer_auth`、`audit_logs`
- **消息通知**: 审核通过/驳回自动生成消息

### 优化
- 管理员认证简化为 openid 白名单 (无密码)
- `registrationManager` 报名/取消使用 DB 事务
- `auditManager` 入驻审核读取 `entry_applications` 集合

---

## v0.2 (2026-06-17)

### 新增
- **底部导航**: 4Tab (首页/公告/消息/我的)
- **Splash 启动页**: 品牌 Logo 呼吸动画，自动跳转
- **消息中心** (`pages/messages/`): 消息列表、标记已读
- **公告列表** (`pages/announcement/`): 公告列表、搜索、分页
- **公告详情** (`pages/announcement-detail/`): 公告内容展示
- **实名认证** (`pages/realname-auth/`): 姓名+身份证号提交，AES-256-GCM 加密存储
- **编辑资料** (`pages/edit-profile/`): 头像/昵称/性别/手机号
- **设置** (`pages/settings/`): 深色模式切换、清除缓存、关于我们
- **我的收藏** (`pages/my-collections/`): 收藏列表、取消收藏、云函数+localStorage 回退
- **我的报名** (`pages/my-registrations/`): 报名列表、Tab 筛选、搜索
- **我的订单** (`pages/my-orders/`): 订单列表
- **关于我们** (`pages/about/`)

### 云函数
- `announcementManager` (announcements 集合 CRUD)
- `messageManager` (messages 集合: list/detail/markRead/send)
- `orderManager` (orders 集合: create/list/detail/cancel)
- `collectionManager` (collections 集合: check/create/cancel/list)
- `getWxaCode` (小程序码生成+云存储上传)
- `initDatabase` (9 个集合 + 索引初始化)

### 优化
- 首页活动卡片重设计 (大封面、圆角、阴影、状态标签)
- 活动详情深色主题重设计 (3Tab)
- 海报生成 (Canvas API、品牌绿底栏、小程序码)
- 图片批量 `getTempFileURL` + 1.5h 缓存
- 深色/浅色主题全局切换
- 管理员登录限流 (5 次失败 → 15 分钟锁定)
- 管理员 token 鉴权 (24h 过期)

---

## v0.1 (2026-06-14)

### 新增
- **微信授权登录**: `wx.getUserProfile` + `wx.login` + 云函数 `login`
- **首页活动浏览**: 活动列表云函数查询、分页加载
- **活动详情**: 活动信息展示、地点导航 (`wx.openLocation`)
- **活动报名**: `registrationManager.create`、原子更新报名人数
- **活动收藏**: `collectionManager.check/create/cancel`
- **个人中心** (`pages/mine/`): 登录状态、统计卡片、功能菜单
- **管理员后台首页** (`pages/admin-home/`): 统计卡片 + 功能菜单
- **管理员活动管理** (`pages/admin-activities/`): 活动 CRUD、地图选点、图片上传
- **管理员公告管理** (`pages/admin-announcements/`): 公告 CRUD
- **管理员用户管理** (`pages/admin-users/`): 用户列表、搜索、详情、启用/禁用
- **管理员数据统计** (`pages/admin-stats/`): Canvas 2D 图表

### 云函数
- `login` (微信认证、管理员认证、用户管理)
- `activityManager` (活动 CRUD、内容安全检测)
- `registrationManager` (报名 CRUD、事务)

### 设计
- 品牌主色 `#D2FA0E` (后改为 `#D9FF37`)
- 深色主题背景 `#0F1419` / `#1A1F2E`
- 得物极简风格: 卡片式布局、黑白灰 + 品牌绿强调色
