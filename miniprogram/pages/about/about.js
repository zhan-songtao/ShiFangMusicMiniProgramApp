Page({
  data: { theme: 'light' },
  onLoad: function() { this.initTheme(); },
  onShow: function() { this.initTheme(); },
  initTheme: function() {
    this.setData({ theme: wx.getStorageSync('theme') || 'light' });
  }
});
