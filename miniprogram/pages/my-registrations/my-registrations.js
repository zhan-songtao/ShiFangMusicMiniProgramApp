// my-registrations.js
const { checkLogin, getOpenid } = require('../../utils/auth');
const { registrationService } = require('../../utils/cloud');

Page({
  data: {
    registrations: [], // 用户报名列表
    filteredRegistrations: [], // 过滤后的报名列表
    loading: true, // 加载状态
    page: 1, // 当前页码
    pageSize: 10, // 每页数量
    hasMore: true, // 是否有更多数据
    activeTab: 'all', // 当前选中的标签页
    searchKeyword: '', // 搜索关键词
    theme: 'light'
  },

  onLoad: async function() {
    this.initTheme();
    // 检查登录状态
    const isLoggedIn = await checkLogin();
    if (isLoggedIn) {
      // 加载报名记录
      this.loadRegistrations();
    } else {
      this.setData({ loading: false });
    }
  },

  goBack: function() { wx.navigateBack(); },

  onShow: function() {
    if (this.data.loading === false) {
      this.refreshRegistrations();
    }
  },

  /**
   * 加载报名记录
   */
  loadRegistrations: async function() {
    try {
      const openid = getOpenid();
      if (!openid) {
        this.setData({ loading: false });
        return;
      }

      // 调用云函数获取用户报名记录
      const result = await registrationService.getUserRegistrations({
        page: this.data.page,
        pageSize: this.data.pageSize
      });

      if (result.success) {
        // 处理获取到的数据，确保registrations是数组
        // 注意：云函数返回的数据格式是 { list: [...], total: ... }，所以需要提取list字段
        let registrations = Array.isArray(result.data?.list) ? result.data.list : [];
        
        // 只保留已报名的记录，过滤掉已取消的记录
        registrations = registrations.filter(item => item && item.status !== 'cancelled');
        
        // 确保当前的registrations是数组
        const currentRegistrations = Array.isArray(this.data.registrations) ? this.data.registrations : [];
        
        // 如果是第一页，则替换数据；否则追加数据
        const newRegistrations = this.data.page === 1 ? 
          registrations : 
          [...currentRegistrations, ...registrations];
        
        this.setData({
          registrations: newRegistrations,
          hasMore: registrations.length === this.data.pageSize,
          loading: false
        });
        
        // 过滤报名记录
        this.filterRegistrations();
      } else {
        wx.showToast({
          title: result.message || '加载失败',
          icon: 'none'
        });
        this.setData({ loading: false });
      }
    } catch (error) {
      console.error('加载报名记录失败:', error);
      wx.showToast({
        title: '加载失败，请稍后重试',
        icon: 'none'
      });
      this.setData({ loading: false });
    }
  },

  /**
   * 刷新报名记录
   */
  refreshRegistrations: function() {
    this.setData({
      page: 1,
      hasMore: true,
      loading: true
    });
    this.loadRegistrations();
  },

  /**
   * 加载更多报名记录
   */
  loadMore: function() {
    if (!this.data.loading && this.data.hasMore) {
      this.setData({
        page: this.data.page + 1,
        loading: true
      });
      this.loadRegistrations();
    }
  },

  /**
   * 过滤报名记录
   */
  filterRegistrations: function() {
    // 确保registrations是数组
    const registrations = Array.isArray(this.data.registrations) ? this.data.registrations : [];
    let filtered = [...registrations];
    
    // 根据搜索关键词过滤
    if (this.data.searchKeyword) {
      const keyword = this.data.searchKeyword.toLowerCase();
      filtered = filtered.filter(item => 
        item && item.activityTitle && item.activityTitle.toLowerCase().includes(keyword)
      );
    }
    
    // 根据标签页过滤
    const now = new Date();
    console.log('过滤前的报名记录:', filtered);
    console.log('当前时间:', now);
    
    filtered = filtered.filter(item => {
      if (!item) {
        return false;
      }
      
      // 处理活动日期，提取ISO格式的日期部分
      let activityDate = now;
      if (item.activityDate) {
        // 从活动日期字符串中提取ISO格式的日期部分
        const isoDateMatch = item.activityDate.match(/(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)/);
        if (isoDateMatch && isoDateMatch[1]) {
          activityDate = new Date(isoDateMatch[1]);
        } else {
          // 如果无法提取ISO日期，则尝试直接解析
          activityDate = new Date(item.activityDate);
        }
      }
      
      console.log('活动记录:', {
        title: item.activityTitle,
        status: item.status,
        activityDate: activityDate,
        isFuture: activityDate > now
      });
      
      // 只显示已报名的记录，过滤掉已取消的记录
      // 注意：状态可能是cancelled或其他表示取消的值
      if (item.status === 'cancelled' || item.status === '已取消' || item.status === 'cancel') {
        return false;
      }
      
      switch (this.data.activeTab) {
        case 'pending':
          // 待参与：活动日期未过期
          return activityDate > now;
        case 'completed':
          // 已完成：活动日期已过期
          return activityDate <= now;
        case 'expired':
          // 已过期：活动日期已过期
          return activityDate <= now;
        case 'all':
        default:
          // 全部：显示所有非取消的记录
          return true;
      }
    });
    
    console.log('过滤后的报名记录:', filtered);
    
    this.setData({
      filteredRegistrations: filtered
    });
  },

  /**
   * 标签页切换
   */
  onTabChange: function(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({
      activeTab: tab
    });
    this.filterRegistrations();
  },

  /**
   * 搜索输入
   */
  onSearchInput: function(e) {
    this.setData({
      searchKeyword: e.detail.value
    });
  },

  /**
   * 搜索确认
   */
  onSearchConfirm: function() {
    this.filterRegistrations();
  },

  /**
   * 跳转到活动详情页
   */
  goToActivityDetail: function(e) {
    const activityId = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: '/pages/activity-detail/activity-detail?id=' + activityId
    });
  },

  /**
   * 跳转到活动列表页
   */
  goToActivities: function() {
    wx.navigateTo({
      url: '/pages/activities/activities'
    });
  },

  /**
   * 取消报名
   */
  cancelRegistration: function(e) {
    const registrationId = e.currentTarget.dataset.id;
    const index = e.currentTarget.dataset.index;
    
    wx.showModal({
      title: '确认取消',
      content: '确定要取消该活动的报名吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            wx.showLoading({ title: '处理中...' });
            
            // 调用云函数取消报名
            const result = await registrationService.cancelRegistration({
              registrationId: registrationId
            });
            
            wx.hideLoading();
            
            if (result.success) {
              // 更新本地数据
              const registrations = this.data.registrations;
              const registrationIndex = registrations.findIndex(item => item._id === registrationId);
              if (registrationIndex !== -1) {
                registrations[registrationIndex].status = 'cancelled';
                
                this.setData({
                  registrations: registrations
                });
                
                // 重新过滤报名记录
                this.filterRegistrations();
                
                wx.showToast({
                  title: '取消成功',
                  icon: 'success'
                });
              }
            } else {
              wx.showToast({
                title: result.message || '取消失败',
                icon: 'none'
              });
            }
          } catch (error) {
            console.error('取消报名失败:', error);
            wx.hideLoading();
            wx.showToast({
              title: '取消失败，请稍后重试',
              icon: 'none'
            });
          }
        }
      }
    });
  },

  /**
   * 下拉刷新
   */
  onPullDownRefresh: function() {
    this.refreshRegistrations();
    wx.stopPullDownRefresh();
  },

  /**
   * 返回上一页
   */
  onBack: function() {
    wx.navigateBack();
  },

  initTheme: function() {
    var theme = wx.getStorageSync('theme') || 'light';
    this.setData({ theme: theme });
  },

  /**
   * 上拉加载更多
   */
  onReachBottom: function() {
    this.loadMore();
  }
});