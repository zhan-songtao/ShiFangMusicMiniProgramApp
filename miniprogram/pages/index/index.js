//index.js
const { login } = require('../../utils/auth');
const cloud = wx.cloud;
const cloudConfig = require('../../cloudConfig.js');

Page({
  data: {
    searchKeyword: '',
    currentTab: '全部',
    tabs: ['全部', '专题歌会', '街头BUSKING', 'MINIPARTY', '节日特别篇', '其它'],
    categoryMap: {
      '全部': '',
      '专题歌会': 'SONG_SESSION',
      '街头BUSKING': 'BUSKING',
      'MINIPARTY': 'MINI_PARTY',
      '节日特别篇': 'FESTIVAL',
      '其它': 'OTHER'
    },
    typeNameMap: {
      'SONG_SESSION': '专题歌会', 'BUSKING': '街头BUSKING',
      'MINI_PARTY': 'MINIPARTY', 'FESTIVAL': '节日特别篇', 'OTHER': '其它'
    },
    typeMap: {
    },
    activities: [],
    upcomingActivities: [],
    pastActivities: [],
    loading: true,
    page: 1,
    pageSize: 10,
    total: 0,
    totalPages: 0,
    hasMoreData: true,
    refreshing: false,
    theme: 'light',
    // Filter popup
    showFilterPopup: false,
    showEntrySheet: false,
    currentFilterType: '',
    currentFilterDate: '',
    filterTypes: [
      { label: '全部', value: '' },
      { label: '专题歌会', value: 'special-concert' },
      { label: '街头BUSKING', value: 'street-busking' },
      { label: 'MINIPARTY', value: 'mini-party' },
      { label: '节日特别篇', value: 'holiday-special' }
    ],
    filterDates: [
      { label: '全部时间', value: '' },
      { label: '今天', value: 'today' },
      { label: '本周', value: 'week' },
      { label: '本月', value: 'month' }
    ]
  },

  onLoad: function() {
    // 获取应用实例
    const app = getApp();
    
    // 云环境已在 app.js 初始化
    this.initTheme();

    // 检查登录状态
    login({
      showLoading: false,
      forceLogin: false
    });

    // 加载活动列表
    this.loadActivities();
  },
  
  // 页面显示时更新主题
  onShow: function() {
    this.initTheme();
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
      
      console.log('首页主题初始化完成:', savedTheme);
    } catch (error) {
      console.error('首页主题初始化失败:', error);
      // 出错时重置为浅色模式
      this.setData({
        theme: 'light'
      });
    }
  },

  // 加载活动列表
  loadActivities: async function(reset = false) {
    var self = this;
    if (reset) {
      this.setData({
        page: 1,
        activities: [],
        hasMoreData: true,
        loading: true
      });
    }

    // 如果没有更多数据或正在加载中，则不再加载
    if (!this.data.hasMoreData && !reset) {
      return;
    }

    const page = reset ? 1 : this.data.page;
    const pageSize = this.data.pageSize;
    const keyword = this.data.searchKeyword || '';
    const type = this.data.categoryMap[this.data.currentTab] || '';

    wx.showLoading({
      title: '加载中...',
    });

    try {
      // 调用云函数获取活动列表
      const res = await wx.cloud.callFunction({
        name: 'activityManager',
        data: {
          action: 'list',
          params: {
            page,
            pageSize,
            type,
            keyword
          }
        }
      });
      
      console.log('获取活动列表结果:', res);
      
      // 尝试处理不同格式的响应数据
      let newActivities = [];
      let total = 0;
      let totalPages = 1;
      
      // 情况1: 响应包含result.success结构
      if (res.result && res.result.success) {
        newActivities = res.result.data?.list || [];
        total = res.result.data?.total || newActivities.length;
        totalPages = res.result.data?.totalPages || 1;
      }
      // 情况2: 响应直接在data.list中（根据调试信息看到的格式）
      else if (res.result && res.result.data && res.result.data.list) {
        newActivities = res.result.data.list || [];
        total = newActivities.length;
        totalPages = Math.ceil(total / this.data.pageSize);
      }
      // 情况3: 云函数返回了直接的数组数据（某些情况下的格式）
      else if (res.result && Array.isArray(res.result)) {
        newActivities = res.result;
        total = newActivities.length;
        totalPages = Math.ceil(total / this.data.pageSize);
      }
      
      console.log('处理后的数据:', newActivities, '总数:', total);
      
      // 合并活动数据
      const activities = reset ? newActivities : [...this.data.activities, ...newActivities];
      
      // 处理活动数据，包括图片URL转换
      const processActivity = async (activity, index) => {
        try {
          // 格式化日期
          let formattedDate = '日期待定';
          const activityDate = activity.date ? new Date(activity.date) : null;
          if (activityDate && !isNaN(activityDate.getTime())) {
            const y = activityDate.getFullYear();
            const m = String(activityDate.getMonth() + 1).padStart(2, '0');
            const d = String(activityDate.getDate()).padStart(2, '0');
            var timeStr = activity.time || '';
            if (activity.endTime) timeStr = timeStr + '-' + activity.endTime;
            formattedDate = m + '.' + d + ' ' + timeStr;
          }
          
          // 计算状态（比较日期，活动当日仍为报名中）
          let status = '报名中';
          const now = new Date();
          const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          const actDay = activityDate && !isNaN(activityDate.getTime())
            ? new Date(activityDate.getFullYear(), activityDate.getMonth(), activityDate.getDate()) : null;
          if (actDay && actDay < today) {
            status = '已结束';
          } else if (activity.maxParticipants && activity.enrolledCount >= activity.maxParticipants) {
            status = '已报满';
          }
          
          // 图片路径暂用原始fileID，稍后批量转换
          let safeImage = activity.image;
          if (!safeImage || safeImage.startsWith('cloud://example-')) {
            safeImage = '/images/avatar.png';
          }
          
          var myOpenid = wx.getStorageSync('openid') || '';
          var typeNameMap = self.data.typeNameMap;
          var typeDisplay = activity.typeName || typeNameMap[activity.type] || activity.type || '未分类';
          return {
            ...activity,
            formattedDate: formattedDate,
            status: status,
            id: activity._id || activity.id || `activity_${index}_${Date.now()}`,
            title: activity.title || '未命名活动',
            description: activity.description || '',
            enrolledCount: activity.enrolledCount || 0,
            image: safeImage,
            organizer: activity.organizer || '拾方音乐',
            isOwn: activity.creatorOpenid === myOpenid,
            typeDisplay: typeDisplay
          };
        } catch (itemError) {
          console.error('处理活动数据时出错:', itemError, activity);
          // 返回基本信息，避免整个列表加载失败
          // 检查并修复图片路径 - 替换无效的云存储路径
          let safeImage = activity.image;
          if (!safeImage || safeImage.startsWith('cloud://example-')) {
            safeImage = '/images/avatar.png';
          }
          
          return {
            id: `error_activity_${index}_${Date.now()}`,
            title: activity.title || '数据异常活动',
            description: activity.description || '',
            formattedDate: '日期待定',
            status: '报名中',
            image: safeImage,
            enrolledCount: 0
          };
        }
      };
      
      // 异步处理所有活动数据
      const processedActivities = await Promise.all(
        activities.map((activity, index) => processActivity(activity, index))
      );

      // 批量获取云存储临时URL（一次API调用替代N次）
      const cloudFileIDs = processedActivities
        .filter(a => a.image && a.image.startsWith('cloud://'))
        .map(a => a.image);
      const uniqueIDs = [...new Set(cloudFileIDs)];

      let tempUrlMap = {};
      if (uniqueIDs.length > 0) {
        try {
          const batchResult = await wx.cloud.getTempFileURL({ fileList: uniqueIDs });
          if (batchResult.fileList) {
            batchResult.fileList.forEach(item => {
              if (item.tempFileURL) tempUrlMap[item.fileID] = item.tempFileURL;
            });
          }
        } catch (e) { console.error('批量获取临时URL失败:', e); }
      }

      // 应用临时URL
      processedActivities.forEach(a => {
        if (a.image && tempUrlMap[a.image]) a.image = tempUrlMap[a.image];
      });

      // 拆分进行中和往期活动
      const upcoming = processedActivities.filter(a => a.status !== '已结束');
      const past = processedActivities.filter(a => a.status === '已结束');

      this.setData({
        activities: processedActivities,
        upcomingActivities: upcoming,
        pastActivities: past,
        total: total,
        totalPages: totalPages,
        hasMoreData: page < totalPages,
        loading: false,
        refreshing: false,
        page: page + 1
      });
      
      console.log('设置的数据:', { activities: processedActivities.length, total, totalPages });
      
      // 如果是首次加载且有数据，给用户成功提示
      if (reset && processedActivities.length > 0 && !this.data.refreshing) {
        wx.showToast({
          title: `成功加载${processedActivities.length}个活动`,
          icon: 'success',
          duration: 1500
        });
      }
      // 如果数据为空，也给用户提示
      else if (reset && processedActivities.length === 0) {
        wx.showToast({
          title: '暂无活动数据',
          icon: 'none',
          duration: 1500
        });
      }
    } catch (error) {
      console.error('获取活动列表失败:', error);
      
      // 显示更友好的错误提示
      let errorMsg = '网络异常，请检查网络连接后重试';
      if (error.message && error.message.includes('request:fail')) {
        errorMsg = '网络连接失败，请检查网络设置';
      } else if (error.message) {
        errorMsg = error.message.length > 15 ? '数据加载失败，请重试' : error.message;
      }
      
      wx.showToast({
        title: errorMsg,
        icon: 'none',
        duration: 2000
      });
      
      this.setData({
        loading: false,
        refreshing: false,
        // 保留现有数据，避免清空用户已看到的内容
        hasMoreData: false
      });
    } finally {
      wx.hideLoading();
      // 结束scroll-view的自定义下拉刷新
      this.setData({ refreshing: false });
    }
  },

  // 搜索输入
  onSearchInput: function(e) {
    this.setData({
      searchKeyword: e.detail.value
    });
  },

  // 执行搜索
  doSearch: function() {
    // 重置页码并重新加载数据
    this.loadActivities(true);
  },

  // 切换标签
  switchTab: function(e) {
    const tab = e.currentTarget.dataset.tab;
    if (tab === this.data.currentTab) {
      return;
    }
    
    this.setData({
      currentTab: tab
    });
    
    // 切换标签后重新加载数据
    this.loadActivities(true);
  },

  // 点击活动卡片
  onActivityClick: function(e) {
    const activityId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: '/pages/activity-detail/activity-detail?id=' + activityId
    });
  },

  // 下拉刷新
  onPullDownRefresh: function() {
    this.setData({
      refreshing: true
    });
    this.loadActivities(true);
  },

  // 上拉加载更多
  onReachBottom: function() {
    if (!this.data.loading && this.data.hasMoreData) {
      this.setData({ loading: true });
      this.loadActivities();
    }
  },

  // 图片加载失败处理
  onImageError: function(e) {
    const index = e.currentTarget.dataset.index;
    const activities = this.data.activities;
    activities[index].image = '/images/avatar.png';
    this.setData({ activities });
  },

  // Filter popup controls
  showFilter: function() {
    this.setData({
      showFilterPopup: true,
      currentFilterType: this.data.typeMap[this.data.currentTab] || '',
      currentFilterDate: this.data.currentFilterDate || ''
    });
  },

  hideFilter: function() {
    this.setData({ showFilterPopup: false });
  },

  stopPropagation: function() {},

  selectFilterType: function(e) {
    this.setData({ currentFilterType: e.currentTarget.dataset.value });
  },

  selectFilterDate: function(e) {
    this.setData({ currentFilterDate: e.currentTarget.dataset.value });
  },

  applyFilter: function() {
    // Map filter type value to tab label
    const typeToTab = {
      '': '全部',
      'special-concert': '专题歌会',
      'street-busking': '街头BUSKING',
      'mini-party': 'MINIPARTY',
      'holiday-special': '节日特别篇',
      'other': '其它'
    };
    const tab = typeToTab[this.data.currentFilterType] || '全部';
    this.setData({
      currentTab: tab,
      currentFilterDate: this.data.currentFilterDate,
      showFilterPopup: false
    });
    this.loadActivities(true);
  },

  resetFilter: function() {
    this.setData({
      currentFilterType: '',
      currentFilterDate: '',
      currentTab: '全部'
    });
    this.loadActivities(true);
  },

  toggleEntrySheet: function() { this.setData({ showEntrySheet: !this.data.showEntrySheet }); },
  hideEntrySheet: function() { this.setData({ showEntrySheet: false }); },
  noopEntry: function() {},
  goEntryApply: async function(e) {
    this.hideEntrySheet();
    var type = e.currentTarget.dataset.type;
    // 检查当前状态：如果有进行中的申请，直接跳转状态页
    try {
      var res = await wx.cloud.callFunction({ name: 'entryManager', data: { action: 'status' } });
      if (res.result && res.result.success && res.result.data) {
        var app = res.result.data;
        if (app.status === 'pending' || app.status === 'approved') {
          wx.navigateTo({ url: '/pages/entry-status/entry-status' });
          return;
        }
      }
    } catch (e) {}
    wx.navigateTo({ url: '/pages/entry-apply/entry-apply?type=' + type });
  },
})
