// announcement-detail.js
const cloud = wx.cloud;
const cloudConfig = require('../../cloudConfig.js');

Page({
  data: {
    announcement: null,
    loading: true,
    error: ''
  },

  onLoad: function(options) {
    if (!options.id) {
      wx.showToast({
        title: '缺少公告ID',
        icon: 'none'
      });
      setTimeout(() => {
        wx.navigateBack();
      }, 1500);
      return;
    }

    // 获取应用实例
    const app = getApp();
    
    // 使用全局云环境配置，避免重复初始化
    if (!cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
    } else if (!cloud.database()) {
      // 只有在未初始化的情况下才进行初始化
      cloud.init({
        env: cloudConfig.envId || app.globalData.env,
        traceUser: true,
        timeout: 30000
      });
      
      if (cloudConfig.debug) {
        console.log('公告详情页云环境初始化成功:', cloudConfig.envId);
      }
    }

    this.announcementId = options.id;
    this.loadAnnouncementDetail();
  },

  // 加载公告详情
  loadAnnouncementDetail: function() {
    this.setData({
      loading: true,
      error: ''
    });

    wx.showLoading({
      title: '加载中...',
    });

    // 调用云函数获取公告详情
    cloud.callFunction({
      name: 'announcementManager',
      data: {
        action: 'detail',
        data: {
          id: this.announcementId
        }
      }
    }).then(res => {
      console.log('获取公告详情结果:', res);
      
      if (res.result && res.result.success) {
        this.setData({
          announcement: res.result.data,
          loading: false
        });
        
        // 设置页面标题
        wx.setNavigationBarTitle({
          title: res.result.data.title.length > 8 ? res.result.data.title.substring(0, 8) + '...' : res.result.data.title
        });
      } else {
        this.setData({
          error: res.result.message || '获取公告详情失败',
          loading: false
        });
      }
    }).catch(error => {
      console.error('获取公告详情失败:', error);
      this.setData({
        error: '网络异常，请重试',
        loading: false
      });
    }).finally(() => {
      wx.hideLoading();
    });
  },

  // 返回上一页
  onBackPress: function() {
    wx.navigateBack();
  },

  // 分享功能
  onShareAppMessage: function() {
    return {
      title: this.data.announcement ? this.data.announcement.title : '公告详情',
      path: '/pages/announcement-detail/announcement-detail?id=' + this.announcementId
    };
  }
});