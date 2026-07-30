const { orderService } = require('../../utils/cloud');

Page({
  data: {
    orders: [],
    loading: true,
    theme: 'light',
    tabs: ['全部', '待支付', '已完成', '已取消'],
    activeTab: '全部',
    statusMap: { '全部': '', '待支付': 'pending', '已完成': 'completed', '已取消': 'cancelled' }
  },

  onLoad: function() {
    this.setData({ theme: wx.getStorageSync('theme') || 'light' });
    this.loadOrders();
  },

  onShow: function() {
    this.setData({ theme: wx.getStorageSync('theme') || 'light' });
  },

  loadOrders: async function() {
    this.setData({ loading: true });
    try {
      const status = this.data.statusMap[this.data.activeTab];
      const res = await orderService.list({ page: 1, pageSize: 20, status: status || undefined });
      if (res && res.success) {
        this.setData({ orders: res.data.list, loading: false });
      } else {
        this.setData({ orders: [], loading: false });
      }
    } catch (error) {
      console.error('加载订单失败:', error);
      this.setData({ orders: [], loading: false });
    }
  },

  switchTab: function(e) {
    const tab = e.currentTarget.dataset.tab;
    if (tab === this.data.activeTab) return;
    this.setData({ activeTab: tab });
    this.loadOrders();
  },

  statusText: function(status) {
    const map = { pending: '待支付', completed: '已完成', cancelled: '已取消' };
    return map[status] || status;
  }
});
