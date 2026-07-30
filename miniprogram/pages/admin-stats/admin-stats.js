const app = getApp();
const cloud = wx.cloud;

const COLORS = ['#1A1A1A', '#5B8FF9', '#FF6B6B', '#FFB020', '#36CFC9', '#B37FEB'];

Page({
  data: {
    stats: { totalActivities: 0, totalUsers: 0, totalRegistrations: 0, activeUsers: 0 },
    typeData: [],
    regRank: [],
    isLoading: true,
    error: ''
  },

  onLoad() {
    const adminToken = wx.getStorageSync('adminToken');
    if (!adminToken) {
      wx.showToast({ title: '请先通过管理验证', icon: 'none' });
      setTimeout(() => wx.switchTab({ url: '/pages/mine/mine' }), 1500);
      return;
    }
    if (!cloud) { console.error('需 2.2.3+ 基础库'); return; }
    cloud.init({ env: app.globalData.env || 'default', traceUser: true });
    this.loadStats();
  },

  async loadStats() {
    this.setData({ isLoading: true, error: '' });
    try {
      const db = cloud.database();
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      const [actCount, userCount, regCount, activeCount, acts, regs] = await Promise.all([
        db.collection('activities').count(),
        db.collection('users').count(),
        db.collection('registrations').count(),
        db.collection('users').where({ lastLoginTime: db.command.gte(thirtyDaysAgo) }).count(),
        db.collection('activities').field({ title: true, type: true, enrolledCount: true }).limit(50).get(),
        db.collection('registrations').field({ activityId: true }).limit(200).get()
      ]);

      // Summary stats
      const stats = {
        totalActivities: actCount.total,
        totalUsers: userCount.total,
        totalRegistrations: regCount.total,
        activeUsers: activeCount.total
      };

      // Activity type distribution (for pie)
      const typeNames = { 'special-concert': '专题歌会', 'street-busking': '街头BUSKING', 'mini-party': 'MINIPARTY', 'holiday-special': '节日特别篇' };
      const typeCount = {};
      (acts.data || []).forEach(a => {
        const t = a.type || 'other';
        typeCount[t] = (typeCount[t] || 0) + 1;
      });
      const typeData = Object.entries(typeCount).map(([k, v], i) => ({
        name: typeNames[k] || k,
        value: v,
        color: COLORS[i % COLORS.length]
      }));

      // Registration ranking (top 8)
      const regMap = {};
      (regs.data || []).forEach(r => { regMap[r.activityId] = (regMap[r.activityId] || 0) + 1; });
      const regRank = (acts.data || [])
        .map(a => ({ name: a.title, value: regMap[a._id] || 0, enrolled: a.enrolledCount || 0 }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 8)
        .map((item, i) => {
          const max = Math.max(1, ...Object.values(regMap));
          return { ...item, pct: Math.round((item.value / max) * 100), color: COLORS[i % COLORS.length] };
        })
        .filter(item => item.value > 0);

      this.setData({ stats, typeData, regRank, isLoading: false }, () => {
        if (typeData.length > 0) this.drawPieChart(typeData);
      });
    } catch (err) {
      console.error('加载统计数据失败:', err);
      this.setData({ isLoading: false, error: '数据加载失败，请检查网络或重试' });
    }
  },

  drawPieChart(data) {
    const query = wx.createSelectorQuery();
    query.select('#pieCanvas').fields({ node: true, size: true }).exec((res) => {
      if (!res[0] || !res[0].node) return;
      const canvas = res[0].node;
      const ctx = canvas.getContext('2d');
      const dpr = wx.getSystemInfoSync().pixelRatio;
      const w = res[0].width;
      const h = w * 0.85;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.scale(dpr, dpr);

      const total = data.reduce((s, d) => s + d.value, 0);
      const cx = w * 0.32, cy = h * 0.5;
      const outerR = Math.min(cx, cy) - 6;
      const innerR = outerR * 0.55;

      // Draw donut slices
      let startAngle = -Math.PI / 2;
      data.forEach((item) => {
        const sliceAngle = (item.value / total) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx, cy, outerR, startAngle, startAngle + sliceAngle);
        ctx.arc(cx, cy, innerR, startAngle + sliceAngle, startAngle, true);
        ctx.closePath();
        ctx.fillStyle = item.color;
        ctx.fill();
        startAngle += sliceAngle;
      });

      // Center text
      ctx.fillStyle = '#1A1A2E';
      ctx.font = `bold ${Math.round(outerR * 0.32)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(total.toString(), cx, cy - 2);
      ctx.font = `${Math.round(outerR * 0.16)}px sans-serif`;
      ctx.fillStyle = '#999';
      ctx.fillText('总计', cx, cy + outerR * 0.22);
    });
  },

  refreshData() { this.loadStats(); },

  goBack() { wx.navigateBack(); },

  onLogout() {
    wx.showModal({
      title: '退出管理', content: '确定退出管理后台吗？',
      success: (res) => {
        if (res.confirm) {
          wx.removeStorageSync('adminToken');
          wx.removeStorageSync('isAdmin');
          wx.removeStorageSync('adminInfo');
          wx.showToast({ title: '已退出', icon: 'success' });
          setTimeout(() => wx.switchTab({ url: '/pages/mine/mine' }), 1500);
        }
      }
    });
  }
});
