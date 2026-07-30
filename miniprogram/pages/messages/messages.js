Page({
  data: {
    messages: [],
    loading: true,
    theme: 'light',
    activeTab: 'all',
    tabs: [
      { key: 'all', label: '全部', unread: 0 },
      { key: 'announcement', label: '系统公告', unread: 0 },
      { key: 'audit', label: '审核通知', unread: 0 },
      { key: 'activity', label: '活动通知', unread: 0 },
      { key: 'registration', label: '报名通知', unread: 0 }
    ],
    allMessages: []
  },

  onLoad: function () {
    this.initTheme();
    this.loadMessages();
  },

  onShow: function () {
    this.initTheme();
    this.loadMessages();
  },

  initTheme: function () {
    var theme = wx.getStorageSync('theme') || 'light';
    this.setData({ theme: theme });
  },

  onTabChange: function (e) {
    var tab = e.currentTarget.dataset.tab;
    this.setData({ activeTab: tab }, this.filterMessages);
  },

  loadMessages: async function () {
    var self = this;
    self.setData({ loading: true });
    try {
      var [msgRes, annRes] = await Promise.all([
        wx.cloud.callFunction({ name: 'messageManager', data: { action: 'list', data: { page: 1, pageSize: 200 } } }).catch(function () { return null; }),
        wx.cloud.callFunction({ name: 'announcementManager', data: { action: 'list', data: { page: 1, pageSize: 20 } } }).catch(function () { return null; })
      ]);

      var all = [];

      // Process messages
      if (msgRes && msgRes.result && msgRes.result.success) {
        (msgRes.result.data.list || []).forEach(function (m) {
          all.push({
            _id: m._id,
            type: m.type || 'system',
            title: m.title,
            content: m.content,
            createTime: m.createTime,
            isRead: m.isRead,
            isAnnouncement: false
          });
        });
      }

      // Process announcements as messages
      if (annRes && annRes.result && annRes.result.success) {
        (annRes.result.data.list || []).forEach(function (a) {
          all.push({
            _id: a._id,
            type: 'announcement',
            title: '【平台公告】' + a.title,
            content: a.content,
            createTime: a.createTime,
            isRead: true,
            isAnnouncement: true
          });
        });
      }

      // Sort by time descending
      all.sort(function (a, b) {
        var ta = typeof a.createTime === 'string' ? a.createTime : (a.createTime || '');
        var tb = typeof b.createTime === 'string' ? b.createTime : (b.createTime || '');
        return tb.localeCompare(ta);
      });

      // Compute unread counts per tab
      var tabs = self.data.tabs.map(function (t) {
        var unread = 0;
        all.forEach(function (m) {
          if (m.isRead) return;
          if (t.key === 'all') unread++;
          else if (m.type === t.key) unread++;
        });
        return { key: t.key, label: t.label, unread: unread };
      });

      self.setData({ allMessages: all, tabs: tabs, loading: false });
      self.filterMessages();
    } catch (e) {
      self.setData({ loading: false });
    }
  },

  filterMessages: function () {
    var tab = this.data.activeTab;
    var all = this.data.allMessages;
    if (tab === 'all') {
      this.setData({ messages: all });
    } else {
      this.setData({ messages: all.filter(function (m) { return m.type === tab; }) });
    }
  },

  onMessageClick: function (e) {
    var id = e.currentTarget.dataset.id;
    var isAnn = e.currentTarget.dataset.announcement;
    var self = this;

    if (isAnn) {
      wx.navigateTo({ url: '/pages/announcement-detail/announcement-detail?id=' + id });
      return;
    }

    wx.cloud.callFunction({
      name: 'messageManager',
      data: { action: 'markRead', data: { id: id } },
      success: function () {
        var list = self.data.allMessages;
        var idx = list.findIndex(function (m) { return m._id === id; });
        if (idx !== -1) {
          self.setData({ ['allMessages[' + idx + '].isRead']: true });
          self.filterMessages();
        }
      }
    });
  }
});
