Page({
  data: {
    entryType: 'host',
    form: { avatar: '', name: '', intro: '', bankHolder: '', bankAccount: '', bankName: '', proofImages: [] },
    agreed: false,
    canSubmit: false,
    proofError: false
  },

  onLoad: function(opts) {
    this.setData({ entryType: opts.type || 'host' });
    var self = this;
    // Reapply with previous rejected data
    var prev = wx.getStorageSync('entryReapply');
    if (prev) {
      self.setData({ form: { avatar: prev.avatar || '', name: prev.name || '', intro: prev.intro || '', bankHolder: prev.bankHolder || '', bankAccount: prev.bankAccount || '', bankName: prev.bankName || '', proofImages: prev.proofImages || [] } });
      wx.removeStorageSync('entryReapply');
      self.checkForm();
    } else {
      // Check for local draft
      var draft = wx.getStorageSync('entryDraft');
      if (draft && draft.form) {
        wx.showModal({ title: '恢复草稿', content: '检测到未完成的申请，是否继续填写？', confirmText: '继续编辑', cancelText: '重新填写', success: function(r) {
          if (r.confirm) { self.setData({ form: draft.form, agreed: draft.agreed || false }, self.checkForm); }
          else { wx.removeStorageSync('entryDraft'); }
        }});
      }
    }
    // Auto-save draft every 8 seconds
    this.draftTimer = setInterval(function() { self.saveDraft(); }, 8000);
  },

  onUnload: function() {
    if (this.draftTimer) clearInterval(this.draftTimer);
    this.saveDraft();
  },

  saveDraft: function() {
    var f = this.data.form;
    var hasData = f.avatar || f.name || f.intro || f.bankHolder || f.bankAccount || f.bankName || f.proofImages.length > 0;
    if (hasData) {
      wx.setStorageSync('entryDraft', { form: f, agreed: this.data.agreed, saveTime: new Date().toLocaleString() });
    }
  },

  onInput: function(e) {
    var f = e.currentTarget.dataset.field;
    var v = e.detail.value;
    this.setData({ ['form.' + f]: v }, this.checkForm);
  },

  chooseAvatar: function() {
    var self = this;
    wx.chooseImage({ count: 1, sizeType: ['compressed'], success: function(r) {
      wx.showLoading({ title: '上传中' });
      wx.cloud.uploadFile({ cloudPath: 'avatars/' + Date.now() + '.png', filePath: r.tempFilePaths[0] })
        .then(function(u) { self.setData({ 'form.avatar': u.fileID }, self.checkForm); wx.hideLoading(); })
        .catch(function() { wx.hideLoading(); wx.showToast({ title: '上传失败', icon: 'none' }); });
    }});
  },

  addProof: function() {
    var self = this;
    var left = 9 - self.data.form.proofImages.length;
    wx.chooseImage({ count: left, sizeType: ['compressed'], success: function(r) {
      wx.showLoading({ title: '上传中' });
      var promises = r.tempFilePaths.map(function(p) {
        return wx.cloud.uploadFile({ cloudPath: 'entry_proofs/' + Date.now() + '_' + Math.random().toString(36).slice(2) + '.png', filePath: p }).then(function(u) { return u.fileID; });
      });
      Promise.all(promises).then(function(ids) {
        var imgs = self.data.form.proofImages.concat(ids);
        self.setData({ 'form.proofImages': imgs }, self.checkForm);
        wx.hideLoading();
      }).catch(function() { wx.hideLoading(); });
    }});
  },

  delProof: function(e) {
    var idx = e.currentTarget.dataset.index;
    var imgs = this.data.form.proofImages;
    imgs.splice(idx, 1);
    this.setData({ 'form.proofImages': imgs }, this.checkForm);
  },

  toggleAgree: function() {
    this.setData({ agreed: !this.data.agreed }, this.checkForm);
  },

  showNotice: function() {
    wx.navigateTo({ url: '/pages/entry-notice/entry-notice' });
  },

  checkForm: function() {
    var f = this.data.form;
    var ok = f.avatar && f.name &&
             f.bankHolder && f.bankAccount && f.bankName &&
             f.proofImages.length > 0 && this.data.agreed;
    this.setData({ canSubmit: ok, proofError: f.proofImages.length === 0 && this.data.proofError });
  },

  submit: async function() {
    var f = this.data.form;
    // Check proof images explicitly
    if (!f.proofImages || f.proofImages.length === 0) {
      this.setData({ proofError: true });
      wx.showToast({ title: '请上传活动组织能力证明', icon: 'none' });
      return;
    }
    this.setData({ proofError: false });
    if (!this.data.canSubmit) return;
    // 格式校验
    if (!/^\d{16,19}$/.test(f.bankAccount)) {
      wx.showToast({ title: '银行卡号格式不正确', icon: 'none' }); return;
    }
    if (f.bankHolder.length < 2) {
      wx.showToast({ title: '开户名称格式不正确', icon: 'none' }); return;
    }
    if (f.bankName.length < 2) {
      wx.showToast({ title: '开户银行格式不正确', icon: 'none' }); return;
    }

    wx.showLoading({ title: '提交中' });
    try {
      var res = await wx.cloud.callFunction({
        name: 'entryManager',
        data: { action: 'apply', data: { type: this.data.entryType, avatar: f.avatar, name: f.name, intro: f.intro, bankHolder: f.bankHolder, bankAccount: f.bankAccount, bankName: f.bankName, proofImages: f.proofImages } }
      });
      wx.hideLoading();
      if (res.result && res.result.success) {
        wx.removeStorageSync('entryDraft');
        wx.redirectTo({ url: '/pages/entry-status/entry-status' });
      } else {
        wx.showToast({ title: res.result.message || '提交失败', icon: 'none' });
      }
    } catch (e) {
      wx.hideLoading();
      wx.showToast({ title: '提交失败', icon: 'none' });
    }
  },

  goBack: function() { wx.navigateBack(); }
});
