// 测试脚本，用于在本地模拟云函数导入活动数据
console.log('开始模拟云函数执行...');

// 模拟活动数据
const mockActivities = [
  {
    title: '夏季音乐节',
    date: '2024-07-15T18:00:00Z',
    location: '中央公园',
    description: '一场盛大的夏日音乐盛宴，不容错过！',
    type: '专题歌会',
    image: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&q=80',
    maxParticipants: 200,
    enrolledCount: 56,
    organizer: '音乐协会',
    createdBy: 'admin',
    createdAt: new Date()
  },
  {
    title: '周末派对',
    date: '2024-07-20T20:00:00Z',
    location: 'MEI俱乐部',
    description: '放松心情，享受周末美好时光！',
    type: 'MEIPARTY',
    image: 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&q=80',
    maxParticipants: 100,
    enrolledCount: 78,
    organizer: 'MEI团队',
    createdBy: 'admin',
    createdAt: new Date()
  },
  {
    title: '街头艺术表演',
    date: '2024-07-22T16:00:00Z',
    location: '市中心广场',
    description: '一场充满活力的街头艺术盛宴',
    type: '街头BUSKING',
    image: 'https://images.unsplash.com/photo-1515787636530-7c0da6231fb1?auto=format&fit=crop&q=80',
    maxParticipants: 50,
    enrolledCount: 34,
    organizer: '街头艺术联盟',
    createdBy: 'admin',
    createdAt: new Date()
  },
  {
    title: '迷因创作快闪活动',
    date: '2024-07-25T14:00:00Z',
    location: '创意园区',
    description: '一起创作有趣的迷因，传播快乐！',
    type: '迷因快闪',
    image: 'https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?auto=format&fit=crop&q=80',
    maxParticipants: 30,
    enrolledCount: 28,
    organizer: '创意工作室',
    createdBy: 'admin',
    createdAt: new Date()
  }
];

console.log('模拟活动数据已准备好:');
mockActivities.forEach((activity, index) => {
  console.log(`活动 ${index + 1}: ${activity.title}`);
  console.log(`  类型: ${activity.type}`);
  console.log(`  图片URL: ${activity.image}`);
});

console.log('\n数据导入模拟完成！在实际环境中，这些数据会被写入到云数据库。');
console.log('\n注意事项:');
console.log('1. 数据库中需要activities集合，并确保有image字段索引');
console.log('2. 首页wxml中已修改为使用现有头像图片作为占位图');
console.log('3. 示例数据使用了公开的Unsplash图片URL，可以直接在小程序中显示');
console.log('4. 实际开发中，建议将图片上传到云存储，然后使用云存储的fileID');
