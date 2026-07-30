Page({
  data: { drafts: [], loading: true },

  onLoad: function() { this.loadDrafts(); },
  onShow: function() { this.loadDrafts(); },

  loadDrafts: function() {
    var d = wx.getStorageSync('activityDraft');
    var list = [];
    // Show any draft with data, not just those with titles
    if (d && d.form && (d.form.title || d.form.cover || d.form.date || d.form.location || d.form.description)) {
      list.push({
        _id: d._id || 'draft_1',
        title: d.form.title || '未命名活动',
        cover: d.form.cover,
        date: d.form.date,
        time: d.form.time,
        location: d.form.location,
        saveTime: d.saveTime || '',
        rate: this.calcRate(d.form)
      });
    }
    // Also check entry draft
    var ed = wx.getStorageSync('entryDraft');
    if (ed && ed.form && ed.form.name) {
      list.push({
        _id: 'entryDraft',
        title: '入驻申请草稿',
        cover: ed.form.avatar,
        date: '',
        time: '',
        location: '',
        saveTime: '',
        rate: ed.form.avatar ? 30 : 10,
        isEntry: true
      });
    }
    this.setData({ drafts: list, loading: false });
  },

  calcRate: function(f) {
    var done = 0, total = 6;
    if (f.title) done++; if (f.cover) done++; if (f.date && f.location) done++;
    if (f.description) done++; if (f.contact || f.phone) done++; if (f.rules) done++;
    return Math.round(done / total * 100);
  },

  continueEdit: function(e) {
    var id = e.currentTarget.dataset.id;
    if (id === 'entryDraft') {
      wx.navigateTo({ url: '/pages/entry-apply/entry-apply?type=host' });
    } else {
      wx.navigateTo({ url: '/pages/publish-activity/publish-activity' });
    }
  },

  deleteDraft: function(e) {
    var self = this; var id = e.currentTarget.dataset.id;
    wx.showModal({ title: '删除草稿', content: '确定删除该草稿吗？', success: function(r) {
      if (!r.confirm) return;
      if (id === 'entryDraft') { wx.removeStorageSync('entryDraft'); }
      else { wx.removeStorageSync('activityDraft'); }
      wx.showToast({ title: '已删除', icon: 'success' }); self.loadDrafts();
    }});
  },

  goBack: function() { wx.navigateBack(); }
});
