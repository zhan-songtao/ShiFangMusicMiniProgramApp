// pages/profile/profile.js
const app = getApp();
const auth = require('../../utils/auth');

Page({
  data: {
    avatarUrl: '',
    nickname: '',
    defaultAvatar: '/images/avatar.png'
  },
  
  onLoad() {
    // 检查是否已有用户信息
    this.checkUserInfo();
  },
  
  // 检查用户信息
  async checkUserInfo() {
    try {
      // 从本地存储获取用户信息
      const userInfo = auth.getUserInfo();
      // 只有当用户有真实昵称（不是"微信用户"）时，才直接跳转
      if (userInfo && userInfo.nickName && userInfo.nickName !== '微信用户') {
        // 已有真实信息，直接跳转
        wx.switchTab({ url: '/pages/index/index' });
      } else {
        // 如果只有"微信用户"昵称，仍显示profile页面，让用户可以修改
        if (userInfo) {
          this.setData({
            nickname: userInfo.nickName || '',
            avatarUrl: userInfo.avatarUrl || ''
          });
        }
      }
    } catch (error) {
      console.error('检查用户信息失败:', error);
    }
  },
  
  // 选择头像
  onChooseAvatar(e) {
    const { avatarUrl } = e.detail;
    this.setData({ avatarUrl });
  },
  
  // 昵称输入
  onNicknameInput(e) {
    const { value } = e.detail;
    this.setData({ nickname: value });
  },
  
  // 提交用户信息
  async handleSubmit() {
    const { nickname } = this.data;
    
    if (!nickname || nickname.trim() === '') {
      wx.showToast({
        title: '请输入昵称',
        icon: 'none'
      });
      return;
    }
    
    wx.showLoading({ title: '保存中...' });
    
    try {
      let cloudAvatarUrl = this.data.avatarUrl;
      
      // 调用auth.login()函数，传递nickname和avatarUrl
      const loginResult = await auth.login({
        showLoading: false,
        forceLogin: true,
        userInfo: {
          nickName: nickname.trim(),
          avatarUrl: cloudAvatarUrl
        }
      });
      
      wx.hideLoading();
      
      if (loginResult.success) {
        wx.showToast({ title: '保存成功' });
        setTimeout(() => {
          wx.switchTab({ url: '/pages/index/index' });
        }, 1500);
      } else {
        throw new Error(loginResult.message || '保存失败');
      }
      
    } catch (error) {
      wx.hideLoading();
      console.error('保存用户信息失败:', error);
      wx.showModal({
        title: '保存失败',
        content: error.message || '请稍后重试',
        showCancel: false
      });
    }
  },
  
  // 头像加载失败处理
  onAvatarError: function() {
    console.log('头像加载失败，尝试重新获取用户信息更新头像');
    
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
              avatarUrl: loginResult.userInfo.avatarUrl,
              nickname: loginResult.userInfo.nickName
            });
            console.log('头像已更新成功');
          } else {
            // 登录失败，使用默认头像
            this.setData({
              avatarUrl: ''
            });
            console.log('更新头像失败，使用默认头像');
          }
        },
        fail: (error) => {
          console.error('获取用户信息失败:', error);
          // 失败时使用默认头像
          this.setData({
            avatarUrl: ''
          });
        }
      });
    } catch (error) {
      console.error('更新头像过程中发生错误:', error);
      // 出错时使用默认头像
      this.setData({
        avatarUrl: ''
      });
    }
  },

  // 跳过
  handleSkip() {
    wx.showModal({
      title: '提示',
      content: '跳过后部分功能可能受限，确定跳过吗？',
      success: (res) => {
        if (res.confirm) {
          wx.switchTab({ url: '/pages/index/index' });
        }
      }
    });
  }
});