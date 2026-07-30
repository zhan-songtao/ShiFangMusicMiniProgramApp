Page({
  data: {
    brandName: '拾方音乐',
    subtitle: '探索城市音乐的无限可能'
  },

  onLoad: function () {
    // Auto-navigate to home after 1.5 seconds
    setTimeout(() => {
      wx.switchTab({
        url: '/pages/index/index'
      });
    }, 1500);
  }
});
