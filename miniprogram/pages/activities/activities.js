// activities.js
const { checkLogin, login } = require('../../utils/auth');
Page({
  data: {
    activities: [],
    isLoading: false,
    categories: [
      { id: '', name: '全部' },
      { id: 'special-concert', name: '专题歌会' },
      { id: 'street-busking', name: '街头BUSKING' },
      { id: 'mini-party', name: 'MINIPARTY' },
      { id: 'holiday-special', name: '节日特别篇' }
    ],
    activeCategory: ''
  },

  onLoad: function () {
    // 加载活动数据
    this.loadActivities();
  },

  // 跳转到活动详情页
  goToActivityDetail: function(e) {
    const activityId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: '/pages/activity-detail/activity-detail?id=' + activityId
    })
  },

  // 下拉刷新
  onPullDownRefresh: function() {
    this.loadActivities();
  },

  // 分类切换
  onCategoryChange: function(e) {
    const categoryId = e.currentTarget.dataset.id;
    this.setData({
      activeCategory: categoryId,
      activities: [] // 清空当前活动列表
    });
    this.loadActivities();
  },

  // 加载活动数据
  loadActivities: function() {
    this.setData({ isLoading: true });
    
    wx.cloud.callFunction({
      name: 'activityManager',
      data: {
        action: 'list',
        params: {
          page: 1,
          pageSize: 20,
          type: this.data.activeCategory // 添加分类筛选参数
        }
      },
      success: (res) => {
        if (res.result.success) {
          // 将数据库返回的_id转换为id，保持与前端代码兼容
          const activities = res.result.data.list.map(item => ({
            ...item,
            id: item._id // 转换_id为id
          }));
          this.setData({ activities });
        } else {
          wx.showToast({
            title: '加载活动失败',
            icon: 'none'
          });
        }
      },
      fail: (err) => {
        console.error('调用云函数失败:', err);
        wx.showToast({
          title: '服务器错误',
          icon: 'none'
        });
      },
      complete: () => {
        this.setData({ isLoading: false });
        wx.stopPullDownRefresh(); // 在数据加载完成后结束下拉刷新
      }
    });
  }
})