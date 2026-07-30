// mine.js
const app = getApp();
const cloud = wx.cloud;
const cloudConfig = require('../../cloudConfig.js');
const auth = require('../../utils/auth');
const { registrationService } = require('../../utils/cloud');

Page({
  data: {
    userInfo: {},
    isLoggedIn: false,
    isLoading: false,
    isAdmin: false,
    entryStatus: '',
    adminTapCount: 0,
    adminTapTimer: null,
    statistics: {
      registrations: 0,
      completedActivities: 0,
      favorites: 0
    },
    theme: 'light'
  },

  onLoad: function() {
    // 云环境已在 app.js 初始化
    this.initTheme();
    
    // 检查用户登录状态
    this.checkLoginStatus();
  },

  // 页面显示时重新检查登录状态和更新数据
  onShow: function() {
    console.log('页面显示，重新检查登录状态和主题');
    // 强制延迟检查，确保从登录/注册页面返回时能正确获取最新状态
    setTimeout(() => {
      this.checkLoginStatus();
      // 更新主题
      this.initTheme();
    }, 300);
  },
  
  /**
   * 初始化主题
   */
  initTheme: function() {
    try {
      // 从本地存储获取主题
      const savedTheme = wx.getStorageSync('theme') || 'light';
      
      // 更新页面主题
      this.setData({
        theme: savedTheme
      });
      
      console.log('我的页面主题初始化完成:', savedTheme);
    } catch (error) {
      console.error('我的页面主题初始化失败:', error);
      // 出错时重置为浅色模式
      this.setData({
        theme: 'light'
      });
    }
  },

  /**
   * 检查登录状态
   */
  checkLoginStatus: function() {
    try {
      // 使用auth.js中的函数获取用户信息和登录状态
      const userInfo = auth.getUserInfo();
      console.log('从auth.js获取的user_info:', userInfo);
      
      // 使用auth.js中的isLoggedIn函数检查登录状态
      const isLoggedIn = auth.isLoggedIn();
      console.log('从auth.js获取的登录状态:', isLoggedIn);
      
      // 检查管理员登录状态
      const isAdmin = wx.getStorageSync('isAdmin');
      console.log('是否是管理员:', isAdmin);
      
      // 确保nickName和nickname字段存在
      const nickName = userInfo?.nickName || userInfo?.nickname || '用户';
      console.log('最终显示的nickName:', nickName);
      
      // 直接设置数据，不需要复杂的处理
      this.setData({
        userInfo: userInfo || {},
        isLoggedIn: isLoggedIn, // 使用auth.js中的登录状态
        isAdmin: isAdmin,
        nickName: nickName,
        nickname: nickName
      });
      
      // 如果已登录，获取用户数据统计
      if (isLoggedIn) {
        this.getUserStatistics();
        this.loadEntryStatus();
      }

      // 记录到控制台
      console.log('当前登录状态设置为:', isLoggedIn);
      console.log('最终显示的userInfo:', userInfo || {});
      console.log('最终显示的nickName:', nickName);
      
    } catch (error) {
      console.error('检查登录状态时出错:', error);
      // 出错时重置状态为未登录
      this.setData({
        userInfo: {},
        isLoggedIn: false,
        isAdmin: false,
        nickName: '用户',
        nickname: '用户'
      });
    }
  },

  // 处理登录 - 使用微信小程序最新的登录方式
  onLogin: async function() {
    console.log('onLogin函数被调用，isLoggedIn状态:', this.data.isLoggedIn);
    
    try {
      // 检查是否已经有登录状态
      const isLoggedIn = auth.isLoggedIn();
      const userInfo = auth.getUserInfo();
      const openid = auth.getOpenid();
      
      console.log('登录前检查:', { isLoggedIn, hasUserInfo: !!userInfo, hasOpenid: !!openid });
      
      // 如果已经登录，询问用户是否使用上次登录的账号
      if (isLoggedIn && userInfo && openid) {
        // 如果已经登录，询问用户是否使用上次登录的账号
        wx.showModal({
          title: '登录确认',
          content: '是否使用上次登录的账号？',
          success: async (res) => {
            if (res.confirm) {
              // 用户选择是，直接更新页面状态
              this.checkLoginStatus();
              wx.showToast({
                title: '登录成功',
                icon: 'success',
                duration: 2000
              });
              this.getUserStatistics();
            } else {
              // 用户选择否，清除登录状态，重新登录
              auth.logout();
              this.onLogin();
            }
          }
        });
        return;
      }
      
      // 未登录状态下，调用wx.getUserProfile获取用户授权信息
      console.log('在点击事件中直接调用wx.getUserProfile...');
      const profileResult = await wx.getUserProfile({
        desc: '登录'
      });
      console.log('获取到用户微信信息:', profileResult.userInfo);
      
      // 调用wx.login获取用户的openid
      const loginRes = await wx.login();
      console.log('获取到微信登录code:', loginRes.code);
      
      // 调用auth.login()函数，传递code和用户信息
      const loginResult = await auth.login({
        showLoading: true,
        forceLogin: true,
        code: loginRes.code,
        userInfo: profileResult.userInfo
      });
      
      console.log('登录结果:', loginResult);
      
      if (loginResult.success) {
        // 登录成功，调用checkLoginStatus函数更新页面状态
        this.checkLoginStatus();
        
        // 显示登录成功提示
        wx.showToast({
          title: '登录成功',
          icon: 'success',
          duration: 2000
        });
        
        // 登录成功后直接更新页面状态，不再跳转到profile页面
        this.getUserStatistics();
      } else {
        // 登录失败，显示失败原因
        wx.showToast({
          title: loginResult.message || '登录失败',
          icon: 'none',
          duration: 3000
        });
      }
    } catch (error) {
      console.error('登录过程中发生异常:', error);
      // 用户取消授权，返回友好提示
      if (error.errMsg && error.errMsg.includes('cancel')) {
        wx.showToast({
          title: '您取消了微信授权，无法完成账号绑定',
          icon: 'none',
          duration: 3000
        });
      } else {
        wx.showToast({
          title: '登录异常，请重试',
          icon: 'none',
          duration: 3000
        });
      }
    }
  },

  // 获取用户数据统计
  getUserStatistics: async function() {
    if (!this.data.isLoggedIn) return;
    
    this.setData({ isLoading: true });
    
    try {
      // 统计报名数：排除已取消 + 活动日期未过期的（与"待参与"一致）
      const res = await registrationService.userList({ page: 1, pageSize: 50 });
      var registrations = 0;
      var favorites = 0;

      if (res && res.success && res.data && res.data.list) {
        var today = new Date();
        today = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        registrations = res.data.list.filter(function(r) {
          if (!r || r.status === 'cancelled' || r.status === 'cancel') return false;
          if (!r.activityDate) return true;
          var d = r.activityDate;
          var match = typeof d === 'string' ? d.match(/(\d{4}-\d{2}-\d{2})/) : null;
          if (match) d = match[1];
          var date = new Date(d);
          return !isNaN(date.getTime()) && new Date(date.getFullYear(), date.getMonth(), date.getDate()) >= today;
        }).length;
      }
      
      // 获取收藏数量（使用本地存储，避免依赖云函数）
      favorites = wx.getStorageSync('favoritesCount') || 0;
      const favoritesList = wx.getStorageSync('favorites') || [];
      // 确保收藏数量与实际收藏列表一致
      if (favorites !== favoritesList.length) {
        favorites = favoritesList.length;
        wx.setStorageSync('favoritesCount', favorites);
      }
      
      this.setData({
        statistics: {
          registrations: registrations,
          completedActivities: 0,
          favorites: favorites
        },
        isLoading: false
      });
      
      // 保存收藏数量到本地存储，方便其他地方使用
      wx.setStorageSync('favoritesCount', favorites);
    } catch (error) {
      console.error('获取用户统计失败:', error);
      this.setData({ isLoading: false });
      wx.showToast({
        title: '获取统计数据失败',
        icon: 'none'
      });
    }
  },

  // 跳转到我的活动报名
  goToRegistrations: function() {
    this.checkAndNavigate('/pages/my-registrations/my-registrations', '我的活动报名');
  },

  // 跳转到我的订单
  goToOrders: function() {
    wx.navigateTo({ url: '/pages/my-orders/my-orders' });
  },

  // 跳转到我的收藏
  goToFavorites: function() {
    wx.navigateTo({ url: '/pages/my-collections/my-collections' });
  },

  // 跳转到历史浏览
  goToHistory: function() {
    wx.showToast({ title: '历史浏览即将上线', icon: 'none' });
  },

  // 跳转到实名认证
  goToRealnameAuth: function() {
    wx.navigateTo({ url: '/pages/realname-auth/realname-auth' });
  },

  // 跳转到关于我们
  goToAbout: function() {
    wx.navigateTo({ url: '/pages/about/about' });
  },

  // 跳转到联系我们
  goToContact: function() {
    wx.showToast({ title: '客服功能开发中', icon: 'none' });
  },

  // 跳转到设置
  goToSettings: function() {
    // 跳转到设置页面
    wx.navigateTo({
      url: '/pages/settings/settings'
    });
  },

  // 点击用户信息区域（登录状态下）
  onUserInfoTap: function() {
    console.log('点击用户信息区域，跳转到个人资料页面');
    wx.navigateTo({
      url: '/pages/edit-profile/edit-profile'
    });
  },

  // 修改个人资料
  goToEditProfile: function() {
    wx.navigateTo({
      url: '/pages/edit-profile/edit-profile'
    });
  },

  // 推荐有礼
  goToInvite: function() {
    wx.showToast({
      title: '推荐有礼功能即将上线',
      icon: 'none'
    });
  },

  // 兑换会员
  goToExchange: function() {
    wx.showToast({
      title: '会员兑换功能即将上线',
      icon: 'none'
    });
  },

  // 隐蔽管理员入口：连续点击品牌标题5次激活
  onBrandTitleTap: function() {
    const count = this.data.adminTapCount + 1;
    if (this.data.adminTapTimer) clearTimeout(this.data.adminTapTimer);

    if (count >= 5) {
      this.setData({ adminTapCount: 0 });
      this.verifyAdminAccess();
    } else {
      const timer = setTimeout(() => {
        this.setData({ adminTapCount: 0 });
      }, 1500);
      this.setData({ adminTapCount: count, adminTapTimer: timer });
    }
  },

  verifyAdminAccess: async function() {
    if (!this.data.isLoggedIn) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '验证中...' });
    try {
      const res = await wx.cloud.callFunction({
        name: 'login',
        data: { action: 'checkAdmin' }
      });

      wx.hideLoading();
      if (res.result && res.result.success) {
        wx.setStorageSync('adminToken', res.result.adminToken);
        wx.setStorageSync('isAdmin', true);
        wx.setStorageSync('adminInfo', res.result.adminInfo);
        this.setData({ isAdmin: true });

        if (res.result.firstAdmin) {
          // 首次管理员设置
          wx.showModal({
            title: '🎉 已成为管理员',
            content: '你已被设置为系统首位管理员。\n\n后续可以在用户管理中通过 openid 添加其他管理员。',
            showCancel: false,
            confirmText: '进入后台',
            success: () => {
              wx.navigateTo({ url: '/pages/admin-home/admin-home' });
            }
          });
        } else {
          wx.showToast({ title: '已进入管理模式', icon: 'success' });
          setTimeout(() => {
            wx.navigateTo({ url: '/pages/admin-home/admin-home' });
          }, 800);
        }
      } else {
        wx.showToast({ title: '无管理员权限', icon: 'none' });
      }
    } catch (error) {
      wx.hideLoading();
      wx.showToast({ title: '验证失败', icon: 'none' });
    }
  },

  loadEntryStatus: async function() {
    try {
      var res = await wx.cloud.callFunction({ name: 'entryManager', data: { action: 'status' } });
      if (res.result && res.result.success && res.result.data) {
        this.setData({ entryStatus: res.result.data.status });
      }
    } catch (e) {}
  },

  goToEntryStatus: function() {
    if (this.data.entryStatus === 'approved') {
      wx.navigateTo({ url: '/pages/organizer-center/organizer-center' });
    } else {
      wx.navigateTo({ url: '/pages/entry-status/entry-status' });
    }
  },

  // 管理员后台（保留兼容）
  goToAdmin: function() {
    if (this.data.isAdmin) {
      wx.navigateTo({ url: '/pages/admin-home/admin-home' });
    } else {
      wx.navigateTo({ url: '/pages/admin-login/admin-login' });
    }
  },

  // 检查登录状态并跳转
  checkAndNavigate: async function(url, title) {
    if (!this.data.isLoggedIn) {
      // 使用auth模块的checkLogin函数
      const isLoggedIn = await auth.checkLogin();
      
      if (!isLoggedIn) {
        try {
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
          
          if (loginResult.success) {
            // 更新页面状态
            this.setData({
              userInfo: auth.getUserInfo(),
              isLoggedIn: true
            });
            
            // 登录成功后跳转到个人资料页面，让用户完善资料
            wx.redirectTo({
              url: '/pages/profile/profile'
            });
          }
        } catch (error) {
          console.error('登录过程中发生异常:', error);
          // 用户取消授权，返回友好提示
          if (error.errMsg && error.errMsg.includes('cancel')) {
            wx.showToast({
              title: '您取消了微信授权，无法完成账号绑定',
              icon: 'none',
              duration: 3000
            });
          } else {
            wx.showToast({
              title: '登录异常，请重试',
              icon: 'none',
              duration: 3000
            });
          }
        }
      } else {
        // 如果已经登录，直接跳转
        wx.navigateTo({ url: url });
      }
    } else {
      wx.navigateTo({ url: url });
    }
  },

  // 退出登录
  onLogout: function() {
    // 检查是否已登录
    if (!this.data.isLoggedIn) {
      // 如果未登录，提示用户先登录
      wx.showToast({
        title: '您尚未登录',
        icon: 'none'
      });
      return;
    }
    
    wx.showModal({
      title: '确认退出',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          try {
            // 调用auth模块的登出方法
            auth.logout();
            
            // 更新页面状态
            this.setData({
            userInfo: {},
            isLoggedIn: false,
            isAdmin: false,
            statistics: {
              registrations: 0,
              completedActivities: 0,
              favorites: 0
            }
          });
            
            // 显示退出成功提示
            wx.showToast({
              title: '已退出登录',
              icon: 'success'
            });
            
            console.log('用户已退出登录');
          } catch (error) {
            console.error('退出登录失败:', error);
            wx.showToast({
              title: '退出失败，请重试',
              icon: 'none'
            });
          }
        }
      }
    });
  },

  // 头像加载失败处理
  onAvatarError: function() {
    console.log('用户头像加载失败，尝试重新获取用户信息更新头像');
    const userInfo = this.data.userInfo;
    
    if (userInfo) {
      try {
        // 尝试重新调用登录流程，获取最新的用户信息和头像URL
        wx.getUserProfile({
          desc: '更新头像',
          success: async (res) => {
            console.log('重新获取到用户信息:', res.userInfo);
            
            // 调用wx.login获取新的code
            const loginRes = await wx.login();
            
            // 调用auth.login更新用户信息
            const loginResult = await auth.login({
              showLoading: false,
              forceLogin: false,
              code: loginRes.code,
              userInfo: res.userInfo
            });
            
            if (loginResult.success) {
              // 登录成功，更新页面用户信息
              this.setData({
                userInfo: loginResult.userInfo
              });
              console.log('头像已更新成功');
            } else {
              // 登录失败，使用默认头像
              this.setData({
                'userInfo.avatarUrl': ''
              });
              auth.saveUserInfo({
                ...userInfo,
                avatarUrl: ''
              });
              console.log('更新头像失败，使用默认头像');
            }
          },
          fail: (error) => {
            console.error('获取用户信息失败:', error);
            // 失败时使用默认头像
            this.setData({
              'userInfo.avatarUrl': ''
            });
            auth.saveUserInfo({
              ...userInfo,
              avatarUrl: ''
            });
          }
        });
      } catch (error) {
        console.error('更新头像过程中发生错误:', error);
        // 出错时使用默认头像
        this.setData({
          'userInfo.avatarUrl': ''
        });
        auth.saveUserInfo({
          ...userInfo,
          avatarUrl: ''
        });
      }
    }
  }
});