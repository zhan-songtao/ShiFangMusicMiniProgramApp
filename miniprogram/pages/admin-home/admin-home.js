Page({
  data: { stats: {} },

  onLoad() {
    const adminToken = wx.getStorageSync('adminToken');
    if (!adminToken) {
      wx.showToast({ title: '请先通过管理验证', icon: 'none' });
      setTimeout(() => wx.switchTab({ url: '/pages/mine/mine' }), 1500);
      return;
    }
    this.loadQuickStats();
  },

  async loadQuickStats() {
    try {
      var token = wx.getStorageSync('adminToken');
      var [acts, users, regs, dash] = await Promise.all([
        wx.cloud.callFunction({ name: 'activityManager', data: { action: 'list', data: { page: 1, pageSize: 1 } } }),
        wx.cloud.callFunction({ name: 'login', data: { action: 'getUsers', adminToken: token } }),
        wx.cloud.callFunction({ name: 'registrationManager', data: { action: 'userList', data: { page: 1, pageSize: 1 } } }),
        wx.cloud.callFunction({ name: 'auditManager', data: { action: 'dashboard', adminToken: token } })
      ]);
      var d = dash.result && dash.result.success ? dash.result.data : {};
      this.setData({ stats: {
        activities: acts.result?.data?.total || 0,
        users: users.result?.total || 0,
        registrations: regs.result?.total || 0,
        rnPending: d.rnPending || 0,
        orgPending: d.orgPending || 0
      }});
    } catch (e) {
      console.error('加载统计数据失败:', e);
    }
  },

  navigateToActivities() {
    wx.navigateTo({ url: '/pages/admin-activities/admin-activities' });
  },

  navigateToAnnouncements() {
    wx.navigateTo({ url: '/pages/admin-announcements/admin-announcements' });
  },

  navigateToUsers() {
    wx.navigateTo({ url: '/pages/admin-users/admin-users' });
  },

  navigateToAudit() {
    wx.navigateTo({ url: '/pages/admin-audit/admin-audit' });
  },

  navigateToStats() {
    wx.navigateTo({ url: '/pages/admin-stats/admin-stats' });
  },

  onLogout() {
    wx.showModal({
      title: '退出管理',
      content: '确定要退出管理后台吗？',
      success: (res) => {
        if (res.confirm) {
          wx.removeStorageSync('adminToken');
          wx.removeStorageSync('isAdmin');
          wx.removeStorageSync('adminInfo');
          wx.showToast({ title: '已退出', icon: 'success' });
          setTimeout(() => wx.switchTab({ url: '/pages/mine/mine' }), 1500);
        }
      }
    });
  }
});
