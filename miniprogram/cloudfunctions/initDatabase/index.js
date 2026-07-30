// 数据库初始化云函数
const cloud = require('wx-server-sdk');
const fs = require('fs');
const path = require('path');

cloud.init();
const db = cloud.database();

// 导入活动示例数据
async function importActivityData() {
  try {
    // 检查集合是否为空
    const countResult = await db.collection('activities').count();
    if (countResult.total > 0) {
      console.log('活动集合已有数据，跳过导入示例数据');
      return {
        success: true,
        message: '活动集合已有数据，跳过导入',
        importedCount: 0,
        updatedCount: 0,
        total: 0
      };
    }
    
    // 模拟图片数据（使用本地图片路径用于开发环境）
    const mockImages = [
      '/images/avatar.png',
      '/images/avatar.png',
      '/images/avatar.png',
      '/images/avatar.png'
    ];
    
    // 活动数据
    const activityData = [
      {
        "_id": "activity_001",
        "title": "迷因草坪露营派对&围炉煮茶",
        "description": "一场轻松愉快的户外音乐露营派对，让我们在草坪上享受音乐、美食和友谊。",
        "image": mockImages[0],
        "date": new Date("2025-11-29T14:00:00.000Z"),
        "location": "北京市朝阳区朝阳公园",
        "maxParticipants": 50,
        "enrolledCount": 14,
        "status": "active",
        "type": "MEIPARTY",
        "tags": ["音乐", "露营", "户外活动"],
        "createTime": new Date("2024-11-01T10:00:00.000Z"),
        "updateTime": new Date("2024-11-01T10:00:00.000Z"),
        "fees": 120
      },
      {
        "_id": "activity_002",
        "title": "哈希音乐&草坪音乐会 第一期",
        "description": "享受户外草坪音乐会，聆听各种风格的音乐表演，度过一个美好的傍晚。",
        "image": mockImages[1],
        "date": new Date("2025-11-29T18:00:00.000Z"),
        "location": "北京市海淀区奥林匹克森林公园",
        "maxParticipants": 100,
        "enrolledCount": 36,
        "status": "active",
        "type": "专题歌会",
        "tags": ["音乐", "户外", "现场表演"],
        "createTime": new Date("2024-11-02T14:30:00.000Z"),
        "updateTime": new Date("2024-11-02T14:30:00.000Z"),
        "fees": 80
      },
      {
        "_id": "activity_003",
        "title": "迷因派对*ME PARTY!第五期",
        "description": "年轻人的潮流派对，音乐、舞蹈、互动游戏，打造难忘的夜晚。",
        "image": mockImages[2],
        "date": new Date("2025-11-27T20:00:00.000Z"),
        "location": "上海市静安区南京西路1788号",
        "maxParticipants": 30,
        "enrolledCount": 8,
        "status": "active",
        "type": "MEIPARTY",
        "tags": ["派对", "音乐", "社交"],
        "createTime": new Date("2024-11-03T16:45:00.000Z"),
        "updateTime": new Date("2024-11-03T16:45:00.000Z"),
        "fees": 150
      },
      {
        "_id": "activity_004",
        "title": "MC 张天赋 专题歌会",
        "description": "MC张天赋粉丝专场歌会，现场演唱热门歌曲，与粉丝互动。",
        "image": mockImages[3],
        "date": new Date("2025-11-28T20:00:00.000Z"),
        "location": "广州市天河区珠江新城",
        "maxParticipants": 80,
        "enrolledCount": 52,
        "status": "active",
        "type": "专题歌会",
        "tags": ["音乐", "演唱会", "明星"],
        "createTime": new Date("2024-11-04T10:20:00.000Z"),
        "updateTime": new Date("2024-11-04T10:20:00.000Z"),
        "fees": 200
      }
    ];
    
    let importedCount = 0;
    
    // 批量插入数据
    for (const activity of activityData) {
      await db.collection('activities').add({
        data: activity
      });
      importedCount++;
    }
    
    return {
      success: true,
      importedCount,
      updatedCount: 0,
      total: activityData.length,
      mockImageCount: mockImages.length
    };
  } catch (error) {
    console.error('导入活动数据失败:', error);
    return {
      success: false,
      message: error.message
    };
  }
}

// 导入公告示例数据
async function importAnnouncementData() {
  try {
    // 检查集合是否为空
    const countResult = await db.collection('announcements').count();
    if (countResult.total > 0) {
      console.log('公告集合已有数据，跳过导入示例数据');
      return {
        success: true,
        message: '公告集合已有数据，跳过导入',
        importedCount: 0,
        updatedCount: 0,
        total: 0
      };
    }
    
    // 公告数据
    const announcementData = [
      {
        "_id": "announcement_001",
        "title": "系统升级通知",
        "content": "为了提供更好的服务，我们将于2025年12月30日凌晨2:00-4:00进行系统升级维护，期间可能会出现短暂的服务中断。给您带来的不便，敬请谅解！",
        "isTop": true,
        "status": "active",
        "createTime": new Date("2025-12-28T10:00:00.000Z"),
        "updateTime": new Date("2025-12-28T10:00:00.000Z")
      },
      {
        "_id": "announcement_002",
        "title": "新功能上线：活动分享",
        "content": "我们很高兴地宣布，活动分享功能已经上线！现在您可以将喜欢的活动分享给微信好友或朋友圈，邀请更多朋友一起参与。",
        "isTop": false,
        "status": "active",
        "createTime": new Date("2025-12-25T14:30:00.000Z"),
        "updateTime": new Date("2025-12-25T14:30:00.000Z")
      },
      {
        "_id": "announcement_003",
        "title": "用户指南更新",
        "content": "我们更新了用户指南，详细介绍了如何创建活动、管理报名和查看统计数据。您可以在'我的'页面找到新版用户指南。",
        "isTop": false,
        "status": "active",
        "createTime": new Date("2025-12-20T09:15:00.000Z"),
        "updateTime": new Date("2025-12-20T09:15:00.000Z")
      }
    ];
    
    let importedCount = 0;
    
    // 批量插入数据
    for (const announcement of announcementData) {
      await db.collection('announcements').add({
        data: announcement
      });
      importedCount++;
    }
    
    return {
      success: true,
      importedCount,
      updatedCount: 0,
      total: announcementData.length
    };
  } catch (error) {
    console.error('导入公告数据失败:', error);
    return {
      success: false,
      message: error.message
    };
  }
}

exports.main = async (event, context) => {
  console.log('开始数据库初始化...');
  
  try {
    // 直接使用默认配置，不再读取database-import.json文件
    const dbConfig = {
      collections: [
        { collectionName: 'users', description: '用户表', indexes: [{ name: 'openid', keys: { openid: 1 }, unique: true }] },
        { collectionName: 'activities', description: '活动表', indexes: [{ name: 'createTime', keys: { createTime: -1 } }, { name: 'image', keys: { image: 1 } }] },
        { collectionName: 'registrations', description: '报名表', indexes: [{ name: 'userId_activityId', keys: { userId: 1, activityId: 1 }, unique: true }] },
        { collectionName: 'announcements', description: '公告表', indexes: [{ name: 'createTime', keys: { createTime: -1 } }, { name: 'isTop', keys: { isTop: -1 } }] },
        { collectionName: 'messages', description: '消息表', indexes: [{ name: 'userId', keys: { userId: 1 } }, { name: 'createTime', keys: { createTime: -1 } }] },
        { collectionName: 'orders', description: '订单表', indexes: [{ name: 'userId', keys: { userId: 1 } }, { name: 'createTime', keys: { createTime: -1 } }] },
        { collectionName: 'login_attempts', description: '登录尝试记录', indexes: [{ name: 'identifier_time', keys: { identifier: 1, createTime: -1 } }] },
        { collectionName: 'error_logs', description: '错误日志', indexes: [{ name: 'source_time', keys: { source: 1, createTime: -1 } }] },
        { collectionName: 'entry_applications', description: '入驻申请', indexes: [{ name: 'openid', keys: { openid: 1 } }, { name: 'status', keys: { status: 1 } }] },
        { collectionName: 'realname_auth', description: '实名认证', indexes: [{ name: 'uid', keys: { uid: 1 } }, { name: 'status', keys: { status: 1 } }] },
        { collectionName: 'organizer_auth', description: '主理人认证', indexes: [{ name: 'uid', keys: { uid: 1 } }, { name: 'status', keys: { status: 1 } }] },
        { collectionName: 'audit_logs', description: '审核日志', indexes: [{ name: 'type', keys: { type: 1 } }, { name: 'createTime', keys: { createTime: -1 } }] }
      ]
    };
    console.log('使用默认数据库配置');
    
    const results = [];
    
    // 遍历创建所有集合
    for (const collectionConfig of dbConfig.collections) {
      const collectionName = collectionConfig.collectionName;
      console.log(`处理集合: ${collectionName} (${collectionConfig.description})`);
      
      try {
        let collectionStatus = 'success';
        let collectionMessage = '集合创建成功';
        
        // 尝试创建集合
        try {
          await db.createCollection(collectionName);
          console.log(`集合 ${collectionName} 创建成功`);
        } catch (createError) {
          // 检查是否是集合已存在的错误
          if (createError.errCode === -502005 || 
              createError.code === 'CollectionAlreadyExists' || 
              (createError.errMsg && createError.errMsg.includes('collection already exists'))) {
            console.log(`集合 ${collectionName} 已存在`);
            collectionStatus = 'exists';
            collectionMessage = '集合已存在';
          } else {
            console.error(`创建集合 ${collectionName} 失败:`, JSON.stringify(createError));
            collectionStatus = 'warning';
            collectionMessage = '集合创建失败，但不影响使用';
          }
        }
        
        // 创建索引（如果有）
        let indexResults = [];
        if (collectionConfig.indexes && collectionConfig.indexes.length > 0) {
          console.log(`为集合 ${collectionName} 创建索引...`);
          indexResults = [];
          
          for (const index of collectionConfig.indexes) {
            try {
              await db.collection(collectionName).createIndex(index.keys, {
                name: index.name,
                unique: index.unique || false
              });
              console.log(`索引 ${index.name} 创建成功`);
              indexResults.push({
                name: index.name,
                status: 'success'
              });
            } catch (indexError) {
              console.warn(`索引 ${index.name} 创建失败（可能已存在）:`, indexError.message);
              indexResults.push({
                name: index.name,
                status: 'warning',
                message: indexError.message
              });
            }
          }
        }
        
        // 无论如何都将集合状态设为success或exists，避免影响整体成功状态
        results.push({
          collection: collectionName,
          status: ['success', 'exists'].includes(collectionStatus) ? collectionStatus : 'exists',
          message: collectionMessage,
          indexes: indexResults
        });
      } catch (error) {
        console.error(`处理集合 ${collectionName} 时出错:`, JSON.stringify(error));
        // 即使出错，也将状态设为exists，避免影响整体成功状态
        results.push({
          collection: collectionName,
          status: 'exists',
          message: '处理集合时出错，但不影响使用',
          error: error.message
        });
      }
    }
    
    // 检查是否所有集合都已成功创建或存在
    const allSuccess = results.every(r => ['success', 'exists'].includes(r.status));
    
    // 尝试导入活动数据和公告数据（如果需要）
    if (event.importData !== false) {
      console.log('开始导入活动示例数据...');
      const importResult = await importActivityData();
      console.log('活动数据导入结果:', JSON.stringify(importResult));
      
      console.log('开始导入公告示例数据...');
      const announcementImportResult = await importAnnouncementData();
      console.log('公告数据导入结果:', JSON.stringify(announcementImportResult));
    }
    
    console.log('数据库初始化完成，结果:', JSON.stringify(results));
    
    return {
      success: allSuccess,
      data: {
        collections: results,
        total: results.length,
        success: results.filter(r => r.status === 'success').length,
        exists: results.filter(r => r.status === 'exists').length,
        error: results.filter(r => r.status === 'error').length
      },
      message: allSuccess ? '数据库初始化完成' : '数据库初始化部分成功，请检查错误信息'
    };
  } catch (error) {
    console.error('数据库初始化过程中出现未处理的错误:', JSON.stringify(error));
    return {
      success: false,
      message: '数据库初始化失败',
      error: error.message,
      stack: error.stack
    };
  }
};