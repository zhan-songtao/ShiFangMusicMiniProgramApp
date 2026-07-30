Page({
  data: {
    users: [],
    filteredUsers: [],
    adminCount: 0,
    activeCount: 0,
    keyword: '',
    showDetailModal: false,
    currentUser: {},
    isLoading: true
  },

  onLoad() {
    var adminToken = wx.getStorageSync('adminToken');
    if (!adminToken) {
      wx.showToast({ title: '请先通过管理验证', icon: 'none' });
      setTimeout(function() { wx.navigateBack(); }, 1500);
      return;
    }
    this.getUserList();
  },

  getUserList() {
    var self = this;
    self.setData({ isLoading: true });

    wx.cloud.callFunction({
      name: 'login',
      data: { action: 'getUsers', adminToken: wx.getStorageSync('adminToken') },
      success: function(res) {
        if (res.result && res.result.success) {
          var users = (res.result.users || []).map(function(user) {
            return {
              id: user._id,
              openid: user.openid || '',
              name: user.nickName || '微信用户',
              avatar: user.avatarUrl || '',
              registerTime: user.createTime ? new Date(user.createTime).toLocaleString() : '',
              lastLoginTime: user.lastLoginTime ? new Date(user.lastLoginTime).toLocaleString() : '',
              loginCount: user.loginCount || 0,
              userType: user.userType || 'user',
              status: user.status || 'active'
            };
          });
          self.setData({
            users: users,
            filteredUsers: users,
            adminCount: users.filter(function(u) { return u.userType === 'admin'; }).length,
            activeCount: users.filter(function(u) { return u.status === 'active'; }).length,
            isLoading: false
          });
        } else {
          wx.showToast({ title: '获取失败', icon: 'none' });
          self.setData({ isLoading: false });
        }
      },
      fail: function() {
        wx.showToast({ title: '获取失败', icon: 'none' });
        self.setData({ isLoading: false });
      }
    });
  },

  onSearch: function(e) {
    var kw = e.detail.value.toLowerCase();
    var filtered = this.data.users.filter(function(u) {
      return u.name.toLowerCase().indexOf(kw) !== -1;
    });
    this.setData({ keyword: kw, filteredUsers: filtered });
  },

  onToggleUserStatus: function(e) {
    var self = this;
    var id = e.currentTarget.dataset.id;
    var user = self.data.users.find(function(u) { return u.id === id; });
    if (!user) return;

    var newStatus = user.status === 'active' ? 'disabled' : 'active';

    wx.cloud.callFunction({
      name: 'login',
      data: {
        action: 'updateUserStatus',
        adminToken: wx.getStorageSync('adminToken'),
        userId: id,
        status: newStatus
      },
      success: function(res) {
        if (res.result && res.result.success) {
          var users = self.data.users.map(function(u) {
            if (u.id === id) return Object.assign({}, u, { status: newStatus });
            return u;
          });
          self.setData({
            users: users,
            filteredUsers: self.data.keyword
              ? users.filter(function(u) { return u.name.toLowerCase().indexOf(self.data.keyword) !== -1; })
              : users,
            currentUser: Object.assign({}, user, { status: newStatus }),
            activeCount: users.filter(function(u) { return u.status === 'active'; }).length
          });
          wx.showToast({ title: newStatus === 'active' ? '已启用' : '已禁用', icon: 'success' });
        }
      }
    });
  },

  onViewUserDetail: function(e) {
    var id = e.currentTarget.dataset.id;
    var user = this.data.users.find(function(u) { return u.id === id; });
    if (user) {
      this.setData({ showDetailModal: true, currentUser: user });
    }
  },

  onPromoteAdmin: function(e) {
    var self = this;
    var openid = e.currentTarget.dataset.openid;
    if (!openid) return;

    wx.showModal({
      title: '设为管理员',
      content: '确定将该用户设为管理员吗？',
      success: function(res) {
        if (res.confirm) {
          wx.cloud.callFunction({
            name: 'login',
            data: {
              action: 'addAdmin',
              adminToken: wx.getStorageSync('adminToken'),
              targetOpenid: openid
            },
            success: function(result) {
              if (result.result && result.result.success) {
                wx.showToast({ title: '已设为管理员', icon: 'success' });
                self.getUserList();
                self.setData({ showDetailModal: false });
              } else {
                wx.showToast({ title: result.result.message || '失败', icon: 'none' });
              }
            },
            fail: function() {
              wx.showToast({ title: '操作失败', icon: 'none' });
            }
          });
        }
      }
    });
  },

  onCloseDetailModal: function() {
    this.setData({ showDetailModal: false });
  }
});
