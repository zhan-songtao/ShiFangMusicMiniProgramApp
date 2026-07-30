// activity-detail.js
const app = getApp();
const auth = require('../../utils/auth');
const cloud = wx.cloud;
const { activityService, registrationService } = require('../../utils/cloud');

Page({
  data: {
    activity: null,
    isLoading: true,
    error: '',
    isRegistered: false,
    registrationInfo: null,
    canRegister: true,
    isEnded: false,
    isFull: false,
    isOngoing: false,
    contentImageUrls: [],
    buttonText: '立即报名',
    buttonDisabled: false,
    showShareModal: false,
    isCollected: false,
    activeTab: 'detail',
    theme: 'light',
    typeMap: {
      'special-concert': '专题歌会',
      'street-busking': '街头BUSKING',
      'mini-party': 'MINIPARTY',
      'holiday-special': '节日特别篇'
    }
  },

  onLoad: function(options) {
    this.initTheme();
    const activityId = options.id;
    if (!activityId) {
      wx.showToast({
        title: '缺少活动ID',
        icon: 'none'
      });
      setTimeout(() => {
        wx.navigateBack();
      }, 1500);
      return;
    }

    // 云环境已在 app.js 初始化
    this.activityId = activityId;
    this.loadActivityDetail();
  },

  // 加载活动详情
  loadActivityDetail: async function() {
    this.setData({ isLoading: true, error: '' });

    wx.showLoading({
      title: '加载中...',
    });

    try {
      // 使用activityService获取活动详情
      const res = await activityService.detail(this.activityId);
      console.log('获取活动详情结果:', res);
      
      if (res && res.success) {
        let activity = res.data;
        
        // 添加调试日志，查看activity对象的完整结构，特别是type字段
        console.log('活动详情完整数据:', activity);
        console.log('活动类型:', activity.type);
        console.log('活动类型映射:', this.data.typeMap);
        
        // 确保ID字段存在
        activity.id = activity._id || activity.id;
        
        // 格式化日期，去掉ISO格式中的T00:00:00.000Z部分
        if (activity.date) {
          const dateObj = new Date(activity.date);
          // 格式化为YYYY-MM-DD
          activity.formattedDate = dateObj.toISOString().split('T')[0];
        } else {
          activity.formattedDate = '';
        }
        
        // 优化图片处理：如果是云存储图片，获取临时链接确保有效性
        if (activity.image && activity.image.startsWith('cloud://')) {
          console.log('活动图片是云存储URL，获取临时文件链接');
          try {
            // 使用云开发获取临时文件URL，确保图片链接有效
            const tempUrlResult = await wx.cloud.getTempFileURL({
              fileList: [activity.image]
            });
            
            if (tempUrlResult.fileList && tempUrlResult.fileList[0] && tempUrlResult.fileList[0].tempFileURL) {
              const tempImgUrl = tempUrlResult.fileList[0].tempFileURL;
              console.log('获取临时文件URL成功:', tempImgUrl);
              // 使用临时链接替换原始fileID
              activity.image = tempImgUrl;
            } else {
              console.error('获取临时文件URL失败，使用默认图片');
              // 获取失败，使用默认图片
              activity.image = '/images/avatar.png';
            }
          } catch (imgError) {
            console.error('处理云存储图片失败:', imgError);
            // 处理失败，使用默认图片
            activity.image = '/images/avatar.png';
          }
        }
        
        // 计算是否可以报名（比较日期，活动当日仍可报名）
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        // Resolve content images cloud:// -> temp URLs
        var contentImages = activity.contentImages || [];
        var contentImageUrls = [];
        if (contentImages.length > 0) {
          var cloudImgs = contentImages.filter(function(u) { return u && u.indexOf('cloud://') === 0; });
          if (cloudImgs.length > 0) {
            try {
              var tmpRes = await wx.cloud.getTempFileURL({ fileList: cloudImgs });
              var urlMap = {};
              (tmpRes.fileList || []).forEach(function(f) { if (f.tempFileURL) urlMap[f.fileID] = f.tempFileURL; });
              contentImageUrls = contentImages.map(function(u) { return urlMap[u] || u; });
            } catch (e) { contentImageUrls = contentImages; }
          } else { contentImageUrls = contentImages; }
        }

                const activityDate = activity.date ? new Date(activity.date) : null;
        let canRegister = false;
        if (activityDate && !isNaN(activityDate.getTime())) {
          const actDay = new Date(activityDate.getFullYear(), activityDate.getMonth(), activityDate.getDate());
          canRegister = actDay >= today &&
                      (!activity.maxParticipants || activity.enrolledCount < activity.maxParticipants);
        } else {
          canRegister = false;
        }

        var isEnded = activityDate && !isNaN(activityDate.getTime()) && activityDate < today;
        var isFull = activity.maxParticipants && activity.enrolledCount >= activity.maxParticipants;

        let buttonText = '立即报名';
        if (!canRegister) {
          buttonText = isEnded ? '活动已结束' : '名额已满';
        }

        var isOngoing = activity.status === 'ongoing';

        this.setData({
          activity: activity,
          contentImageUrls: contentImageUrls,
          canRegister: canRegister,
          isEnded: isEnded,
          isFull: isFull,
          isOngoing: isOngoing,
          buttonText: buttonText,
          typeMap: this.data.typeMap
        });
        
        // 设置页面标题
        wx.setNavigationBarTitle({
          title: activity.title.length > 8 ? activity.title.substring(0, 8) + '...' : activity.title
        });
        
        // 检查用户是否已报名
        this.checkRegistrationStatus();
        // 检查用户是否已收藏
        this.checkCollectionStatus();
      } else {
        this.setData({
          error: res?.message || '获取活动详情失败',
          isLoading: false
        });
      }
    } catch (error) {
      console.error('获取活动详情失败:', error);
      this.setData({
        error: '网络异常，请重试',
        isLoading: false
      });
    } finally {
      wx.hideLoading();
      wx.stopPullDownRefresh(); // 在数据加载完成后结束下拉刷新
    }
  },

  // 检查用户是否已报名
  checkRegistrationStatus: async function() {
    // 只有在用户已登录的情况下才检查报名状态
    // 使用auth模块的isLoggedIn方法，而不是直接读取存储值
    const auth = require('../../utils/auth');
    const isLoggedIn = auth.isLoggedIn();
    console.log('活动详情页面检查登录状态:', isLoggedIn);
    if (!isLoggedIn) {
      this.setData({ isLoading: false });
      return;
    }

    try {
      // 使用registrationService检查报名状态
      const res = await registrationService.check(this.activityId);
      console.log('检查报名状态结果:', res);
      
      if (res && res.success) {
        const { isRegistered, registration } = res.data;
        
        console.log('报名状态检查结果:', { isRegistered, registration });
        
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const activityDate = new Date(this.data.activity.date);
        const actDay = activityDate && !isNaN(activityDate.getTime())
          ? new Date(activityDate.getFullYear(), activityDate.getMonth(), activityDate.getDate())
          : null;
        const enrolledCount = this.data.activity.enrolledCount || 0;
        const maxParticipants = this.data.activity.maxParticipants || Infinity;
        const isFull = enrolledCount >= maxParticipants;
        const isEnded = actDay ? actDay < today : true;
        const canRegister = !isFull && !isEnded;
        
        this.setData({
          isRegistered: isRegistered,
          registrationInfo: registration,
          canRegister: canRegister,
          buttonText: canRegister ? '立即报名' : (isEnded ? '活动已结束' : '名额已满'),
          buttonDisabled: isRegistered || !canRegister
        });
      } else {
        // 检查失败时，默认认为未报名
        this.setData({
          isRegistered: false,
          registrationInfo: null,
          canRegister: true,
          buttonText: '立即报名',
          buttonDisabled: false
        });
      }
    } catch (error) {
      console.error('检查报名状态失败:', error);
      // 检查失败时，默认认为未报名，允许用户尝试报名
      this.setData({
        isRegistered: false,
        registrationInfo: null,
        canRegister: true,
        buttonText: '立即报名',
        buttonDisabled: false
      });
    } finally {
      this.setData({ isLoading: false });
    }
  },
  
  // 处理报名
  handleRegistration: async function() {
    // 如果已经报名，不执行任何操作
    if (this.data.isRegistered) {
      return;
    }

    // 检查是否可以报名
    if (!this.data.canRegister) {
      return;
    }

    try {
      // 检查登录状态
      let isLoggedIn = await auth.checkLogin();

      if (!isLoggedIn) {
        // 如果未登录，在用户点击事件的直接处理函数中调用wx.getUserProfile
        // 这符合微信API要求：wx.getUserProfile必须在用户点击事件的直接处理函数中调用
        console.log('在点击事件中直接调用wx.getUserProfile...');
        const profileResult = await wx.getUserProfile({
          desc: '登录'
        });
        console.log('获取到用户微信信息');
        
        // 调用auth.login()函数，传递预获取的用户信息
        const loginResult = await auth.login({
          showLoading: true,
          forceLogin: false,
          userInfo: profileResult.userInfo
        });
        
        if (!loginResult.success) {
          // 如果登录失败，返回
          return;
        }
        
        // 更新登录状态
        isLoggedIn = true;
      }

      wx.showLoading({ title: '正在报名...' });

      // 使用registrationService进行报名
      const result = await registrationService.create({
        activityId: this.activityId,
        registrationTime: new Date().toISOString(),
        status: 'pending',
        userInfo: auth.getUserInfo()
      });

      wx.hideLoading();
      
      if (result && result.success) {
        wx.showToast({
          title: '报名成功',
          icon: 'success'
        });

        // 更新报名状态
        this.setData({
          isRegistered: true,
          registrationInfo: result.data,
          buttonText: '已报名',
          buttonDisabled: true
        });
        
        // 重新检查报名状态，确保registrationInfo正确设置
        setTimeout(() => {
          this.checkRegistrationStatus();
        }, 500);
      } else {
        wx.showToast({
          title: result?.message || '报名失败，请重试',
          icon: 'none'
        });
      }
    } catch (error) {
      console.error('报名失败:', error);
      wx.hideLoading();
      // 用户取消授权，返回友好提示
      if (error.errMsg && error.errMsg.includes('cancel')) {
        wx.showToast({
          title: '您取消了微信授权，无法完成账号绑定',
          icon: 'none',
          duration: 3000
        });
      } else {
        wx.showToast({
          title: '报名失败，请重试',
          icon: 'none'
        });
      }
    }
  },
  
  // 拨打电话
  makePhoneCall: function(e) {
    const phoneNumber = e.currentTarget.dataset.phone;
    if (phoneNumber) {
      wx.makePhoneCall({
        phoneNumber: phoneNumber
      });
    }
  },

  // 刷新页面
  refreshPage: function() {
    this.loadActivityDetail();
  },
  


  // 下拉刷新
  onPullDownRefresh: function() {
    this.loadActivityDetail();
  },

  // 取消报名按钮点击事件
  onCancelRegistration: function() {
    wx.showModal({
      title: '取消报名',
      content: '确定要取消报名此活动吗？',
      success: async (res) => {
        if (res.confirm) {
          await this.cancelRegistration();
        }
      }
    });
  },
  
  // 分享按钮点击事件
  onShare: function() {
    console.log('分享按钮被点击');
    // 显示分享弹窗
    this.setData({
      showShareModal: true
    });
  },
  
  // 转发给朋友
  onShareToFriend: function() {
    console.log('转发给朋友被点击');
    // 使用微信自带的分享功能，调用wx.showShareMenu显示分享菜单
    wx.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline']
    });
    // 关闭自定义分享弹窗，让用户使用微信系统分享功能
    this.onCloseShareModal();
    // 提示用户使用右上角分享
    wx.showToast({
      title: '请点击右上角分享给朋友',
      icon: 'none',
      duration: 2000
    });
  },
  
  // 关闭分享弹窗
  onCloseShareModal: function() {
    this.setData({
      showShareModal: false
    });
  },
  
  // 阻止事件冒泡
  stopPropagation: function() {
    // 阻止事件冒泡到父元素
  },
  
  // 分享到朋友圈
  onShareTimeline: function() {
    const activity = this.data.activity;
    if (!activity) return {};
    
    return {
      title: activity.title,
      query: 'id=' + activity.id,
      imageUrl: activity.image || '/images/avatar.png'
    };
  },
  
  // 转发给朋友
  onShareAppMessage: function() {
    const activity = this.data.activity;
    if (!activity) return {};
    
    return {
      title: activity.title,
      path: '/pages/activity-detail/activity-detail?id=' + activity.id,
      imageUrl: activity.image || '/images/avatar.png'
    };
  },
  
  // 预加载图片，将网络图片转换为本地临时路径
  preloadImages: async function(imageUrls) {
    const preloadedImages = [];
    
    for (const url of imageUrls) {
      if (url && (url.startsWith('http') || url.startsWith('cloud://'))) {
        try {
          // 增加图片URL检查
          const processedUrl = this.processImageUrl(url);
          if (!processedUrl) {
            console.warn('图片URL无效，使用默认图片:', url);
            preloadedImages.push({
              originalUrl: url,
              tempPath: '/images/avatar.png'
            });
            continue;
          }
          
          // 如果是云存储URL，先获取临时文件链接
          let tempUrl = processedUrl;
          if (processedUrl.startsWith('cloud://')) {
            try {
              const tempUrlResult = await wx.cloud.getTempFileURL({
                fileList: [processedUrl]
              });
              if (tempUrlResult.fileList && tempUrlResult.fileList[0] && tempUrlResult.fileList[0].tempFileURL) {
                tempUrl = tempUrlResult.fileList[0].tempFileURL;
                console.log('获取云存储临时链接成功:', tempUrl);
              } else {
                console.error('获取云存储临时链接失败，使用默认图片');
                preloadedImages.push({
                  originalUrl: url,
                  tempPath: '/images/avatar.png'
                });
                continue;
              }
            } catch (cloudError) {
              console.error('云存储操作失败:', cloudError);
              preloadedImages.push({
                originalUrl: url,
                tempPath: '/images/avatar.png'
              });
              continue;
            }
          }
          
          // 使用wx.getImageInfo获取本地临时路径
          try {
            const imageInfo = await new Promise((resolve, reject) => {
              // 增加超时处理
              const timeout = setTimeout(() => {
                reject(new Error('图片加载超时'));
              }, 5000);
              
              wx.getImageInfo({
                src: tempUrl,
                success: (res) => {
                  clearTimeout(timeout);
                  resolve(res);
                },
                fail: (err) => {
                  clearTimeout(timeout);
                  reject(err);
                }
              });
            });
            
            preloadedImages.push({
              originalUrl: url,
              tempPath: imageInfo.path
            });
            console.log('预加载图片成功:', url, '→', imageInfo.path);
          } catch (imageError) {
            console.error('图片加载失败（可能是域名未配置）:', tempUrl, imageError);
            // 加载失败，使用默认图片
            preloadedImages.push({
              originalUrl: url,
              tempPath: '/images/avatar.png'
            });
          }
        } catch (error) {
          console.error('预加载图片失败:', url, error);
          // 加载失败，使用默认图片
          preloadedImages.push({
            originalUrl: url,
            tempPath: '/images/avatar.png'
          });
        }
      } else {
        // 如果不是网络URL，直接使用
        preloadedImages.push({
          originalUrl: url,
          tempPath: url || '/images/avatar.png'
        });
      }
    }
    
    return preloadedImages;
  },
  
  // 预加载单张图片，失败返回默认图
  loadImage: function(url) {
    const fallback = '/images/avatar.png';
    if (!url) return Promise.resolve(fallback);
    const src = this.processImageUrl(url);
    if (!src) return Promise.resolve(fallback);
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve(fallback), 5000);
      wx.getImageInfo({
        src,
        success: (res) => { clearTimeout(timer); resolve(res.path); },
        fail: () => { clearTimeout(timer); resolve(fallback); }
      });
    });
  },

  // 处理图片URL，确保格式正确
  processImageUrl: function(url) {
    if (!url) return null;
    
    // 移除可能存在的特殊字符
    let processedUrl = url.replace(/^[`'"\s]+|[`'"\s]+$/g, '');
    
    // 检查URL格式
    if (!processedUrl.startsWith('http') && !processedUrl.startsWith('cloud://')) {
      console.warn('图片URL格式不正确:', processedUrl);
      return null;
    }
    
    return processedUrl;
  },

  // 生成海报
  onGeneratePoster: async function() {
    wx.showLoading({ title: '正在生成海报...' });
    
    try {
      // 1. 函数开头：先拿数据，先setData
      // 获取屏幕宽度，用于响应式设计
      const { windowWidth } = wx.getSystemInfoSync();
      const canvasWidth = Math.floor(windowWidth * 0.9);
      const canvasHeight = Math.floor(canvasWidth * 1.4);
      
      // 先setData，避免在绘制过程中触发页面重绘
      this.setData({ canvasWidth, canvasHeight });
      console.log('设置画布尺寸成功:', { canvasWidth, canvasHeight });
      
      // 获取活动数据
      const activity = this.data.activity;
      if (!activity) {
        throw new Error('活动信息不存在');
      }
      
      // 并行预加载所有图片
      const userInfo = await this.getUserInfo();
      const qrCodeUrl = await this.getWxaCode();
      const [activityImagePath, avatarPath, qrCodePath] = await Promise.all([
        this.loadImage(activity.image),
        this.loadImage(userInfo?.avatarUrl),
        this.loadImage(qrCodeUrl)
      ]);
      
      // 绘制海报 - 深色主题，品牌绿底栏
      const ctx = wx.createCanvasContext('posterCanvas');
      console.log('获取旧版Canvas上下文成功，开始绘制海报');
      
      // 强制设置为旧API模式
      const isOldAPI = true;
      
      // 检查ctx是否存在
      if (!ctx) {
        console.error('获取Canvas上下文失败，无法绘制海报');
        throw new Error('获取Canvas上下文失败');
      }
      
      // 深色背景
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      console.log('绘制海报背景成功');
      
      // 计算内容区域
      const padding = Math.floor(canvasWidth * 0.05);
      const contentWidth = Math.floor(canvasWidth - padding * 2);
      const contentX = Math.floor(padding);
      let contentY = Math.floor(padding);
      
      // 绘制活动封面图
      const coverHeight = Math.floor(contentWidth * 0.6);
      const coverX = Math.floor(contentX);
      const coverY = Math.floor(contentY);
      
      // 绘制背景
      ctx.fillStyle = '#faad14';
      ctx.fillRect(coverX, coverY, contentWidth, coverHeight);
      
      // 绘制活动图片
      try {
        ctx.setGlobalAlpha(1.0);
        ctx.drawImage(activityImagePath, coverX, coverY, contentWidth, coverHeight);
        ctx.setGlobalAlpha(1.0);
        console.log('绘制活动图片成功');
      } catch (error) {
        console.error('绘制活动图片失败:', error);
        // 绘制默认图标
        ctx.fillStyle = '#999';
        ctx.setFontSize(Math.floor(coverHeight * 0.3));
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🎵', Math.floor(coverX + contentWidth / 2), Math.floor(coverY + coverHeight / 2));
      }

      const W = canvasWidth, H = canvasHeight;
      const p = Math.floor(W * 0.06);
      let cY = Math.floor(H * 0.38 + W * 0.04);
      const typeName = (this.data.typeMap[activity.type] || 'ACTIVITY').toUpperCase();
      const self = this;

      // full-width cover with gradient blend
      var coverH = Math.floor(H * 0.38);
      ctx.save();
      self.drawRoundedRect(ctx, 0, 0, W, coverH, 0);
      ctx.clip();
      ctx.fillStyle = '#2a2a2e';
      ctx.fillRect(0, 0, W, coverH);
      ctx.drawImage(activityImagePath, 0, 0, W, coverH);
      ctx.restore();
      var coverGrad = ctx.createLinearGradient(0, coverH - 60, 0, coverH);
      coverGrad.addColorStop(0, 'rgba(0,0,0,0)');
      coverGrad.addColorStop(1, '#FFFFFF');
      ctx.fillStyle = coverGrad;
      ctx.fillRect(0, coverH - 60, W, 60);

      // type label
      ctx.fillStyle = '#1A1A1A';
      ctx.font = 'bold ' + Math.floor(W * 0.032) + 'px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(typeName, p, cY);
      cY += Math.floor(W * 0.06);

      // title (white on dark)
      ctx.fillStyle = '#fff';
      ctx.font = 'bold ' + Math.floor(W * 0.058) + 'px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      var tLines = self.wrapText(ctx, activity.title, W - p * 2, Math.floor(W * 0.058));
      tLines.forEach(function(line) {
        ctx.fillText(line, p, cY);
        cY += Math.floor(W * 0.068);
      });
      cY += Math.floor(W * 0.025);

      // info rows
      var fSize = Math.floor(W * 0.036);
      var fGap = Math.floor(W * 0.044);
      ctx.font = fSize + 'px sans-serif';
      ctx.textBaseline = 'middle';
      if (activity.formattedDate) {
        ctx.fillStyle = '#888';
        ctx.textAlign = 'left';
        ctx.fillText('📅', p, cY);
        ctx.fillStyle = '#bbb';
        ctx.fillText(activity.formattedDate + (activity.time ? '  ' + activity.time : ''), p + Math.floor(W * 0.06), cY);
        cY += fGap;
      }
      if (activity.location) {
        ctx.fillStyle = '#888';
        ctx.fillText('📍', p, cY);
        ctx.fillStyle = '#bbb';
        ctx.fillText(activity.location, p + Math.floor(W * 0.06), cY);
        cY += fGap;
      }
      cY += Math.floor(W * 0.03);

      // divider
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p, cY);
      ctx.lineTo(W - p, cY);
      ctx.stroke();
      cY += Math.floor(W * 0.04);

      // user avatar + invite
      var avS = Math.floor(W * 0.09);
      ctx.save();
      ctx.beginPath();
      ctx.arc(p + avS / 2, cY + avS / 2, avS / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(avatarPath, p, cY, avS, avS);
      ctx.restore();
      ctx.fillStyle = '#ccc';
      ctx.font = Math.floor(W * 0.035) + 'px sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText((userInfo && userInfo.nickName ? userInfo.nickName : '拾方音乐') + ' 邀请你参加', p + avS + Math.floor(W * 0.03), cY + avS / 2);
      cY += avS + Math.floor(W * 0.04);

      // brand green footer with QR
      var ftH = Math.floor(H * 0.14);
      var ftY = H - ftH;
      ctx.fillStyle = '#1A1A1A';
      ctx.fillRect(0, ftY, W, ftH);

      var qrS = Math.floor(ftH * 0.65);
      var qrX = W - p - qrS;
      var qrY = ftY + Math.floor((ftH - qrS) / 2);
      ctx.fillStyle = '#fff';
      ctx.fillRect(qrX - 4, qrY - 4, qrS + 8, qrS + 8);
      ctx.drawImage(qrCodePath, qrX, qrY, qrS, qrS);

      ctx.fillStyle = '#1A1A2E';
      ctx.font = 'bold ' + Math.floor(W * 0.044) + 'px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('拾方音乐', p, ftY + ftH * 0.38);
      ctx.font = Math.floor(W * 0.03) + 'px sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(26,26,26,0.7)';
      ctx.fillText('长按识别小程序码 · 立即报名', p, ftY + ftH * 0.66);

      ctx.draw(false, () => {
        setTimeout(() => {
          wx.canvasToTempFilePath({
            canvasId: 'posterCanvas',
            x: 0, y: 0, width: W, height: H,
            destWidth: W * 3, destHeight: H * 3,
            success: (res) => {
              self.saveImageToAlbum(res.tempFilePath);
              wx.hideLoading();
              wx.showToast({ title: '海报已保存到相册', icon: 'success' });
            },
            fail: (err) => {
              console.error('截图失败:', err);
              wx.hideLoading();
              wx.showToast({ title: '生成失败，请重试', icon: 'none' });
            }
          }, self);
        }, 800);
      });

    } catch (error) {
      console.error('生成海报失败:', error);
      wx.hideLoading();
      wx.showToast({
        title: '生成海报失败，请重试',
        icon: 'none'
      });
    }
  },
  
  // 获取用户信息
  getUserInfo: async function() {
    try {
      const auth = require('../../utils/auth');
      const userInfo = auth.getUserInfo();
      
      // 处理用户信息，确保头像URL正确
      if (userInfo) {
        let avatarUrl = userInfo.avatarUrl;
        
        // 检查并修复头像URL
        if (!avatarUrl) {
          // 如果没有头像URL，使用默认头像
          avatarUrl = '/images/avatar.png';
        } else {
          // 处理可能的URL问题
          const processedAvatarUrl = this.processImageUrl(avatarUrl);
          if (processedAvatarUrl) {
            avatarUrl = processedAvatarUrl;
          } else {
            avatarUrl = '/images/avatar.png';
          }
        }
        
        // 如果是云存储URL，获取临时文件链接
        if (avatarUrl.startsWith('cloud://')) {
          try {
            const tempUrlResult = await wx.cloud.getTempFileURL({
              fileList: [avatarUrl]
            });
            
            if (tempUrlResult.fileList && tempUrlResult.fileList[0] && tempUrlResult.fileList[0].tempFileURL) {
              avatarUrl = tempUrlResult.fileList[0].tempFileURL;
              console.log('获取头像临时文件URL成功:', avatarUrl);
            }
          } catch (tempUrlError) {
            console.error('获取头像临时文件URL失败:', tempUrlError);
            // 获取失败，使用默认头像
            avatarUrl = '/images/avatar.png';
          }
        }
        
        console.log('用户信息:', {
          nickName: userInfo.nickName,
          avatarUrl: avatarUrl
        });
        
        return {
          avatarUrl: avatarUrl,
          nickName: userInfo.nickName || '用户'
        };
      }
      
      return {
        avatarUrl: '/images/avatar.png',
        nickName: '用户'
      };
    } catch (error) {
      console.error('获取用户信息失败:', error);
      return {
        avatarUrl: '/images/avatar.png',
        nickName: '用户'
      };
    }
  },
  
  // 获取小程序码
  getWxaCode: async function() {
    try {
      // 尝试通过云函数获取小程序码
      const activityId = this.activityId;
      console.log('开始获取小程序码，活动ID:', activityId);
      
      // 确保scene参数是简单字符串，不超过32个字符
      const scene = `id=${activityId}`.substring(0, 32);
      console.log('scene参数:', scene);
      
      try {
        const result = await wx.cloud.callFunction({
          name: 'getWxaCode',
          data: {
            scene: scene,
            page: 'pages/activity-detail/activity-detail'
          }
        });
        
        console.log('云函数调用结果:', result);
        
        if (result && result.result && result.result.fileID) {
          // 获取临时文件URL
          const tempUrlResult = await wx.cloud.getTempFileURL({
            fileList: [result.result.fileID]
          });
          
          console.log('获取临时文件URL结果:', tempUrlResult);
          
          if (tempUrlResult.fileList && tempUrlResult.fileList[0] && tempUrlResult.fileList[0].tempFileURL) {
            return tempUrlResult.fileList[0].tempFileURL;
          }
        }
      } catch (cloudError) {
        console.error('云函数调用失败，使用默认图片:', cloudError);
      }
      
      // 如果获取失败，使用默认图片
      console.log('小程序码获取失败，使用默认图片');
      return '/images/avatar.png';
    } catch (error) {
      console.error('获取小程序码失败:', error);
      return '/images/avatar.png';
    }
  },
  
  // 保存图片到相册（带权限请求）
  saveImageToAlbum: async function(filePath) {
    try {
      // 检查权限
      const scope = 'scope.writePhotosAlbum';
      const { authSetting } = await wx.getSetting();
      
      if (!authSetting[scope]) {
        // 请求权限
        const { authSetting: newAuthSetting } = await wx.authorize({
          scope
        });
        
        if (!newAuthSetting[scope]) {
          // 用户拒绝授权
          wx.showModal({
            title: '需要权限',
            content: '保存海报需要相册权限，请在设置中开启',
            success: (res) => {
              if (res.confirm) {
                wx.openSetting();
              }
            }
          });
          throw new Error('用户拒绝授权');
        }
      }
      
      // 保存图片
      await wx.saveImageToPhotosAlbum({
        filePath
      });
    } catch (error) {
      console.error('保存图片失败:', error);
      throw error;
    }
  },
  
  // 绘制圆角矩形
  drawRoundedRect: function(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.arc(x + width - radius, y + radius, radius, 3 * Math.PI / 2, 0);
    ctx.lineTo(x + width, y + height - radius);
    ctx.arc(x + width - radius, y + height - radius, radius, 0, Math.PI / 2);
    ctx.lineTo(x + radius, y + height);
    ctx.arc(x + radius, y + height - radius, radius, Math.PI / 2, Math.PI);
    ctx.lineTo(x, y + radius);
    ctx.arc(x + radius, y + radius, radius, Math.PI, 3 * Math.PI / 2);
    ctx.closePath();
    // 只绘制路径，不填充，避免覆盖活动图片
  },
  
  // 文字换行处理
  wrapText: function(ctx, text, maxWidth, lineHeight) {
    const lines = [];
    let currentLine = '';
    
    for (let i = 0; i < text.length; i++) {
      currentLine += text[i];
      const metrics = ctx.measureText(currentLine);
      
      if (metrics.width > maxWidth) {
        lines.push(currentLine.slice(0, -1));
        currentLine = text[i];
      }
    }
    
    if (currentLine) {
      lines.push(currentLine);
    }
    
    return lines;
  },
  
  // 核心逻辑：强制等待图片完全就位再画
  drawImageToCanvas: async function(ctx, url, x, y, w, h, isOldAPI) {
    return new Promise((resolve) => {
      wx.getImageInfo({
        src: url.replace(/`|'|"/g, ""), // 彻底剔除反引号
        success: (res) => {
          console.log('图片转换成功，准备绘制:', res.path);
          if (isOldAPI) {
            ctx.drawImage(res.path, Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
            resolve();
          } else {
            // 新API逻辑（虽然我们主要使用旧API）
            const img = canvas.createImage();
            img.onload = () => {
              ctx.drawImage(img, Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
              resolve();
            };
            img.src = res.path;
          }
        },
        fail: (err) => {
          console.error('图片转换失败，跳过绘制:', url, err);
          resolve(); // 即使失败也要继续，防止海报生成卡死
        }
      });
    });
  },
  
  checkCollectionStatus: async function() {
    try {
      var auth = require('../../utils/auth');
      if (!auth.isLoggedIn()) return;

      // 先用云函数，失败则降级到本地存储
      try {
        var res = await wx.cloud.callFunction({
          name: 'collectionManager',
          data: { action: 'check', data: { activityId: this.activityId } }
        });
        this.setData({
          isCollected: !!(res.result && res.result.data && res.result.data.isCollected)
        });
      } catch (e) {
        var favs = wx.getStorageSync('favorites') || [];
        this.setData({ isCollected: favs.indexOf(this.activityId) !== -1 });
      }
    } catch (error) {
      console.error('检查收藏状态失败:', error);
    }
  },

  onFavorite: async function() {
    try {
      var auth = require('../../utils/auth');
      if (!auth.isLoggedIn()) {
        wx.showToast({ title: '请先登录', icon: 'none' });
        return;
      }

      var action = this.data.isCollected ? 'cancel' : 'create';
      try {
        var res = await wx.cloud.callFunction({
          name: 'collectionManager',
          data: { action: action, data: { activityId: this.activityId } }
        });
        if (res.result && res.result.success) {
          this.setData({ isCollected: !this.data.isCollected });
          wx.showToast({ title: this.data.isCollected ? '已收藏' : '已取消', icon: 'success' });
          return;
        }
      } catch (e) {
        // 云函数未部署，降级本地存储
        var favs = wx.getStorageSync('favorites') || [];
        if (this.data.isCollected) {
          favs = favs.filter(function(id) { return id !== this.activityId; }.bind(this));
        } else {
          favs.push(this.activityId);
        }
        wx.setStorageSync('favorites', favs);
        this.setData({ isCollected: !this.data.isCollected });
        wx.showToast({ title: this.data.isCollected ? '已收藏' : '已取消', icon: 'success' });
      }
    } catch (error) {
      console.error('收藏操作失败:', error);
      wx.showToast({ title: '操作失败', icon: 'none' });
    }
  },

  // 取消报名
  cancelRegistration: async function() {
    try {
      console.log('取消报名前的registrationInfo:', this.data.registrationInfo);
      
      // 检查registrationInfo和_id是否存在，如果不存在，先重新检查报名状态
      if (!this.data.registrationInfo || !this.data.registrationInfo._id) {
        console.log('registrationInfo不存在，正在重新检查报名状态');
        await this.checkRegistrationStatus();
        
        // 检查完后再判断一次
        if (!this.data.registrationInfo || !this.data.registrationInfo._id) {
          wx.showToast({
            title: '报名信息有误，请刷新页面重试',
            icon: 'none'
          });
          return;
        }
      }
      
      wx.showLoading({ title: '正在取消报名...' });
      
      // 使用registrationService.cancel方法取消报名，确保传递的是字符串或数字
      const registrationId = this.data.registrationInfo._id.toString();
      const result = await registrationService.cancel(registrationId);
      
      wx.hideLoading();
      
      console.log('取消报名结果:', result);
      
      if (result && result.success) {
        wx.showToast({
          title: '取消报名成功',
          icon: 'success'
        });
        
        // 强制更新本地状态，确保UI立即反映取消状态
        this.setData({
          isRegistered: false,
          registrationInfo: null,
          canRegister: true,
          buttonText: '立即报名',
          buttonDisabled: false
        });
        
        // 重新加载活动详情，确保数据最新
        this.loadActivityDetail();
      } else {
        wx.showToast({
          title: result?.message || '取消报名失败，请重试',
          icon: 'none'
        });
      }
    } catch (error) {
      console.error('取消报名失败:', error);
      wx.hideLoading();
      wx.showToast({
        title: '取消报名失败，请重试',
        icon: 'none'
      });
    }
  },

  initTheme: function() {
    const savedTheme = wx.getStorageSync('theme') || 'light';
    this.setData({ theme: savedTheme });
  },

  goBack: function() {
    wx.navigateBack({ delta: 1 });
  },

  switchTab: function(e) {
    this.setData({ activeTab: e.currentTarget.dataset.tab });
  },

  previewContentImage: function(e) {
    var urls = this.data.contentImageUrls || [];
    var current = e.currentTarget.dataset.url;
    wx.previewImage({ urls: urls, current: current });
  },

  openNavigation: function() {
    var a = this.data.activity;
    if (!a || !a.location) return;
    if (a.latitude && a.longitude) {
      wx.openLocation({
        latitude: parseFloat(a.latitude),
        longitude: parseFloat(a.longitude),
        name: a.location,
        address: a.location,
        scale: 16
      });
    } else {
      wx.showModal({
        title: '活动地点',
        content: a.location + '\n\n暂未设置定位坐标，请联系主办方获取具体位置',
        showCancel: false,
        confirmText: '知道了'
      });
    }
  },

  // 图片加载失败处理
  onImageError: function() {
    console.log('活动封面图片加载失败，使用默认图片');
    this.setData({
      'activity.image': '/images/avatar.png'
    });
  }
});