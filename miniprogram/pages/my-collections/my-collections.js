// my-collections.js
const { checkLogin, getOpenid } = require('../../utils/auth');

Page({
  data: {
    collections: [],
    loading: true,
    theme: 'light'
  },

  onLoad: async function() {
    this.initTheme();
    // 检查登录状态
    const isLoggedIn = await checkLogin();
    if (isLoggedIn) {
      // 加载收藏记录
      this.loadCollections();
    } else {
      this.setData({ loading: false });
    }
  },

  onShow: function() {
    // 页面显示时刷新数据
    if (this.data.loading === false) {
      this.loadCollections();
    }
  },

  // 加载收藏记录（使用本地存储）
  loadCollections: async function() {
    var self = this;
    try {
      self.setData({ loading: true });

      // 优先云函数，失败降级本地存储
      try {
        var res = await wx.cloud.callFunction({
          name: 'collectionManager',
          data: { action: 'list', data: {} }
        });
        if (res.result && res.result.success) {
          var list = (res.result.data || []).map(function(item) {
            if (item.date) {
              var dt = new Date(item.date);
              if (!isNaN(dt.getTime())) {
                item.date = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
              }
            }
            item.activityId = item._id || item.activityId;
            item.id = item._id || item.id;
            return item;
          });
          self.setData({ collections: list, loading: false });
          return;
        }
      } catch (e) {
        console.log('collectionManager 未部署，使用本地存储');
      }

      // 降级：本地存储 + 扫描活动列表
      var favs = wx.getStorageSync('favorites') || [];
      if (favs.length === 0) { self.setData({ collections: [], loading: false }); return; }

      var actRes = await wx.cloud.callFunction({
        name: 'activityManager',
        data: { action: 'list', data: { page: 1, pageSize: 100 } }
      });
      var all = (actRes.result && actRes.result.data && actRes.result.data.list) || [];
      var collections = [];
      favs.forEach(function(id) {
        var a = all.find(function(act) { return act._id === id || act.id === id; });
        if (a) {
          if (a.date) { var dt = new Date(a.date); if (!isNaN(dt.getTime())) a.date = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0'); }
          collections.push(Object.assign({}, a, { activityId: a._id || a.id, id: a._id || a.id }));
        }
      });
      self.setData({ collections: collections, loading: false });
    } catch (error) {
      console.error('加载收藏失败:', error);
      this.setData({ collections: [], loading: false });
    }
  },

  // 点击收藏的活动卡片
  onCollectionClick: function(e) {
    const activityId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: '/pages/activity-detail/activity-detail?id=' + activityId
    });
  },

  onCancelCollection: function(e) {
    var activityId = e.currentTarget.dataset.activityId;
    var index = e.currentTarget.dataset.index;
    var self = this;

    wx.showModal({
      title: '确认取消',
      content: '确定要取消收藏该活动吗？',
      success: function(res) {
        if (res.confirm) {
          var doRemove = function() {
            var list = self.data.collections;
            list.splice(index, 1);
            self.setData({ collections: list });
            wx.showToast({ title: '已取消', icon: 'success' });
          };
          wx.cloud.callFunction({
            name: 'collectionManager',
            data: { action: 'cancel', data: { activityId: activityId } },
            success: function(result) {
              if (result.result && result.result.success) { doRemove(); }
              else { wx.showToast({ title: '取消失败', icon: 'none' }); }
            },
            fail: function() {
              // 云函数未部署，降级本地存储
              var favs = wx.getStorageSync('favorites') || [];
              favs = favs.filter(function(id) { return id !== activityId; });
              wx.setStorageSync('favorites', favs);
              doRemove();
            }
          });
        }
      }
    });
  },

  // 去浏览活动
  goToActivities: function() {
    wx.switchTab({
      url: '/pages/index/index'
    });
  },

  goBack: function() { wx.navigateBack(); },

  initTheme: function() {
    var theme = wx.getStorageSync('theme') || 'light';
    this.setData({ theme: theme });
  },

  // 下拉刷新
  onPullDownRefresh: function() {
    this.loadCollections();
    wx.stopPullDownRefresh();
  }
});