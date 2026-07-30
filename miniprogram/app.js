// app.js
const cloudConfig = require('./cloudConfig.js');

App({
  onLaunch: function () {
    this.globalData = {
      cloudConfig: cloudConfig,
      env: cloudConfig.envId,
      theme: 'light',
      brandName: '拾方音乐'
    };

    this.initTheme();

    if (!wx.cloud) {
      console.error("请使用 2.2.3 或以上的基础库以使用云能力");
    } else {
      wx.cloud.init({
        env: cloudConfig.envId,
        traceUser: true,
        timeout: 30000
      });

      if (cloudConfig.debug) {
        console.log('云环境初始化成功:', cloudConfig.envId);
      }

      this.initDatabaseCollections();
    }
  },

  initTheme: function() {
    try {
      const savedTheme = wx.getStorageSync('theme') || 'light';
      this.globalData.theme = savedTheme;
      this.updateTheme(savedTheme);
    } catch (error) {
      console.error('主题初始化失败:', error);
    }
  },

  updateTheme: function(theme) {
    wx.setBackgroundColor({
      backgroundColor: theme === 'dark' ? '#FFFFFF' : '#FFFFFF'
    });
    wx.setNavigationBarColor({
      frontColor: theme === 'dark' ? '#ffffff' : '#000000',
      backgroundColor: theme === 'dark' ? '#FFFFFF' : '#1A1A1A'
    });
  },
  
  // 初始化数据库集合
  async initDatabaseCollections() {
    try {
      if (cloudConfig.debug) {
        console.log('开始初始化数据库集合...');
      }
      
      try {
        // 调用数据库初始化云函数
        const result = await wx.cloud.callFunction({
          name: 'initDatabase',
          data: {}
        });
        
        if (result.result && result.result.success) {
          if (cloudConfig.debug) {
            console.log('数据库集合初始化完成:', result.result.data.collections);
          }
        } else {
          console.error('数据库集合初始化失败:', result.result ? result.result.message : '未知错误');
        }
      } catch (error) {
        // 容错处理：如果云函数调用失败，只记录错误，不尝试直接创建集合
        console.warn('调用数据库初始化云函数失败:', error.message);
      }
    } catch (error) {
      console.error('数据库初始化整体失败:', error.message);
    }
  }
});