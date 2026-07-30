# 活动参与状态管理设计方案

## 1. 问题背景
当前的活动报名系统只能记录用户的报名状态（待审核、已通过、已取消），但无法区分用户是否实际参与了活动。对于线上活动报名程序，需要一个机制来记录和管理用户的实际参与情况。

## 2. 解决方案
在报名记录中添加**参与状态字段**，用于标记用户是否实际参与了活动。

## 3. 数据模型设计

### 3.1 报名记录字段扩展
在 `registrations` 集合中添加以下字段：

| 字段名 | 类型 | 说明 | 可选值 | 默认值 |
| --- | --- | --- | --- | --- |
| `attendanceStatus` | String | 参与状态 | `attended`（已参与）、`absent`（未参与）、`pending`（待确认） | `pending` |
| `attendanceTime` | Date | 参与时间（如果线上活动有签到功能） | - | - |
| `checkedBy` | String | 确认人（管理员ID） | - | - |
| `checkedAt` | Date | 确认时间 | - | - |

### 3.2 状态流转
```
报名流程：pending → approved/confirmed → 活动结束 → attendanceStatus更新
参与状态：pending → attended/absent
```

## 4. 云函数修改

### 4.1 registrationManager 云函数
添加 `updateAttendance` 动作，用于更新用户参与状态：

```javascript
// 更新用户参与状态
async function updateAttendance(data) {
  const { registrationId, attendanceStatus, checkedBy } = data;
  
  // 验证参与状态值
  const validStatuses = ['attended', 'absent'];
  if (!validStatuses.includes(attendanceStatus)) {
    throw new Error('无效的参与状态');
  }
  
  // 验证报名记录是否存在
  const registration = await db.collection(REGISTRATION_COLLECTION).doc(registrationId).get();
  if (!registration.data) {
    throw new Error('报名记录不存在');
  }
  
  // 验证活动是否已结束
  const activity = await db.collection(ACTIVITY_COLLECTION).doc(registration.data.activityId).get();
  if (!activity.data) {
    throw new Error('活动不存在');
  }
  
  const activityDate = new Date(activity.data.date);
  const now = new Date();
  if (activityDate > now) {
    throw new Error('活动尚未结束，无法更新参与状态');
  }
  
  // 更新参与状态
  await db.collection(REGISTRATION_COLLECTION).doc(registrationId).update({
    data: {
      attendanceStatus: attendanceStatus,
      checkedBy: checkedBy,
      checkedAt: now
    }
  });
  
  return {
    success: true,
    message: '参与状态更新成功'
  };
}
```

## 5. 前端页面修改

### 5.1 管理员活动详情页
添加参与状态管理功能：
- 活动结束后，管理员可以查看该活动的所有报名用户
- 提供批量或单个更新参与状态的功能
- 显示参与统计（参与人数、未参与人数、参与率）

### 5.2 我的报名页
显示用户的参与状态：
- 已参与：显示绿色图标和文字
- 未参与：显示红色图标和文字
- 待确认：显示灰色图标和文字

### 5.3 活动详情页
显示活动参与统计：
- 总报名人数
- 已参与人数
- 参与率

## 6. 权限控制
- 只有管理员可以更新参与状态
- 普通用户只能查看自己的参与状态
- 使用现有的管理员验证逻辑

## 7. 统计功能
- 参与率统计：`已参与人数 / 总报名人数 * 100%`
- 按活动类型统计参与率
- 按时间段统计参与率

## 8. 实施步骤
1. 扩展 `registrations` 集合的字段
2. 修改 `registrationManager` 云函数，添加 `updateAttendance` 动作
3. 修改管理员页面，添加参与状态管理功能
4. 修改用户页面，显示参与状态
5. 测试功能完整性

## 9. 预期效果
- 管理员可以清晰地管理和统计用户的实际参与情况
- 用户可以查看自己是否被标记为参与
- 系统可以提供准确的参与率数据
- 为活动组织者提供有价值的反馈数据

## 10. 注意事项
- 参与状态只能在活动结束后更新
- 确保数据的一致性和完整性
- 提供友好的用户界面，方便管理员操作
- 考虑批量更新功能，提高管理员的工作效率

通过以上设计，可以有效区分用户是否实际参与了活动，为活动组织者提供有价值的数据支持，同时也让用户了解自己的参与情况。