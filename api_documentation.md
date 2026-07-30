# 微信小程序云函数API文档

> **文档说明**：本文档提供了类似Swagger的API接口说明，涵盖项目中所有云函数的详细使用指南。

## 1. 项目概述

本文档详细描述了微信小程序云开发项目中的云函数API接口，包括各云函数的功能、输入参数、返回数据结构及使用示例。文档采用类似Swagger的结构化格式，方便开发者快速了解和使用各API接口。

### 1.1 接口调用方式

所有云函数通过以下方式调用：

```javascript
wx.cloud.callFunction({
  name: '云函数名称',
  data: { /* 接口参数 */ }
})
.then(res => {
  // 处理成功响应
  console.log('调用成功', res.result);
})
.catch(err => {
  // 处理错误
  console.error('调用失败', err);
});
```

## 2. 云函数列表

### 2.1 接口汇总

| 云函数名 | 主要功能 | 支持的操作 |
| :--- | :--- | :--- |
| login | 用户登录认证 | 用户登录、信息更新 |
| activityManager | 活动管理 | 创建、查询列表、获取详情、更新、删除 |
| announcementManager | 公告管理 | 创建、查询列表、获取详情、更新、删除 |
| registrationManager | 报名管理 | 创建报名、查询列表、检查状态、取消报名 |

### 2.2 login - 用户登录

**功能描述**：用户登录认证，获取用户信息，自动创建或更新用户记录

**输入参数**：
| 参数名 | 类型 | 必选 | 描述 |
| :--- | :--- | :--- | :--- |
| userInfo | Object | 否 | 用户信息对象，包含nickName、avatarUrl等字段 |

**返回数据**：
```javascript
{
  "success": true,  // 是否成功
  "openid": String, // 用户唯一标识
  "userInfo": {
    "_id": String,  // 用户ID
    "createTime": Date, // 创建时间
    "lastLoginTime": Date, // 最后登录时间
    "loginCount": Number, // 登录次数
    "userInfo": Object // 用户基本信息
  }
}
```

**错误返回**：
```javascript
{
  "success": false,
  "message": String, // 错误信息
  "error": Object // 错误对象
}
```

**使用示例**：
```javascript
wx.cloud.callFunction({
  name: 'login',
  data: {
    userInfo: {
      nickName: '张三',
      avatarUrl: 'https://example.com/avatar.jpg'
    }
  }
})
.then(res => {
  console.log('登录成功', res.result);
})
.catch(err => {
  console.error('登录失败', err);
});
```

### 2.2 activityManager - 活动管理

**功能描述**：管理活动的增删改查操作

**调用方式**：通过action参数指定具体操作类型

#### 2.2.1 创建活动 (create)

**输入参数**：
```javascript
{
  "action": "create",
  "data": {
    "title": String,      // 活动标题
    "description": String, // 活动描述
    "startTime": Date,     // 开始时间
    "endTime": Date,       // 结束时间
    "location": String,    // 活动地点
    "capacity": Number,    // 活动容量
    "status": String       // 活动状态 (可选，默认'active')
  }
}
```

**返回数据**：
```javascript
{
  "success": true,
  "data": {
    "activityId": String, // 活动ID
    "title": String,      // 活动标题
    "description": String, // 活动描述
    "startTime": Date,     // 开始时间
    "endTime": Date,       // 结束时间
    "location": String,    // 活动地点
    "capacity": Number,    // 活动容量
    "status": String,      // 活动状态
    "createTime": Date,    // 创建时间
    "updateTime": Date,    // 更新时间
    "enrolledCount": 0     // 报名人数
  }
}
```

#### 2.2.2 获取活动列表 (list)

**输入参数**：
```javascript
{
  "action": "list",
  "data": {
    "page": Number,   // 页码 (可选，默认1)
    "pageSize": Number, // 每页数量 (可选，默认10)
    "status": String  // 状态筛选 (可选)
  }
}
```

**返回数据**：
```javascript
{
  "success": true,
  "data": {
    "list": Array,    // 活动列表
    "total": Number,  // 总数量
    "page": Number,   // 当前页码
    "pageSize": Number, // 每页数量
    "totalPages": Number // 总页数
  }
}
```

#### 2.2.3 获取活动详情 (detail)

**输入参数**：
```javascript
{
  "action": "detail",
  "data": {
    "id": String // 活动ID
  }
}
```

**返回数据**：
```javascript
{
  "success": true,
  "data": {
    "_id": String,        // 活动ID
    "title": String,      // 活动标题
    "description": String, // 活动描述
    "startTime": Date,     // 开始时间
    "endTime": Date,       // 结束时间
    "location": String,    // 活动地点
    "capacity": Number,    // 活动容量
    "status": String,      // 活动状态
    "createTime": Date,    // 创建时间
    "updateTime": Date,    // 更新时间
    "enrolledCount": Number // 报名人数
  }
}
```

#### 2.2.4 更新活动 (update)

**输入参数**：
```javascript
{
  "action": "update",
  "data": {
    "id": String,           // 活动ID
    "title": String,        // 活动标题 (可选)
    "description": String,  // 活动描述 (可选)
    "startTime": Date,      // 开始时间 (可选)
    "endTime": Date,        // 结束时间 (可选)
    "location": String,     // 活动地点 (可选)
    "capacity": Number,     // 活动容量 (可选)
    "status": String        // 活动状态 (可选)
  }
}
```

**返回数据**：
```javascript
{
  "success": true,
  "message": "活动更新成功"
}
```

#### 2.2.5 删除活动 (delete)

**输入参数**：
```javascript
{
  "action": "delete",
  "data": {
    "id": String // 活动ID
  }
}
```

**返回数据**：
```javascript
{
  "success": true,
  "message": "活动删除成功"
}
```

### 2.3 announcementManager - 公告管理

**功能描述**：管理公告的增删改查操作

**调用方式**：通过action参数指定具体操作类型

#### 2.3.1 创建公告 (create)

**输入参数**：
```javascript
{
  "action": "create",
  "data": {
    "title": String,      // 公告标题
    "content": String,    // 公告内容
    "isTop": Boolean,     // 是否置顶 (可选，默认false)
    "status": String      // 公告状态 (可选，默认'active')
  }
}
```

**返回数据**：
```javascript
{
  "success": true,
  "data": {
    "announcementId": String, // 公告ID
    "title": String,      // 公告标题
    "content": String,    // 公告内容
    "isTop": Boolean,     // 是否置顶
    "status": String,     // 公告状态
    "createTime": Date,   // 创建时间
    "updateTime": Date    // 更新时间
  }
}
```

#### 2.3.2 获取公告列表 (list)

**输入参数**：
```javascript
{
  "action": "list",
  "data": {
    "page": Number,   // 页码 (可选，默认1)
    "pageSize": Number, // 每页数量 (可选，默认20)
    "keyword": String // 搜索关键词 (可选)
  }
}
```

**返回数据**：
```javascript
{
  "success": true,
  "data": {
    "list": Array,    // 公告列表
    "total": Number,  // 总数量
    "page": Number,   // 当前页码
    "pageSize": Number, // 每页数量
    "totalPages": Number // 总页数
  }
}
```

#### 2.3.3 获取公告详情 (detail)

**输入参数**：
```javascript
{
  "action": "detail",
  "data": {
    "id": String // 公告ID
  }
}
```

**返回数据**：
```javascript
{
  "success": true,
  "data": {
    "_id": String,      // 公告ID
    "title": String,    // 公告标题
    "content": String,  // 公告内容
    "isTop": Boolean,   // 是否置顶
    "status": String,   // 公告状态
    "createTime": String, // 创建时间（格式化后）
    "updateTime": Date  // 更新时间
  }
}
```

#### 2.3.4 更新公告 (update)

**输入参数**：
```javascript
{
  "action": "update",
  "data": {
    "id": String,       // 公告ID
    "title": String,    // 公告标题 (可选)
    "content": String,  // 公告内容 (可选)
    "isTop": Boolean,   // 是否置顶 (可选)
    "status": String    // 公告状态 (可选)
  }
}
```

**返回数据**：
```javascript
{
  "success": true,
  "message": "公告更新成功"
}
```

#### 2.3.5 删除公告 (delete)

**输入参数**：
```javascript
{
  "action": "delete",
  "data": {
    "id": String // 公告ID
  }
}
```

**返回数据**：
```javascript
{
  "success": true,
  "message": "公告删除成功"
}
```

### 2.4 registrationManager - 报名管理

**功能描述**：管理活动报名的增删改查操作

**调用方式**：通过action参数指定具体操作类型

#### 2.4.1 创建报名 (create)

**输入参数**：
```javascript
{
  "action": "create",
  "data": {
    "activityId": String, // 活动ID
    "formData": Object    // 报名表单数据
  }
}
```

**返回数据**：
```javascript
{
  "success": true,
  "data": {
    "registrationId": String, // 报名记录ID
    "activityId": String,     // 活动ID
    "formData": Object,       // 报名表单数据
    "status": "confirmed"     // 报名状态
  }
}
```

#### 2.4.2 获取用户报名列表 (userList/getUserRegistrations)

**输入参数**：
```javascript
{
  "action": "userList", // 或 "getUserRegistrations"
  "data": {
    "page": Number,   // 页码 (可选，默认1)
    "pageSize": Number, // 每页数量 (可选，默认10)
    "status": String  // 状态筛选 (可选)
  }
}
```

**返回数据**：
```javascript
{
  "success": true,
  "data": {
    "list": Array,    // 报名记录列表
    "total": Number,  // 总数量
    "page": Number,   // 当前页码
    "pageSize": Number, // 每页数量
    "totalPages": Number // 总页数
  }
}
```

#### 2.4.3 获取活动报名列表 (activityList)

**输入参数**：
```javascript
{
  "action": "activityList",
  "data": {
    "activityId": String, // 活动ID
    "page": Number,       // 页码 (可选，默认1)
    "pageSize": Number    // 每页数量 (可选，默认10)
  }
}
```

**返回数据**：
```javascript
{
  "success": true,
  "data": {
    "list": Array,    // 报名用户列表
    "total": Number,  // 总数量
    "page": Number,   // 当前页码
    "pageSize": Number, // 每页数量
    "totalPages": Number // 总页数
  }
}
```

#### 2.4.4 更新报名记录 (update)

**输入参数**：
```javascript
{
  "action": "update",
  "data": {
    "id": String,     // 报名记录ID
    "formData": Object, // 表单数据 (可选)
    "status": String  // 状态 (可选)
  }
}
```

**返回数据**：
```javascript
{
  "success": true,
  "message": "报名记录更新成功"
}
```

#### 2.4.5 取消报名 (cancel/cancelRegistration)

**输入参数**：
```javascript
{
  "action": "cancel", // 或 "cancelRegistration"
  "data": {
    "id": String      // 报名记录ID
  }
}
```

**返回数据**：
```javascript
{
  "success": true,
  "message": "取消报名成功"
}
```

#### 2.4.6 检查是否已报名 (check)

**输入参数**：
```javascript
{
  "action": "check",
  "data": {
    "activityId": String // 活动ID
  }
}
```

**返回数据**：
```javascript
{
  "success": true,
  "data": {
    "isRegistered": Boolean, // 是否已报名
    "registration": Object   // 报名记录（如果已报名）
  }
}
```

## 3. 通用响应格式

所有云函数的返回数据都遵循以下通用格式：

### 3.1 成功响应
```javascript
{
  "success": true,
  "data": Object/Array, // 具体业务数据
  "message": String     // 可选的成功消息
}
```

### 3.2 失败响应
```javascript
{
  "success": false,
  "message": String,    // 错误描述
  "error": Object       // 错误对象（可选）
}
```

## 4. 错误码说明

| 错误类型 | 可能的错误消息 | 说明 |
| :--- | :--- | :--- |
| 重复报名 | 您已经报名过该活动 | 用户尝试重复报名同一活动 |
| 活动不存在 | 活动不存在 | 活动ID无效或活动已被删除 |
| 活动不可用 | 活动已结束或不可用 | 活动状态不是active |
| 人数已满 | 活动报名人数已满 | 报名人数达到活动容量上限 |
| 记录不存在 | 报名记录不存在或已被取消 | 尝试操作不存在的报名记录 |
| 服务器错误 | 服务器错误 | 服务器内部错误 |

## 5. 注意事项

1. 所有云函数调用都需要用户先登录，以获取有效的openid
2. 时间格式返回可能是Date对象或格式化后的字符串，前端需要根据需要进行处理
3. 调用云函数时，建议使用try-catch捕获可能的异常
4. 分页查询时，请注意处理边界情况（如最后一页数据不足）
5. 事务操作（如创建报名、取消报名）确保了数据一致性，但也增加了操作复杂度

## 6. 版本信息

- 文档版本：1.0
- 生成日期：2024-01-15
- 更新说明：初始版本，包含所有云函数API的详细文档
