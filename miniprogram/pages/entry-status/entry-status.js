Page({
  data: { application: null, loading: true },

  onLoad: function() { this.loadStatus(); },
  onShow: function() { this.loadStatus(); },

  loadStatus: async function() {
    var self = this;
    try {
      var res = await wx.cloud.callFunction({ name: 'entryManager', data: { action: 'status' } });
      self.setData({ loading: false });
      if (res.result && res.result.success) {
        self.setData({ application: res.result.data });
      }
    } catch (e) {
      self.setData({ loading: false });
    }
  },

  goApply: function() {
    var app = this.data.application;
    var url = '/pages/entry-apply/entry-apply?type=' + (app ? app.type || 'host' : 'host');
    // 驳回后重新提交时预填数据
    if (app && app.status === 'rejected') {
      wx.setStorageSync('entryReapply', app);
    }
    wx.redirectTo({ url: url });
  },

  goOrganizerCenter: function() {
    wx.redirectTo({ url: '/pages/organizer-center/organizer-center' });
  },

  goPublish: function() {
    wx.navigateTo({ url: '/pages/publish-activity/publish-activity' });
  },

  withdraw: async function() {
    var self = this;
    wx.showModal({ title: '撤回申请', content: '确定撤回当前申请吗？', success: function(r) {
      if (!r.confirm) return;
      wx.cloud.callFunction({ name: 'entryManager', data: { action: 'withdraw', data: { id: self.data.application._id } } }).then(function(res) {
        if (res.result && res.result.success) { self.setData({ application: null }); wx.showToast({ title: '已撤回', icon: 'success' }); }
        else { wx.showToast({ title: res.result.message || '失败', icon: 'none' }); }
      });
    }});
  },

  goBack: function() { wx.navigateBack(); }
});
