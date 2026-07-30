Page({
  data: {
    username: '',
    password: ''
  },

  onUsernameInput(e) {
    this.setData({ username: e.detail.value });
  },

  onPasswordInput(e) {
    this.setData({ password: e.detail.value });
  },

  onLogin() {
    const { username, password } = this.data;

    if (!username || !password) {
      wx.showToast({ title: '请输入用户名和密码', icon: 'none' });
      return;
    }

    wx.cloud.callFunction({
      name: 'login',
      data: {
        action: 'adminLogin',
        username: username,
        password: password
      },
      success: (res) => {
        if (res.result && res.result.success) {
          // 保存管理员token和基本信息
          wx.setStorageSync('adminToken', res.result.adminToken);
          wx.setStorageSync('isAdmin', true);
          wx.setStorageSync('adminInfo', res.result.adminInfo);
          wx.showToast({
            title: '登录成功',
            icon: 'success',
            duration: 1500,
            success: () => {
              setTimeout(() => {
                wx.navigateTo({ url: '/pages/admin-home/admin-home' });
              }, 1500);
            }
          });
        } else {
          wx.showToast({
            title: res.result ? res.result.message : '登录失败',
            icon: 'none'
          });
        }
      },
      fail: (err) => {
        console.error('调用云函数失败:', err);
        wx.showToast({ title: '服务器错误', icon: 'none' });
      }
    });
  }
});
