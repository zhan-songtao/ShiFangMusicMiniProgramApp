const { callFunction } = require('../../utils/cloud');

Page({
  data: {
    announcements: [],
    showModal: false,
    isEdit: false,
    isLoading: false,
    formData: { id: '', title: '', content: '', isTop: false }
  },

  onLoad() {
    const adminToken = wx.getStorageSync('adminToken');
    if (!adminToken) {
      wx.showToast({ title: '请先通过管理验证', icon: 'none' });
      setTimeout(() => wx.navigateBack(), 1500);
      return;
    }
    this.loadAnnouncements();
  },

  onShow() {
    if (this.data.announcements.length === 0) this.loadAnnouncements();
  },

  async loadAnnouncements() {
    this.setData({ isLoading: true });
    try {
      const res = await wx.cloud.callFunction({
        name: 'announcementManager',
        data: { action: 'list', data: { page: 1, pageSize: 100 } }
      });
      if (res.result && res.result.success) {
        this.setData({ announcements: res.result.data.list || [] });
      }
    } catch (err) {
      console.error('加载公告失败:', err);
      wx.showToast({ title: '加载失败', icon: 'none' });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  onAddAnnouncement() {
    this.setData({
      showModal: true, isEdit: false,
      formData: { id: '', title: '', content: '', isTop: false }
    });
  },

  onEditAnnouncement(e) {
    const id = e.currentTarget.dataset.id;
    const a = this.data.announcements.find(item => item._id === id);
    if (a) {
      this.setData({
        showModal: true, isEdit: true,
        formData: { id: a._id, title: a.title, content: a.content, isTop: a.isTop || false }
      });
    }
  },

  async onDeleteAnnouncement(e) {
    const id = e.currentTarget.dataset.id;
    const res = await new Promise(r => wx.showModal({
      title: '删除公告', content: '确定删除该公告吗？', success: r
    }));
    if (!res.confirm) return;
    try {
      const result = await wx.cloud.callFunction({
        name: 'announcementManager',
        data: { action: 'delete', data: { id } }
      });
      if (result.result && result.result.success) {
        wx.showToast({ title: '已删除', icon: 'success' });
        this.loadAnnouncements();
      } else {
        wx.showToast({ title: result.result.message || '删除失败', icon: 'none' });
      }
    } catch (err) {
      wx.showToast({ title: '删除失败', icon: 'none' });
    }
  },

  onInputChange(e) {
    const { field } = e.currentTarget.dataset;
    this.setData({ [`formData.${field}`]: e.detail.value });
  },

  onToggleTop(e) {
    this.setData({ 'formData.isTop': e.detail.value });
  },

  preventClose: function() {},
  onCloseModal() {
    this.setData({ showModal: false });
  },

  async onSaveAnnouncement() {
    const { formData, isEdit } = this.data;
    if (!formData.title || !formData.content) {
      wx.showToast({ title: '请填写标题和内容', icon: 'none' });
      return;
    }
    wx.showLoading({ title: '保存中...' });
    try {
      const action = isEdit ? 'update' : 'create';
      const payload = isEdit
        ? { id: formData.id, title: formData.title, content: formData.content, isTop: formData.isTop }
        : { title: formData.title, content: formData.content, isTop: formData.isTop };

      const res = await wx.cloud.callFunction({
        name: 'announcementManager',
        data: { action, data: payload }
      });

      if (res.result && res.result.success) {
        wx.showToast({ title: isEdit ? '已更新' : '已发布', icon: 'success' });
        this.setData({ showModal: false });
        this.loadAnnouncements();
      } else {
        wx.showToast({ title: res.result.message || '保存失败', icon: 'none' });
      }
    } catch (err) {
      wx.showToast({ title: '保存失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  }
});
