# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

This is a WeChat Mini Program (微信小程序) for **拾方音乐** — an outdoor Busking activity registration platform using WeChat Cloud Development.

- **AppID**: `wx6802c78f7e0f7679`
- **Cloud environment**: `cloud1-4grgz1o6159d7f7f`
- **Base library**: `2.20.1`
- **Project root for miniprogram**: `miniprogram/`
- **Cloud functions root**: `miniprogram/cloudfunctions/`
- **Design**: 得物-style monochrome — `#1A1A1A` / `#F7F8FA` / `#0F1419` dark cards. Brand green `#D9FF2F` for organizer accent elements. Clean card-based layout with minimal decoration.

## Building and deploying

There is no build step — the mini program runs directly in WeChat DevTools (微信开发者工具).

**Deploying cloud functions**: After modifying code under `miniprogram/cloudfunctions/<name>/`, right-click the function folder in WeChat DevTools → "上传并部署：云端安装依赖". Each function has its own `package.json`.

**Running locally**: Open the project in WeChat DevTools. Enable "不校验合法域名" in DevTools settings during development.

## Architecture

### Navigation

4-tab bottom navigation (`app.json`):
- **首页** (`pages/index/index`) — activity cards, search, type tabs, filter popup, past-activity divider, floating entry button
- **主理人招募** (`pages/recruitment/recruitment`) — hero banner, platform stats, 2×3 benefits grid, featured organizers, application flow timeline, FAQ, bottom CTA button
- **消息** (`pages/messages/messages`) — 5-tab message center (全部/系统公告/审核通知/活动通知/报名通知), merges announcements + messages, unread badges
- **我的** (`pages/mine/mine`) — profile header, stats cards, entry-status card, menu grid, hidden admin entry (5 taps)

Splash page (`pages/splash/splash`) shows on launch then auto-redirects to home.

### Cloud functions — action-based dispatch

All cloud functions use action routing. Call pattern:

```js
wx.cloud.callFunction({ name: '<name>', data: { action: '<action>', data: { ... } } })
```

| Function | Actions |
|---|---|
| `login` | (default) WeChat auth, `checkAdmin`, `addAdmin`, `initAdmin`, `adminLogin`, `submitRealName`, `getUsers`, `updateUserStatus`, `setAdmin`, `decryptPhone` |
| `activityManager` | `create`, `list`, `detail`, `update`, `delete` (create/update have content security checks) |
| `announcementManager` | `create`, `list`, `detail`, `update`, `delete` |
| `registrationManager` | `create`, `userList`/`getUserRegistrations`, `activityList`, `update`, `cancel`/`cancelRegistration`, `check` (transactions + auto-sends messages) |
| `collectionManager` | `check`, `create`, `cancel`, `list` |
| `messageManager` | `list`, `detail`, `markRead`, `send` (list supports optional `type` filter) |
| `orderManager` | `create`, `list`, `detail`, `cancel` |
| `getWxaCode` | (default) generates wxacode + uploads to cloud storage |
| `auditManager` | `realnameStats`/`List`/`Detail`/`Review`, `organizerStats`/`List`/`Detail`/`Review`, `activityStats`/`List`/`Review`, `dashboard`, `auditLogs` |
| `entryManager` | `apply`, `status`, `list`, `review`, `withdraw` |
| `initDatabase` | Creates 13 collections with indexes + optional seed data |

### Database collections (13)

Created by `initDatabase`:
- **users** — `openid`, `userType`, `nickName`, `avatarUrl`, `realName`, `idCard` (AES encrypted), `isVerified`, `passwordHash`, `passwordSalt`, `adminToken`, `tokenCreateTime`
- **activities** — `title`, `description`, `image`, `date`, `location`, `latitude`, `longitude`, `type`, `maxParticipants`, `enrolledCount`, `status`, `creatorOpenid`, `contentImages`
- **announcements** — `title`, `content`, `isTop`, `status`
- **registrations** — `activityId`, `openid`, `status` (confirmed/pending/cancelled)
- **collections** — `activityId`, `openid`, `isActive` (soft delete)
- **messages** — `userId`, `type`, `title`, `content`, `isRead`
- **orders** — `userId`, `activityId`, `amount`, `status`
- **login_attempts** — `identifier`, `success`, `createTime` (rate limiting)
- **error_logs** — `source`, `message`, `stack`, `context`
- **entry_applications** — `openid`, `status` (pending/approved/rejected), organizer info, bank info
- **realname_auth** — `uid`, `realName`, `idCard` (encrypted), `status`
- **organizer_auth** — `uid`, organizer profile, `status`
- **audit_logs** — `type` (realname/organizer/activity), `targetId`, `action`, `operator`, `createTime`

### Organizer entry system

Users apply to become organizers via `pages/entry-apply/entry-apply` (4 modules: info / bank / proof / agreement). Applications go through audit (`auditManager.organizerReview`). Status tracked in `pages/entry-status/entry-status` with state machine (pending → approved / rejected, NOT_APPLY). Approved organizers access `pages/organizer-center/organizer-center` dashboard.

### Activity publish flow

4-step wizard in `pages/publish-activity/publish-activity`: basic info → schedule → registration → confirm. Features: auto-save draft (10s interval + 2s debounce), exit-interception bottom sheet, draft recovery prompt, map picker, `creatorOpenid` data isolation. Drafts managed in `pages/draft-box/draft-box` with completion-rate progress bar.

### Admin audit center

`pages/admin-audit/admin-audit` — 3-tab audit center (realname / organizer / activity + logs tab). Stats dashboard, detail bottom sheets with card layout, approve/reject with reason selection, message notification on review.

### Admin authentication

Openid whitelist in `login` cloud function `checkAdmin` action:
```js
const hardcoded = [''];
const envList = (process.env.ADMIN_OPENIDS || '').split(',').map(s => s.trim()).filter(Boolean);
const adminOpenids = [...hardcoded.filter(Boolean), ...envList];
```
Entry: tap brand header 5 times on "我的" page → calls `checkAdmin` → issues 24h `adminToken` if openid matches.

### Frontend service layer

- `miniprogram/utils/cloud.js` — `callFunction`, `activityService`, `registrationService`, `messageService`, `orderService`
- `miniprogram/utils/auth.js` — `login`, `logout`, `isLoggedIn`, `getUserInfo`, `isVerified`, `checkLogin`
- `miniprogram/utils/imageCache.js` — batches `getTempFileURL` calls, caches results 1.5hr

### Theme system

Dark/light stored as `theme` in localStorage. Each page calls `initTheme()` in `onLoad`/`onShow`. WXSS uses `.dark-mode` class. Design tokens in `app.wxss`:
- Light: `#F7F8FA` bg, `#FFFFFF` cards, `#1F2329` titles, `#4E5969` body, `#86909C` secondary
- Dark: `#0F1419` bg, `#1A1F2E` cards, `#E2E8F0` titles, `#94A3B8` body, `#64748B` secondary
- Brand: `#D9FF2F` (green), Error: `#F53F3F`, Success: `#00B42A`

### Image handling

Activity images stored as cloud:// fileIDs. `utils/imageCache.js` provides batch temp URL resolution. Images in lists use `lazy-load`. Fallback to `/images/avatar.png`.

### Activity location

Detail page shows navigation button. Admin activities form has map picker button (`wx.chooseLocation`). Activities store `latitude`/`longitude` for `wx.openLocation`.

## Key constraints

- `wx.getUserProfile` must be called from a user tap event handler — not from `onLoad` or async helpers
- WeChat enforces domain whitelisting; enable "不校验合法域名" during dev
- Mini program package limit: 2MB (cloud functions deployed separately, not counted)
- Date comparison: use day-only comparison (strip time) to avoid same-day activities showing as "ended"
- WXML: `wx:else` cannot be on same element as `wx:for` — use separate `wx:if` conditions
- WXML: function calls in `{{}}` are not reactive — must use data properties updated via `setData`
- `wx.showModal` async callbacks lose reactive data — capture values as local variables before the modal
- For 3-column grids, use `display: grid; grid-template-columns: repeat(3, minmax(0, 1fr))` — NOT flex with `width: 33%`
- All flex children with padding need `box-sizing: border-box` to prevent horizontal overflow
