// announcement.js
const cloud = wx.cloud;
const cloudConfig = require('../../cloudConfig.js');

Page({
  data: {
    searchKeyword: '',
    announcements: [], // 公告列表
    loading: false,
    hasMore: true,
    page: 1,
    pageSize: 20,
    // 主题设置：light 或 dark
    theme: 'light'
  },

  onLoad: function() {
    // 获取应用实例
    const app = getApp();
    
    // 使用全局云环境配置，避免重复初始化
    // 云环境已在 app.js 初始化
    this.initTheme();
    
    // 加载公告数据
    this.loadAnnouncements();
  },
  
  onShow: function() {
    // 页面显示时刷新主题和数据
    this.initTheme();
    if (this.data.announcements.length === 0) {
      this.loadAnnouncements();
    }
  },
  
  /**
   * 初始化主题
   */
  initTheme: function() {
    try {
      // 从本地存储获取主题
      const savedTheme = wx.getStorageSync('theme') || 'light';
      
      // 更新页面主题
      this.setData({
        theme: savedTheme
      });
      
      console.log('公告页面主题初始化完成:', savedTheme);
    } catch (error) {
      console.error('公告页面主题初始化失败:', error);
      // 出错时重置为浅色模式
      this.setData({
        theme: 'light'
      });
    }
  },

  // 加载公告数据
  loadAnnouncements: function() {
    if (this.data.loading || !this.data.hasMore) {
      return Promise.resolve();
    }
    
    this.setData({
      loading: true
    });
    
    wx.showLoading({
      title: '加载中...',
    });
    
    // 返回Promise，确保下拉刷新可以正确结束
    return new Promise((resolve, reject) => {
      // 调用云函数获取公告列表
      cloud.callFunction({
        name: 'announcementManager',
        data: {
          action: 'list',
          data: {
            page: this.data.page,
            pageSize: this.data.pageSize,
            keyword: this.data.searchKeyword
          }
        }
      }).then(res => {
        console.log('获取公告列表结果:', res);
        
        if (res.result && res.result.success) {
          const newAnnouncements = res.result.data.list || [];
          const hasMore = this.data.page * this.data.pageSize < res.result.data.total;
          
          this.setData({
            announcements: this.data.page === 1 ? newAnnouncements : [...this.data.announcements, ...newAnnouncements],
            hasMore: hasMore,
            loading: false
          });
        } else {
          wx.showToast({
            title: res.result.message || '获取公告失败',
            icon: 'none'
          });
          this.setData({
            loading: false
          });
        }
        resolve();
      }).catch(error => {
        console.error('获取公告列表失败:', error);
        wx.showToast({
          title: '网络异常，请重试',
          icon: 'none'
        });
        this.setData({
          loading: false
        });
        reject(error);
      }).finally(() => {
        wx.hideLoading();
      });
    });
  },

  // 搜索输入
  onSearchInput: function(e) {
    this.setData({
      searchKeyword: e.detail.value
    });
  },

  // 执行搜索
  doSearch: function() {
    // 重置页码，重新加载数据
    this.setData({
      page: 1,
      hasMore: true,
      announcements: []
    });
    
    // 执行搜索
    this.loadAnnouncements();
  },

  // 点击公告项
  onAnnouncementClick: function(e) {
    const announcementId = e.currentTarget.dataset.id;
    // 跳转到公告详情页
    wx.navigateTo({
      url: '/pages/announcement-detail/announcement-detail?id=' + announcementId
    });
  },
  
  // 下拉刷新
  onPullDownRefresh: function() {
    this.setData({
      page: 1,
      hasMore: true,
      announcements: []
    });
    
    this.loadAnnouncements().then(() => {
      wx.stopPullDownRefresh();
    });
  },
  
  // 上拉加载更多
  onReachBottom: function() {
    if (!this.data.loading && this.data.hasMore) {
      this.setData({
        page: this.data.page + 1
      });
      this.loadAnnouncements();
    }
  }
});