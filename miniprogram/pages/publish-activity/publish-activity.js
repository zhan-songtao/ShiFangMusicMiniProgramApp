Page({
  data: {
    step: 1,
    form: {
      title: '', cover: '', typeCategory: 'BUSKING', typeName: '街头BUSKING', description: '',
      date: '', time: '', endTime: '', location: '', latitude: '', longitude: '',
      maxParticipants: '', organizer: '拾方音乐', contact: '', phone: '',
      registrationMode: 'free', regPrice: '', regLink: '', regWechat: '', regPhone: '', regNote: '',
      rules: '1. 请确认时间地点后再报名\n2. 报名成功后请准时参加\n3. 如需取消请提前告知'
    },
    regModeOptions: [
      { value: 'free', label: '免费报名' },
      { value: 'paid_online', label: '在线支付' },
      { value: 'paid_offline', label: '到场付款' },
      { value: 'aa', label: 'AA 制' },
      { value: 'audit', label: '报名审核制' },
      { value: 'reservation', label: '名额预约' },
      { value: 'external_link', label: '第三方链接' },
      { value: 'wechat_contact', label: '微信联系' },
      { value: 'phone_contact', label: '电话报名' },
      { value: 'custom', label: '自定义' }
    ],
    regModeIndex: 0,
    typeOptions: ['专题歌会', '街头BUSKING', 'MINIPARTY', '节日特别篇', '自定义（输入）'],
    typeCategories: ['SONG_SESSION', 'BUSKING', 'MINI_PARTY', 'FESTIVAL', 'OTHER'],
    customType: '',
    customTypeError: false,
    typeIndex: 1,
    submitting: false,
    phoneValid: false, phoneHint: '',
    showDeleteConfirm: false,
    draftId: '', saved: true, showExitSheet: false
  },

  onLoad: function(opts) {
    var self = this;
    var draft = wx.getStorageSync('activityDraft');
    if (draft && draft.form && draft.form.title) {
      wx.showModal({
        title: '检测到未完成的活动草稿',
        content: '上次保存：' + (draft.saveTime || '最近') + '\n活动名称：' + (draft.form.title || '未命名'),
        confirmText: '继续编辑', cancelText: '重新创建',
        success: function(r) {
          if (r.confirm) {
            var f = draft.form;
            if (!f.registrationMode) f.registrationMode = 'free';
            if (!f.regPrice) f.regPrice = '';
            if (!f.regLink) f.regLink = '';
            if (!f.regWechat) f.regWechat = '';
            if (!f.regPhone) f.regPhone = '';
            if (!f.regNote) f.regNote = '';
            if (!f.endTime) f.endTime = '';
            // Backward compat: migrate old type to new category+name
            if (!f.typeCategory) {
              var oldType = f.type || '';
              var catMap = { 'special-concert': 'SONG_SESSION', 'street-busking': 'BUSKING', 'mini-party': 'MINI_PARTY', 'holiday-special': 'FESTIVAL', 'other': 'OTHER' };
              f.typeCategory = catMap[oldType] || 'OTHER';
              if (f.typeCategory === 'OTHER' && oldType && oldType !== 'other') f.typeName = oldType;
              else if (!f.typeName) f.typeName = self.data.typeOptions[self.data.typeCategories.indexOf(f.typeCategory)] || f.typeCategory;
            }
            var catIdx = self.data.typeCategories.indexOf(f.typeCategory);
            var tIdx = catIdx >= 0 && catIdx < 4 ? catIdx : 4;
            // Show custom type if OTHER
            if (f.typeCategory === 'OTHER' && f.typeName) self.data.customType = f.typeName;
            var modeIdx = self.data.regModeOptions.findIndex(function(o) { return o.value === f.registrationMode; });
            self.setData({ form: f, step: draft.step || 1, draftId: draft._id || '', typeIndex: tIdx, regModeIndex: modeIdx >= 0 ? modeIdx : 0 });
          }
          else { wx.removeStorageSync('activityDraft'); }
        }
      });
    }
    this.draftTimer = setInterval(function() { self.autoSave(); }, 10000);
  },

  onUnload: function() {
    if (this.draftTimer) clearInterval(this.draftTimer);
  },

  markDirty: function() {
    this.setData({ saved: false });
    if (this._saveTimer) clearTimeout(this._saveTimer);
    var self = this;
    this._saveTimer = setTimeout(function() { self.saveDraft(); }, 2000);
  },

  // Input handlers
  onInput: function(e) { var f = e.currentTarget.dataset.field; this.setData({ ['form.' + f]: e.detail.value }, this.markDirty); },
  onTypeChange: function(e) {
    var idx = parseInt(e.detail.value);
    var category = this.data.typeCategories[idx] || 'OTHER';
    var name = category === 'OTHER' ? '' : this.data.typeOptions[idx];
    var data = { typeIndex: idx, 'form.typeCategory': category, 'form.typeName': name, customTypeError: false };
    if (category !== 'OTHER') data.customType = '';
    this.setData(data, this.markDirty);
  },
  onCustomTypeInput: function(e) {
    var v = (e.detail.value || '').trim();
    this.setData({ customType: v, 'form.typeName': v, customTypeError: false }, this.markDirty);
  },

  // Validate custom tag
  validateCustomType: function(v) {
    if (!v || !v.trim()) return '请输入自定义活动标签';
    if (v.trim().length > 20) return '活动标签最多20个字符';
    if (/[<>\"\'\\\/]/.test(v)) return '活动标签包含非法字符';
    return null;
  },
  onDateChange: function(e) { this.setData({ 'form.date': e.detail.value }, this.markDirty); },
  onTimeChange: function(e) { this.setData({ 'form.time': e.detail.value }, this.markDirty); },
  onEndTimeChange: function(e) { this.setData({ 'form.endTime': e.detail.value }, this.markDirty); },

  // Phone input — auto-format and filter
  onPhoneInput: function(e) {
    var raw = (e.detail.value || '').replace(/[^0-9]/g, '').slice(0, 11);
    var formatted = raw;
    if (raw.length > 3 && raw.length <= 7) formatted = raw.slice(0, 3) + ' ' + raw.slice(3);
    else if (raw.length > 7) formatted = raw.slice(0, 3) + ' ' + raw.slice(3, 7) + ' ' + raw.slice(7);
    var valid = raw.length === 11;
    var hint = !raw ? '' : (valid ? '格式正确' : '请输入正确的11位手机号码');
    this.setData({ 'form.phone': formatted, phoneValid: valid, phoneHint: hint }, this.markDirty);
  },

  // Registration mode
  onRegModeChange: function(e) {
    this.setData({
      regModeIndex: e.detail.value,
      'form.registrationMode': this.data.regModeOptions[e.detail.value].value
    }, this.markDirty);
  },

  // Phone validation
  validatePhone: function(phone) {
    var digits = (phone || '').replace(/\D/g, '');
    if (!digits) return '请输入联系电话';
    if (digits.length !== 11) return '请输入正确的手机号码（11位）';
    if (!/^1[3-9]\d{9}$/.test(digits)) return '请输入正确的手机号码';
    return null;
  },

  // Validate registration mode extra fields
  validateRegMode: function(f) {
    var m = f.registrationMode || 'free';
    if (m === 'paid_online' && !f.regPrice) return '请输入活动价格';
    if (m === 'external_link' && !f.regLink) return '请输入报名链接';
    if (m === 'wechat_contact' && !f.regWechat) return '请输入微信号';
    if (m === 'phone_contact' && !f.regPhone) return '请输入报名联系电话';
    if (m === 'custom' && !f.regNote) return '请输入报名说明';
    return null;
  },

  onChooseLocation: function() {
    var self = this;
    wx.chooseLocation({ success: function(res) {
      if (res.name) self.setData({ 'form.location': res.name, 'form.latitude': res.latitude, 'form.longitude': res.longitude }, self.markDirty);
    }, fail: function(e) { if (!e.errMsg.includes('cancel')) wx.showToast({ title: '定位失败', icon: 'none' }); }});
  },
  clearLocation: function() { this.setData({ 'form.latitude': '', 'form.longitude': '' }, this.markDirty); },

  chooseCover: function() {
    var self = this;
    wx.chooseImage({ count: 1, sizeType: ['compressed'], success: function(r) {
      wx.showLoading({ title: '上传中' });
      wx.cloud.uploadFile({ cloudPath: 'activity_covers/' + Date.now() + '.png', filePath: r.tempFilePaths[0] }).then(function(u) {
        self.setData({ 'form.cover': u.fileID }, self.markDirty); wx.hideLoading();
      }).catch(function() { wx.hideLoading(); wx.showToast({ title: '上传失败', icon: 'none' }); });
    }});
  },

  nextStep: function() {
    var f = this.data.form; var s = this.data.step;
    if (s === 1) {
      if (!f.title) { wx.showToast({title:'请输入活动名称',icon:'none'}); return; }
      if (!f.cover) { wx.showToast({title:'请上传活动封面',icon:'none'}); return; }
      if (f.typeCategory === 'OTHER') {
        var ctErr = this.validateCustomType(f.typeName || this.data.customType);
        if (ctErr) { this.setData({ customTypeError: true }); wx.showToast({title: ctErr, icon:'none'}); return; }
        f.typeName = (this.data.customType || f.typeName || '').trim();
      }
    }
    if (s === 2) {
      if (!f.date) { wx.showToast({title:'请选择活动日期',icon:'none'}); return; }
      if (!f.time) { wx.showToast({title:'请选择开始时间',icon:'none'}); return; }
      if (!f.endTime) { wx.showToast({title:'请选择结束时间',icon:'none'}); return; }
      if (f.time >= f.endTime) { wx.showToast({title:'结束时间必须晚于开始时间',icon:'none'}); return; }
      if (!f.location) { wx.showToast({title:'请输入活动地点',icon:'none'}); return; }
      if (!f.contact) { wx.showToast({title:'请输入联系人',icon:'none'}); return; }
      var phoneErr = this.validatePhone(f.phone);
      if (phoneErr) { wx.showToast({title: phoneErr, icon:'none'}); return; }
    }
    if (s === 3) {
      var regErr = this.validateRegMode(f);
      if (regErr) { wx.showToast({title: regErr, icon:'none'}); return; }
    }
    if (s < 4) this.setData({ step: s + 1 });
  },
  prevStep: function() { if (this.data.step > 1) this.setData({ step: this.data.step - 1 }); },

  // Draft system
  autoSave: function() {
    if (this.data.submitting) return;
    this.saveDraft();
  },

  saveDraft: function() {
    var f = this.data.form;
    var hasData = f.title || f.cover || f.description || f.date || f.location;
    if (!hasData) return;
    var draft = { form: f, step: this.data.step, typeIndex: this.data.typeIndex, regModeIndex: this.data.regModeIndex, saveTime: new Date().toLocaleString(), _id: this.data.draftId || ('draft_' + Date.now()) };
    wx.setStorageSync('activityDraft', draft);
    this.setData({ saved: true, draftId: draft._id });
    wx.showToast({ title: '已保存草稿', icon: 'success', duration: 1000 });
  },

  // Delete draft with confirmation
  showDeleteDraft: function() {
    this.setData({ showDeleteConfirm: true });
  },
  hideDeleteConfirm: function() {
    this.setData({ showDeleteConfirm: false });
  },
  confirmDeleteDraft: function() {
    wx.removeStorageSync('activityDraft');
    this.setData({ showDeleteConfirm: false });
    wx.showToast({ title: '草稿已删除', icon: 'success', duration: 1500 });
    var self = this;
    setTimeout(function() { wx.navigateBack(); }, 1500);
  },

  getCompletionRate: function() {
    var f = this.data.form; var total = 6; var done = 0;
    if (f.title) done++; if (f.cover) done++; if (f.date && f.location) done++;
    if (f.description) done++; if (f.contact || f.phone) done++; if (f.rules) done++;
    return Math.round(done / total * 100);
  },

  // Exit interception
  goBack: function() {
    if (!this.data.saved) { this.setData({ showExitSheet: true }); return; }
    wx.navigateBack();
  },

  hideExitSheet: function() { this.setData({ showExitSheet: false }); },
  exitSave: function() { this.saveDraft(); this.setData({ showExitSheet: false }); setTimeout(function() { wx.navigateBack(); }, 300); },
  exitDiscard: function() { wx.removeStorageSync('activityDraft'); this.setData({ showExitSheet: false }); setTimeout(function() { wx.navigateBack(); }, 300); },
  stopBubble: function() {},

  submit: function() {
    var self = this;
    var f = self.data.form;
    if (!f.title || !f.date || !f.location) {
      wx.showToast({ title: '请填写必填项', icon: 'none' }); return;
    }
    var phoneErr = self.validatePhone(f.phone);
    if (phoneErr) { wx.showToast({title: phoneErr, icon:'none'}); return; }
    var regErr = self.validateRegMode(f);
    if (regErr) { wx.showToast({title: regErr, icon:'none'}); return; }

    wx.showModal({ title: '提交审核', content: '活动将提交至平台审核，审核通过后正式发布。确定提交吗？', success: function(r) {
      if (!r.confirm) return;
      self.setData({ submitting: true });
      var cleanPhone = (f.phone || '').replace(/\D/g, '');
      var openid = wx.getStorageSync('openid') || '';
      wx.cloud.callFunction({ name: 'activityManager', data: { action: 'create', data: {
        title: f.title, image: f.cover,
        type: f.typeCategory, typeCategory: f.typeCategory, typeName: f.typeName || f.typeCategory,
        description: f.description,
        date: f.date, time: f.time, endTime: f.endTime, location: f.location,
        latitude: f.latitude || '', longitude: f.longitude || '',
        maxParticipants: f.maxParticipants ? parseInt(f.maxParticipants) : null,
        organizer: f.organizer, contact: f.contact, phone: cleanPhone,
        registrationMode: f.registrationMode || 'free',
        regPrice: f.regPrice || '', regLink: f.regLink || '',
        regWechat: f.regWechat || '', regPhone: f.regPhone || '', regNote: f.regNote || '',
        rules: f.rules ? f.rules.split('\n') : [],
        creatorOpenid: openid, auditStatus: 'pending', status: 'draft'
      } } }).then(function(res) {
        self.setData({ submitting: false });
        if (res.result && res.result.success) {
          wx.removeStorageSync('activityDraft');
          wx.showToast({ title: '已提交审核', icon: 'success' });
          setTimeout(function() { wx.navigateBack(); }, 1500);
        } else { wx.showToast({ title: res.result.message || '提交失败', icon: 'none' }); }
      }).catch(function() { self.setData({ submitting: false }); wx.showToast({ title: '提交失败', icon: 'none' }); });
    }});
  }
});
