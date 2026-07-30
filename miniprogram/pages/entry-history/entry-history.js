Page({
  data: {
    theme: 'light',
    history: [],
    filtered: [],
    loading: true,
    activeFilter: 'all',
    filters: [
      { key: 'all', label: '全部' },
      { key: 'organizer', label: '主理人认证' },
      { key: 'realname', label: '实名认证' }
    ]
  },

  onLoad: function() {
    this.initTheme();
    this.loadHistory();
  },

  onShow: function() {
    this.initTheme();
  },

  initTheme: function() {
    var theme = wx.getStorageSync('theme') || 'light';
    this.setData({ theme: theme });
  },

  loadHistory: async function() {
    var self = this;
    self.setData({ loading: true });
    try {
      var res = await wx.cloud.callFunction({
        name: 'entryManager',
        data: { action: 'myHistory' }
      });
      if (res.result && res.result.success) {
        var list = (res.result.data || []).map(function(item) {
          item.createTimeFormatted = self.formatTime(item.createTime);
          item.updateTimeFormatted = self.formatTime(item.updateTime);
          item.statusLabel = self.getStatusLabel(item.status);
          return item;
        });
        self.setData({ history: list, loading: false });
        self.applyFilter();
      } else {
        self.setData({ history: [], loading: false });
      }
    } catch (e) {
      self.setData({ history: [], loading: false });
    }
  },

  formatTime: function(t) {
    if (!t) return '';
    if (typeof t === 'object' && t._seconds) {
      t = new Date(t._seconds * 1000);
    } else if (typeof t === 'string') {
      t = new Date(t);
    }
    if (!t || isNaN(t.getTime())) return '';
    var y = t.getFullYear();
    var m = String(t.getMonth() + 1).padStart(2, '0');
    var d = String(t.getDate()).padStart(2, '0');
    var h = String(t.getHours()).padStart(2, '0');
    var min = String(t.getMinutes()).padStart(2, '0');
    return y + '-' + m + '-' + d + ' ' + h + ':' + min;
  },

  getStatusLabel: function(status) {
    var map = {
      pending: '审核中',
      approved: '已通过',
      rejected: '已驳回',
      withdrawn: '已撤回'
    };
    return map[status] || status;
  },

  onFilter: function(e) {
    var key = e.currentTarget.dataset.key;
    this.setData({ activeFilter: key }, this.applyFilter);
  },

  applyFilter: function() {
    var f = this.data.activeFilter;
    var list = this.data.history;
    if (f === 'all') {
      this.setData({ filtered: list });
    } else {
      this.setData({ filtered: list.filter(function(item) {
        return item.type === f;
      })});
    }
  },

  onItemClick: function(e) {
    var item = e.currentTarget.dataset.item;
    if (item.type === 'organizer') {
      wx.navigateTo({ url: '/pages/entry-status/entry-status?id=' + item._id });
    }
    // For realname auth, we don't have a dedicated detail page yet — just show toast
    if (item.type === 'realname') {
      wx.showToast({ title: '该记录暂无详情页', icon: 'none' });
    }
  },

  goBack: function() { wx.navigateBack(); }
});
