// 测试activityManager云函数功能
const cloud = require('wx-server-sdk');
cloud.init();
const db = cloud.database();

/**
 * 测试活动列表功能
 * 这个脚本可以在云开发环境中运行，或者在本地作为测试参考
 */
async function testActivityList() {
  console.log('开始测试活动列表功能...');
  
  try {
    // 测试场景1: 获取所有活动
    console.log('\n测试场景1: 获取所有活动');
    const result1 = await db.collection('activities')
      .orderBy('createTime', 'desc')
      .limit(10)
      .get();
    console.log('获取所有活动结果:', result1.data.length, '个活动');
    
    if (result1.data.length > 0) {
      console.log('第一个活动数据结构:', Object.keys(result1.data[0]));
      console.log('第一个活动标题:', result1.data[0].title);
    }
    
    // 测试场景2: 按类型筛选
    console.log('\n测试场景2: 按类型筛选 - MEIPARTY');
    const result2 = await db.collection('activities')
      .where({ type: 'MEIPARTY' })
      .orderBy('createTime', 'desc')
      .get();
    console.log('获取MEIPARTY类型活动结果:', result2.data.length, '个活动');
    
    // 测试场景3: 搜索功能
    console.log('\n测试场景3: 搜索功能 - 搜索包含"音乐"的活动');
    const keyword = '音乐';
    const result3 = await db.collection('activities')
      .where({
        $or: [
          { title: db.RegExp({ regexp: keyword, options: 'i' }) },
          { description: db.RegExp({ regexp: keyword, options: 'i' }) }
        ]
      })
      .orderBy('createTime', 'desc')
      .get();
    console.log(`搜索包含"${keyword}"的活动结果:`, result3.data.length, '个活动');
    
    // 生成模拟响应，用于前端调试
    console.log('\n生成模拟响应数据...');
    const mockResponse = {
      success: true,
      data: {
        list: result1.data.map(item => ({
          ...item,
          formattedDate: formatDate(item.date),
          status: calculateStatus(item.date, item.maxParticipants, item.enrolledCount),
          id: item._id || item.id
        })),
        total: result1.data.length,
        page: 1,
        pageSize: 10,
        totalPages: 1
      }
    };
    
    console.log('模拟响应数据:', JSON.stringify(mockResponse, null, 2));
    
    console.log('\n测试完成!');
    return mockResponse;
    
  } catch (error) {
    console.error('测试失败:', error);
    return { success: false, error: error.message };
  }
}

// 格式化日期函数
function formatDate(dateString) {
  const date = new Date(dateString);
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${date.getHours()}:${date.getMinutes().toString().padStart(2, '0')}开始`;
}

// 计算活动状态
function calculateStatus(dateString, maxParticipants, enrolledCount) {
  let status = '报名中';
  const now = new Date();
  const activityDate = new Date(dateString);
  
  if (activityDate < now) {
    status = '已结束';
  } else if (maxParticipants && enrolledCount >= maxParticipants) {
    status = '已报满';
  }
  
  return status;
}

// 导出测试函数，便于在不同环境中使用
if (typeof module !== 'undefined') {
  module.exports = {
    testActivityList
  };
}

// 如果直接运行此脚本，则执行测试
if (require.main === module) {
  testActivityList();
}
