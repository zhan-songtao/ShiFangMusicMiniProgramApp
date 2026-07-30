const auth = require('../../utils/auth');
const { callFunction } = require('../../utils/cloud');

Page({
  data: {
    realName: '',
    idCard: '',
    maskedIdCard: '',
    isSubmitting: false,
    isVerified: false,
    theme: 'light'
  },

  onLoad: function() {
    this.setData({ theme: wx.getStorageSync('theme') || 'light' });
    this.checkVerificationStatus();
  },

  checkVerificationStatus: function() {
    const userInfo = auth.getUserInfo();
    if (userInfo && userInfo.isVerified) {
      const idCard = userInfo.idCard || '';
      this.setData({
        isVerified: true,
        realName: userInfo.realName || '',
        idCard: idCard,
        maskedIdCard: idCard ? idCard.replace(/(\d{6})\d{8}(\d{4})/, '$1********$2') : '已认证（信息安全保护中）'
      });
    }
  },

  onNameInput: function(e) {
    this.setData({ realName: e.detail.value });
  },

  onIdCardInput: function(e) {
    this.setData({ idCard: e.detail.value });
  },

  submitAuth: async function() {
    const { realName, idCard, isSubmitting } = this.data;
    if (isSubmitting) return;

    if (!realName.trim()) {
      wx.showToast({ title: '请输入真实姓名', icon: 'none' });
      return;
    }
    if (!idCard.trim()) {
      wx.showToast({ title: '请输入身份证号', icon: 'none' });
      return;
    }
    if (!/^[1-9]\d{5}(19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{3}[\dXx]$/.test(idCard.trim())) {
      wx.showToast({ title: '身份证号格式不正确', icon: 'none' });
      return;
    }

    this.setData({ isSubmitting: true });
    wx.showLoading({ title: '提交中...' });

    try {
      const result = await callFunction('login', {
        action: 'submitRealName',
        realName: realName.trim(),
        idCard: idCard.trim()
      });

      wx.hideLoading();
      if (result && result.success) {
        const userInfo = auth.getUserInfo();
        auth.saveUserInfo({ ...userInfo, realName: realName.trim(), idCard: idCard.trim(), isVerified: true });
        this.setData({ isVerified: true });
        wx.showToast({ title: '实名认证成功', icon: 'success' });
        setTimeout(() => wx.navigateBack(), 1500);
      } else {
        wx.showToast({ title: result.message || '认证失败', icon: 'none' });
      }
    } catch (error) {
      wx.hideLoading();
      wx.showToast({ title: '提交失败，请重试', icon: 'none' });
    } finally {
      this.setData({ isSubmitting: false });
    }
  }
});
