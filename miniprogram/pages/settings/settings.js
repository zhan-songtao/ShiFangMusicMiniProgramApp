// settings.js
const app = getApp();

Page({
  data: {
    // 主题：light 或 dark
    theme: 'light',
    // 缓存大小
    cacheSize: '0KB'
  },

  onLoad: function() {
    // 从本地存储获取主题设置
    this.initTheme();
    // 计算缓存大小
    this.calculateCacheSize();
  },

  /**
   * 初始化主题设置
   */
  initTheme: function() {
    try {
      // 从本地存储获取主题
      const savedTheme = wx.getStorageSync('theme') || 'light';
      this.setData({
        theme: savedTheme
      });
      // 更新全局主题
      this.updateGlobalTheme(savedTheme);
    } catch (error) {
      console.error('初始化主题失败:', error);
      // 出错时重置为浅色模式
      this.setData({
        theme: 'light'
      });
      this.updateGlobalTheme('light');
    }
  },

  /**
   * 主题切换事件处理
   */
  onThemeChange: function(e) {
    try {
      // 获取切换后的主题
      const isDark = e.detail.value;
      const newTheme = isDark ? 'dark' : 'light';
      
      // 更新页面主题
      this.setData({
        theme: newTheme
      });
      
      // 保存主题到本地存储
      wx.setStorageSync('theme', newTheme);
      
      // 更新全局主题
      this.updateGlobalTheme(newTheme);
      
      // 提示用户主题已切换
      wx.showToast({
        title: isDark ? '深色模式已开启' : '浅色模式已开启',
        icon: 'success',
        duration: 2000
      });
      
      console.log('主题已切换为:', newTheme);
      
      // 模拟页面切换，确保所有页面都能获取最新主题
      // 这里使用setTimeout确保主题已保存到本地存储
      setTimeout(() => {
        // 刷新当前页面
        this.initTheme();
      }, 100);
    } catch (error) {
      console.error('切换主题失败:', error);
      wx.showToast({
        title: '切换主题失败',
        icon: 'none'
      });
    }
  },

  /**
   * 更新全局主题
   */
  updateGlobalTheme: function(theme) {
    if (app.globalData) {
      app.globalData.theme = theme;
    }

    wx.setBackgroundColor({
      backgroundColor: theme === 'dark' ? '#FFFFFF' : '#FFFFFF'
    });

    wx.setNavigationBarColor({
      frontColor: theme === 'dark' ? '#ffffff' : '#000000',
      backgroundColor: theme === 'dark' ? '#FFFFFF' : '#1A1A1A'
    });
  },

  /**
   * 计算缓存大小
   */
  calculateCacheSize: function() {
    try {
      // 获取本地缓存大小
      wx.getStorageInfo({
        success: (res) => {
          // 将字节转换为KB
          const cacheSize = Math.ceil(res.currentSize / 1024);
          this.setData({
            cacheSize: `${cacheSize}KB`
          });
        },
        fail: (error) => {
          console.error('获取缓存大小失败:', error);
          this.setData({
            cacheSize: '0KB'
          });
        }
      });
    } catch (error) {
      console.error('计算缓存大小失败:', error);
      this.setData({
        cacheSize: '0KB'
      });
    }
  },

  /**
   * 清除缓存
   */
  onClearCache: function() {
    wx.showModal({
      title: '清除缓存',
      content: '将清除临时图片缓存和冗余数据，不会影响登录状态和收藏。',
      success: (res) => {
        if (res.confirm) {
          try {
            // 保留用户关键数据
            var preserveKeys = [
              'user_info', 'openid', 'is_logged_in', 'isAdmin',
              'adminToken', 'adminInfo', 'theme', 'favorites', 'favoritesCount'
            ];
            var saved = {};
            preserveKeys.forEach(function(k) {
              var v = wx.getStorageSync(k);
              if (v !== '' && v !== undefined && v !== null) saved[k] = v;
            });

            wx.clearStorageSync();

            // 恢复关键数据
            Object.keys(saved).forEach(function(k) {
              wx.setStorageSync(k, saved[k]);
            });

            this.calculateCacheSize();
            wx.showToast({ title: '缓存已清除', icon: 'success', duration: 2000 });
          } catch (error) {
            console.error('清除缓存失败:', error);
            wx.showToast({ title: '清除缓存失败', icon: 'none' });
          }
        }
      }
    });
  },

  /**
   * 跳转到关于我们页面
   */
  onGoToAbout: function() {
    wx.navigateTo({
      url: '/pages/about/about'
    });
  }
});