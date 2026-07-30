Page({
  data: {
    theme: 'light',
    entryStatus: null,
    featuredOrganizers: [],
    faqList: [
      { q: '如何申请成为主理人？', a: '点击下方"立即申请"按钮，填写基本信息、银行信息、上传证明材料并签署协议即可提交申请。', open: false },
      { q: '申请需要准备什么材料？', a: '请准备身份证正反面照片、银行卡信息，以及能证明您音乐活动组织能力的材料（如过往活动照片、演出视频等）。', open: false },
      { q: '审核需要多久？', a: '通常1-3个工作日内完成审核，审核结果会通过消息中心通知您。', open: false },
      { q: '成为主理人有费用吗？', a: '目前拾方音乐平台不向主理人收取入驻费用，完全免费入驻。', open: false },
      { q: '发布活动有什么要求？', a: '活动需为户外Busking/街头音乐相关，活动信息需真实准确，平台会对活动内容进行审核。', open: false },
      { q: '活动收入如何结算？', a: '活动收入将通过您提交的银行账户进行结算，结算周期为活动结束后7个工作日内。', open: false }
    ],
    benefits: [
      { icon: '🛡', title: '官方认证', desc: '获得拾方音乐官方认证标识，提升活动可信度' },
      { icon: '📢', title: '更多曝光', desc: '活动在首页优先展示，触达更多音乐爱好者' },
      { icon: '🎫', title: '活动管理', desc: '一站式创建、发布、管理你的Busking活动' },
      { icon: '📈', title: '数据统计', desc: '实时查看活动报名、参与数据，掌握活动效果' },
      { icon: '💬', title: '用户互动', desc: '与报名用户互动，建立你的音乐社群' },
      { icon: '🤝', title: '品牌扶持', desc: '优质活动可获得平台专项推广资源支持' }
    ]
  },

  onLoad: function () {
    this.initTheme();
    this.loadStatus();
    this.loadFeatured();
  },

  onShow: function () {
    this.initTheme();
    this.loadStatus();
  },

  initTheme: function () {
    var theme = wx.getStorageSync('theme') || 'light';
    this.setData({ theme: theme });
  },

  loadStatus: function () {
    var self = this;
    wx.cloud.callFunction({
      name: 'entryManager',
      data: { action: 'status' }
    }).then(function (res) {
      if (res.result && res.result.success && res.result.data) {
        self.setData({ entryStatus: res.result.data.status || 'NOT_APPLY' });
      } else {
        self.setData({ entryStatus: 'NOT_APPLY' });
      }
    }).catch(function () {
      self.setData({ entryStatus: 'NOT_APPLY' });
    });
  },

  loadFeatured: function () {
    var self = this;
    wx.cloud.callFunction({
      name: 'entryManager',
      data: { action: 'list', data: { status: 'approved', page: 1, pageSize: 10 } }
    }).then(function (res) {
      if (res.result && res.result.success) {
        self.setData({ featuredOrganizers: (res.result.data.list || []).slice(0, 6) });
      }
    }).catch(function () { });
  },

  toggleFaq: function (e) {
    var idx = e.currentTarget.dataset.index;
    var key = 'faqList[' + idx + '].open';
    this.setData({ [key]: !this.data.faqList[idx].open });
  },

  onPrimaryBtn: function () {
    var s = this.data.entryStatus;
    if (s === 'approved') {
      wx.navigateTo({ url: '/pages/organizer-center/organizer-center' });
    } else if (s === 'pending') {
      wx.navigateTo({ url: '/pages/entry-status/entry-status' });
    } else {
      wx.navigateTo({ url: '/pages/entry-apply/entry-apply' });
    }
  },

  getBtnText: function () {
    var s = this.data.entryStatus;
    if (s === 'approved') return '进入主理人中心';
    if (s === 'pending') return '查看审核进度';
    return '立即申请主理人';
  }
});
