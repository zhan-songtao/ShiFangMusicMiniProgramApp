// edit-profile.js
const app = getApp();
const cloud = wx.cloud;
const cloudConfig = require('../../cloudConfig.js');
const auth = require('../../utils/auth');

Page({
  data: {
    userInfo: {},
    isLoading: false,
    avatarTempPath: '',
    theme: 'light'
  },

  onLoad: function() {
    this.initTheme();
    // 初始化云开发环境（使用统一的全局云环境配置）
    if (!cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
    } else if (!cloud.database()) {
      // 只有在未初始化的情况下才进行初始化
      cloud.init({
        env: cloudConfig.envId || app.globalData.env || 'default',
        traceUser: true,
        timeout: 30000
      });
    }
    
    // 检查登录状态
    this.checkLoginStatus();
  },

  // 检查登录状态
  checkLoginStatus: function() {
    try {
      console.log('检查登录状态');
      // 使用auth模块检查登录状态
      if (auth.isLoggedIn()) {
        const userInfo = auth.getUserInfo();
        this.setData({
          userInfo: userInfo
        });
        console.log('用户已登录，用户信息:', userInfo);
      } else {
        // 用户未登录，跳转到登录页面
        wx.showToast({
          title: '请先登录',
          icon: 'none'
        });
        setTimeout(() => {
          wx.navigateTo({
            url: '/pages/register/register'
          });
        }, 1500);
      }
    } catch (e) {
      console.error('获取登录状态失败:', e);
      wx.showToast({
        title: '获取信息失败',
        icon: 'none'
      });
    }
  },

  // 输入框变化事件
  onInputChange: function(e) {
    const field = e.currentTarget.dataset.field;
    const value = e.detail.value;
    this.setData({
      [`userInfo.${field}`]: value
    });
    console.log(`${field} 字段更新为:`, value);
  },

  // 性别选择事件
  onGenderChange: function(e) {
    const gender = parseInt(e.currentTarget.dataset.gender);
    this.setData({
      'userInfo.gender': gender
    });
    console.log('性别选择为:', gender === 1 ? '男' : '女');
  },

  // 选择头像
  chooseAvatar: function() {
    const that = this;
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success(res) {
        // 临时文件路径
        const tempFilePath = res.tempFilePaths[0];
        that.setData({
          avatarTempPath: tempFilePath,
          'userInfo.avatarUrl': tempFilePath
        });
        console.log('选择头像成功:', tempFilePath);
      },
      fail(err) {
        console.error('选择头像失败:', err);
      }
    });
  },

  // 获取手机号
  onGetPhoneNumber: function(e) {
    var self = this;
    if (e.detail.errMsg !== 'getPhoneNumber:ok') {
      wx.showToast({ title: '需要授权手机号', icon: 'none' });
      return;
    }
    // 新版API：使用code解密
    var code = e.detail.code;
    if (!code) {
      // 兼容旧版API
      if (e.detail.encryptedData && e.detail.iv) {
        wx.showToast({ title: '请升级微信版本', icon: 'none' });
        return;
      }
    }
    self.decryptPhone(code);
  },

  decryptPhone: async function(code) {
    var self = this;
    try {
      self.setData({ isLoading: true });
      var result = await wx.cloud.callFunction({
        name: 'login',
        data: { action: 'decryptPhone', code: code }
      });
      self.setData({ isLoading: false });
      if (result && result.result && result.result.phoneNumber) {
        self.setData({ 'userInfo.phone': result.result.phoneNumber });
        wx.showToast({ title: '已获取', icon: 'success' });
      } else {
        wx.showToast({ title: '获取失败', icon: 'none' });
      }
    } catch (error) {
      console.error('解密手机号失败:', error);
      self.setData({ isLoading: false });
      wx.showToast({ title: '获取失败', icon: 'none' });
    }
  },

  // 更新个人资料
  updateProfile: async function() {
    try {
      this.setData({ isLoading: true });
      
      // 如果有新头像，先上传头像
      if (this.data.avatarTempPath) {
        await this.uploadAvatar();
      }
      
      // 更新用户信息到云数据库
      const userInfo = this.data.userInfo;
      
      const result = await wx.cloud.callFunction({
        name: 'login', // 假设login云函数支持更新用户信息
        data: {
          action: 'updateUserInfo',
          userInfo: userInfo
        }
      });
      
      if (result && result.result && result.result.success) {
        // 更新本地存储的用户信息
        auth.saveUserInfo(userInfo);
        
        wx.showToast({
          title: '修改成功',
          icon: 'success'
        });
        
        // 返回上一页
        setTimeout(() => {
          wx.navigateBack();
        }, 1500);
      } else {
        throw new Error('更新失败');
      }
    } catch (error) {
      console.error('更新个人资料失败:', error);
      wx.showToast({
        title: '修改失败',
        icon: 'none'
      });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  // 头像加载失败处理
  onAvatarError: function() {
    console.log('用户头像加载失败，尝试重新获取用户信息更新头像');
    const userInfo = this.data.userInfo;
    
    if (userInfo) {
      try {
        // 尝试重新调用登录流程，获取最新的用户信息和头像URL
        wx.getUserProfile({
          desc: '更新头像',
          success: async (res) => {
            console.log('重新获取到用户信息:', res.userInfo);
            
            // 调用wx.login获取新的code
            const loginRes = await wx.login();
            
            // 调用auth.login更新用户信息
            const loginResult = await auth.login({
              showLoading: false,
              forceLogin: false,
              code: loginRes.code,
              userInfo: res.userInfo
            });
            
            if (loginResult.success) {
              // 登录成功，更新页面用户信息
              this.setData({
                userInfo: loginResult.userInfo
              });
              auth.saveUserInfo(loginResult.userInfo);
              console.log('头像已更新成功');
            } else {
              // 登录失败，使用默认头像
              this.setData({
                'userInfo.avatarUrl': ''
              });
              auth.saveUserInfo({
                ...userInfo,
                avatarUrl: ''
              });
              console.log('更新头像失败，使用默认头像');
            }
          },
          fail: (error) => {
            console.error('获取用户信息失败:', error);
            // 失败时使用默认头像
            this.setData({
              'userInfo.avatarUrl': ''
            });
            auth.saveUserInfo({
              ...userInfo,
              avatarUrl: ''
            });
          }
        });
      } catch (error) {
        console.error('更新头像过程中发生错误:', error);
        // 出错时使用默认头像
        this.setData({
          'userInfo.avatarUrl': ''
        });
        auth.saveUserInfo({
          ...userInfo,
          avatarUrl: ''
        });
      }
    }
  },

  // 上传头像
  uploadAvatar: async function() {
    try {
      const tempFilePath = this.data.avatarTempPath;
      const cloudPath = `avatars/${Date.now()}-${Math.floor(Math.random() * 1000)}.jpg`;
      
      // 上传文件
      const uploadResult = await wx.cloud.uploadFile({
        cloudPath: cloudPath,
        filePath: tempFilePath
      });
      
      if (uploadResult && uploadResult.fileID) {
        // 直接使用fileID作为头像URL，而不是临时链接
        // 微信小程序会自动将fileID转换为可访问的URL
        this.setData({
          'userInfo.avatarUrl': uploadResult.fileID,
          avatarTempPath: ''
        });
        console.log('头像上传成功，使用fileID作为永久链接:', uploadResult.fileID);
      }
    } catch (error) {
      console.error('上传头像失败:', error);
      throw error;
    }
  },

  goBack: function() { wx.navigateBack(); },

  initTheme: function() {
    var theme = wx.getStorageSync('theme') || 'light';
    this.setData({ theme: theme });
  },
});