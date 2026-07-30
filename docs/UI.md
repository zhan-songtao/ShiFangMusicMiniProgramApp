# 拾方音乐 — 页面展示文档

> 更新时间：2026-07-22

---

## 截图说明

所有截图需从微信开发者工具中截取，存放至 `docs/images/` 目录，命名规则：`{page_name}.png`。

截取方式：微信开发者工具 → 模拟器 → 右键 → 截图 / 使用截图工具截取 375×812 尺寸。

---

## 用户端页面

### 首页
<div align="center">📷 docs/images/home.png</div>

**功能**:
- 品牌 Header (拾方音乐 Logo + 搜索栏 + 筛选按钮)
- 类型筛选 Tab (横向滚动)
- 活动卡片列表 (大封面图、活动名称、时间地点、已报名人数)
- 往期活动分隔线 (灰度降低)
- 下拉刷新、上拉加载
- 浮动入驻按钮 (品牌绿渐变)

---

### 活动详情
<div align="center">📷 docs/images/activity_detail.png</div>

**功能**:
- 深色主题 (#1D1D20 背景)
- 封面大图 + 活动状态标签
- 3Tab: 活动详情 / 主办方 / 报名须知
- 活动信息 (日期、时间、地点 → 导航、人数)
- 内容图片展示
- 底部操作: 报名 / 收藏 / 分享 / 生成海报

---

### 消息中心
<div align="center">📷 docs/images/messages.png</div>

**功能**:
- 品牌 Header "消息中心"
- 5Tab: 全部 / 系统公告 / 审核通知 / 活动通知 / 报名通知
- 消息卡片 (图标 + 标题 + 内容 + 时间 + 未读标记)
- 点击标记已读
- 系统公告点击跳转详情页

---

### 我的
<div align="center">📷 docs/images/mine.png</div>

**功能**:
- 品牌渐变 Header + 用户头像/昵称
- 统计卡片 (我的报名 / 我的订单 / 我的收藏)
- 入驻状态卡片 (审核中 / 已认证)
- 菜单区: 活动相关 / 账户相关 / 其他
- 隐藏管理员入口 (5 连击)
- 退出登录

---

### 主理人招募
<div align="center">📷 docs/images/recruitment.png</div>

**功能**:
- Hero Banner (品牌渐变 + Logo + 主标题)
- 平台数据统计 (认证主理人 / 已举办活动 / 累计参与人数)
- 权益宫格 2×3 (官方认证/更多曝光/活动管理/数据统计/用户互动/品牌扶持)
- 优秀主理人横向滚动卡片
- 申请流程 4 步时间线
- FAQ 手风琴
- 底部固定 CTA 按钮

---

### 主理人认证 — 入驻申请
<div align="center">📷 docs/images/entry_apply.png</div>

**功能**:
- 4 模块表单: 基本信息 / 银行信息 / 证明材料 / 协议签署
- 头像上传
- 图片证明上传
- 内容文本计数
- 入驻须知链接
- 草稿自动保存 + 恢复
- 提交按钮 (仅填写完整后可点击)

---

### 入驻状态
<div align="center">📷 docs/images/entry_status_pending.png</div>

**功能** (审核中):
- 状态图标 (⏳ 呼吸动画)
- "审核中" 状态
- 时间线 (已提交 → 审核中 → (待认证) → (待发布))
- 申请详情卡片
- 撤回申请按钮

<div align="center">📷 docs/images/entry_status_approved.png</div>

**功能** (已通过):
- 状态图标 (✅ 绿色)
- "已认证" 状态
- 时间线全部点亮
- 进入主理人中心按钮

---

### 主理人中心
<div align="center">📷 docs/images/organizer_center.png</div>

**功能**:
- 品牌绿渐变 Banner (头像 + 名称 + 认证徽章)
- 4 项统计数据
- 3×2 菜单宫格 (发布活动 / 我的活动 / 草稿箱 / 认证信息 / 消息 / 个人资料)
- 最近活动列表
- 空状态提示

---

### 发布活动
<div align="center">📷 docs/images/publish_step1.png</div>

**Step 1 — 基础信息**: 活动名称、封面图上传、活动类型选择、活动简介

<div align="center">📷 docs/images/publish_step2.png</div>

**Step 2 — 活动安排**: 日期、时间、地点 (地图选点)、人数限制、主办方、联系人、电话

<div align="center">📷 docs/images/publish_step3.png</div>

**Step 3 — 报名设置**: 报名方式 (免费)、活动须知

<div align="center">📷 docs/images/publish_step4.png</div>

**Step 4 — 确认发布**: 预览 (封面 + 标题 + 时间地点 + 类型 + 简介) → 提交审核

---

### 我的活动
<div align="center">📷 docs/images/my_activities.png</div>

**功能**:
- 顶部统计条 (总数/已发布/审核中/已结束)
- Tab: 全部 / 审核中 / 已发布 / 已结束 / 草稿
- 活动卡片 (缩略图 + 标题 + 状态 + 时间地点 + 已报名人数)
- 浮动发布按钮
- 下拉刷新

---

### 草稿箱
<div align="center">📷 docs/images/draft_box.png</div>

**功能**:
- 草稿列表 (封面缩略图 + 标题 + 完成度进度条)
- 完成度百分比显示 (品牌绿色)
- 继续编辑 / 删除操作
- 空状态提示

---

### 我的收藏
<div align="center">📷 docs/images/my_collections.png</div>

**功能**:
- 收藏列表 (活动封面 + 标题 + 类型标签 + 时间地点)
- 取消收藏按钮
- 空状态提示

---

### 我的报名
<div align="center">📷 docs/images/my_registrations.png</div>

**功能**:
- 搜索 (按活动标题)
- Tab: 全部 / 待参与 / 已完成 / 已过期
- 报名卡片 (活动封面 + 标题 + 状态标签 + 日期地点)
- 取消报名 (仅待参与状态)

---

### 我的订单
<div align="center">📷 docs/images/my_orders.png</div>

**功能**:
- 品牌 Header
- Tab: 全部 / 待支付 / 已完成 / 已取消
- 订单卡片 (活动名 + 金额 + 状态 + 时间)
- 空状态提示

---

### 编辑个人资料
<div align="center">📷 docs/images/edit_profile.png</div>

**功能**:
- 头像上传 (云存储)
- 昵称编辑
- 性别选择 (男/女)
- 手机号绑定
- 品牌绿保存按钮

---

### 设置
<div align="center">📷 docs/images/settings.png</div>

**功能**:
- 品牌 Header
- 外观: 深色模式开关
- 存储: 清除缓存 (保留关键数据)
- 关于: 关于我们 + 版本号

---

## 后台管理页面

### 管理后台首页
<div align="center">📷 docs/images/admin_home.png</div>

**功能**:
- 深色主题
- 统计卡片 (用户数 / 活动数 / 报名数)
- 审核待办提醒
- 2×2 功能菜单
- 审核中心入口

---

### 审核中心
<div align="center">📷 docs/images/admin_audit.png</div>

**功能**:
- 3Tab: 实名审核 / 主理人审核 / 活动审核
- 各 Tab 统计数据
- 列表 + 搜索 + 筛选
- 点击项目 → 底部弹窗详情
- 通过/驳回操作 + 原因选择
- 操作日志 Tab

---

### 活动管理
<div align="center">📷 docs/images/admin_activities.png</div>

**功能**:
- 活动列表
- 新建活动 (底部弹窗表单)
- 编辑/删除活动
- 地图选点 (经纬度)
- 封面 + 内容图片上传

---

### 用户管理
<div align="center">📷 docs/images/admin_users.png</div>

**功能**:
- 用户列表 + 搜索
- 统计卡片
- 点击用户 → 底部弹窗详情
- 启用/禁用用户
- 提升为管理员

---

### 数据统计
<div align="center">📷 docs/images/admin_stats.png</div>

**功能**:
- Canvas 2D 环形图 (活动类型分布)
- Canvas 2D 柱状图 (活动报名排行)
- 概览卡片

---

## 图片清单

| 文件名 | 页面 | 状态 |
|---|---|---|
| `home.png` | 首页 | ⏳ 待截图 |
| `activity_detail.png` | 活动详情 | ⏳ 待截图 |
| `messages.png` | 消息中心 | ⏳ 待截图 |
| `mine.png` | 我的 | ⏳ 待截图 |
| `recruitment.png` | 主理人招募 | ⏳ 待截图 |
| `entry_apply.png` | 入驻申请 | ⏳ 待截图 |
| `entry_status_pending.png` | 入驻状态 — 审核中 | ⏳ 待截图 |
| `entry_status_approved.png` | 入驻状态 — 已通过 | ⏳ 待截图 |
| `organizer_center.png` | 主理人中心 | ⏳ 待截图 |
| `publish_step1.png` | 发布活动 Step1 | ⏳ 待截图 |
| `publish_step2.png` | 发布活动 Step2 | ⏳ 待截图 |
| `publish_step3.png` | 发布活动 Step3 | ⏳ 待截图 |
| `publish_step4.png` | 发布活动 Step4 | ⏳ 待截图 |
| `my_activities.png` | 我的活动 | ⏳ 待截图 |
| `draft_box.png` | 草稿箱 | ⏳ 待截图 |
| `my_collections.png` | 我的收藏 | ⏳ 待截图 |
| `my_registrations.png` | 我的报名 | ⏳ 待截图 |
| `my_orders.png` | 我的订单 | ⏳ 待截图 |
| `edit_profile.png` | 编辑个人资料 | ⏳ 待截图 |
| `settings.png` | 设置 | ⏳ 待截图 |
| `admin_home.png` | 管理后台首页 | ⏳ 待截图 |
| `admin_audit.png` | 审核中心 | ⏳ 待截图 |
| `admin_activities.png` | 活动管理 | ⏳ 待截图 |
| `admin_users.png` | 用户管理 | ⏳ 待截图 |
| `admin_stats.png` | 数据统计 | ⏳ 待截图 |

---

*截图需在微信开发者工具模拟器中截取，上传至 `docs/images/` 后更新本文档的图片引用。*
