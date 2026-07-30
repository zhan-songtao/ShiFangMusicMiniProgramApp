var auth = require('../../utils/auth');
var { registrationService, activityService } = require('../../utils/cloud');

Page({
  data: {
    activityId: '',
    activity: null,
    formData: { name: '', phone: '', email: '', company: '', position: '', remark: '' },
    isSubmitting: false,
    isLoading: true
  },

  onLoad: async function(options) {
    var isLoggedIn = await auth.checkLogin();
    if (!isLoggedIn) { wx.navigateBack(); return; }

    var activityId = options.id;
    this.setData({ activityId: activityId });
    await this.loadActivityInfo(activityId);
  },

  loadActivityInfo: async function(activityId) {
    try {
      var res = await activityService.detail(activityId);
      if (res && res.success && res.data) {
        var a = res.data;
        if (a.date) {
          var d = new Date(a.date);
          if (!isNaN(d.getTime())) a.date = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
        }
        this.setData({ activity: a, isLoading: false });
        wx.setNavigationBarTitle({ title: '报名 - ' + (a.title || '') });
      } else {
        this.setData({ isLoading: false });
        wx.showToast({ title: '活动不存在', icon: 'none' });
        setTimeout(function() { wx.navigateBack(); }, 1500);
      }
    } catch (e) {
      this.setData({ isLoading: false });
      wx.showToast({ title: '加载失败', icon: 'none' });
    }
  },

  onInputChange: function(e) {
    var field = e.currentTarget.dataset.field;
    var value = e.detail.value;
    this.setData({ ['formData.' + field]: value });
  },

  validateForm: function() {
    var f = this.data.formData;
    if (!f.name || !f.name.trim()) { wx.showToast({ title: '请输入姓名', icon: 'none' }); return false; }
    if (!f.phone || !f.phone.trim()) { wx.showToast({ title: '请输入手机号', icon: 'none' }); return false; }
    if (!/^1[3-9]\d{9}$/.test(f.phone)) { wx.showToast({ title: '手机号格式不正确', icon: 'none' }); return false; }
    if (f.email && !/^[a-zA-Z0-9_.-]+@[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)*\.[a-zA-Z0-9]{2,6}$/.test(f.email)) { wx.showToast({ title: '邮箱格式不正确', icon: 'none' }); return false; }
    return true;
  },

  submitForm: async function() {
    if (!this.validateForm()) return;

    this.setData({ isSubmitting: true });
    try {
      var res = await registrationService.create({
        activityId: this.data.activityId,
        formData: this.data.formData,
        registrationTime: new Date().toISOString(),
        status: 'pending',
        userInfo: auth.getUserInfo()
      });

      if (res && res.success) {
        wx.showModal({
          title: '报名成功',
          content: '感谢报名，请准时参加活动！',
          showCancel: false,
          success: function() { wx.navigateBack(); }
        });
      } else {
        wx.showToast({ title: res.message || '报名失败', icon: 'none' });
      }
    } catch (e) {
      wx.showToast({ title: (e && e.message) || '报名失败', icon: 'none' });
    } finally {
      this.setData({ isSubmitting: false });
    }
  },

  resetForm: function() {
    var self = this;
    wx.showModal({
      title: '确认重置', content: '确定清空所有已填信息吗？',
      success: function(r) {
        if (r.confirm) self.setData({ formData: { name: '', phone: '', email: '', company: '', position: '', remark: '' } });
      }
    });
  },

  goBack: function() { wx.navigateBack(); }
});
