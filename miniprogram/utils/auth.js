// utils/auth.js
import { callFunction } from './cloud';

/**
 * 统一的错误处理函数
 * @param {Error|string} error 错误对象或错误信息
 * @param {string} defaultMessage 默认错误信息
 * @returns {Object} 格式化的错误对象
 */
const handleError = (error, defaultMessage = '操作失败，请重试') => {
  let message = defaultMessage;
  
  if (typeof error === 'string') {
    message = error;
  } else if (error && error.message) {
    message = error.message;
  }
  
  console.error(message, error);
  
  return {
    success: false,
    message: message,
    error: error
  };
};

// 存储键名常量
const KEYS = {
  USER_INFO: 'user_info',
  LOGIN_TOKEN: 'login_token',
  OPENID: 'openid',
  IS_LOGGED_IN: 'is_logged_in', // 统一键名，与代码中使用保持一致
  LOGIN_TIME: 'login_time', // 登录时间
  EXPIRE_TIME: 'expire_time' // 过期时间
};

// 登录状态过期时间（毫秒），默认7天
const LOGIN_EXPIRE_TIME = 7 * 24 * 60 * 60 * 1000;

/**
 * 保存用户信息到本地存储
 * @param {Object} userInfo 用户信息
 */
const saveUserInfo = (userInfo) => {
  try {
    // 处理嵌套的userInfo结构，将其扁平化
    if (userInfo && userInfo.userInfo) {
      // 将嵌套的userInfo结构扁平化
      const flattenedUserInfo = {
        ...userInfo,
        ...userInfo.userInfo
      };
      wx.setStorageSync(KEYS.USER_INFO, flattenedUserInfo);
      console.log('保存扁平化后的用户信息:', flattenedUserInfo);
    } else {
      wx.setStorageSync(KEYS.USER_INFO, userInfo);
      console.log('保存用户信息:', userInfo);
    }
  } catch (error) {
    console.error('保存用户信息失败:', error);
  }
};

/**
 * 从本地存储获取用户信息
 * @returns {Object|null} 用户信息或null
 */
const getUserInfo = () => {
  try {
    return wx.getStorageSync(KEYS.USER_INFO) || null;
  } catch (error) {
    console.error('获取用户信息失败:', error);
    return null;
  }
};

/**
 * 保存openid到本地存储
 * @param {string} openid 用户openid
 */
const saveOpenid = (openid) => {
  try {
    wx.setStorageSync(KEYS.OPENID, openid);
  } catch (error) {
    console.error('保存openid失败:', error);
  }
};

/**
 * 从本地存储获取openid
 * @returns {string|null} openid或null
 */
const getOpenid = () => {
  try {
    // 从本地存储获取openid
    let openid = wx.getStorageSync(KEYS.OPENID);
    
    // 如果没有获取到openid，尝试从用户信息中获取
    if (!openid) {
      const userInfo = getUserInfo();
      if (userInfo) {
        openid = userInfo.openid || userInfo.openId;
        console.log('从用户信息中获取到openid:', openid);
      }
    }
    
    return openid || null;
  } catch (error) {
    console.error('获取openid失败:', error);
    return null;
  }
};

/**
 * 清除本地存储的用户信息
 */
const clearUserInfo = () => {
  try {
    wx.removeStorageSync(KEYS.USER_INFO);
    wx.removeStorageSync(KEYS.OPENID);
    wx.removeStorageSync(KEYS.LOGIN_TOKEN);
  } catch (error) {
    console.error('清除用户信息失败:', error);
  }
};

/**
 * 检查用户是否已登录 - 基于微信账号绑定
 * @returns {boolean} 是否已登录
 */
const isLoggedIn = () => {
  try {
    console.log('\n=========== 开始微信登录状态检查 ===========');
    
    // 检查管理员登录状态
    const isAdmin = wx.getStorageSync('isAdmin');
    if (isAdmin) {
      console.log('管理员已登录，直接返回登录状态为true');
      return true;
    }
    
    // 检查登录时间是否过期
    const loginTime = wx.getStorageSync(KEYS.LOGIN_TIME);
    const now = Date.now();
    if (loginTime && now - loginTime > LOGIN_EXPIRE_TIME) {
      console.log('登录已过期，清除登录状态');
      // 登录过期，清除登录状态
      logout();
      return false;
    }
    
    // 直接检查本地存储中是否有用户信息
    const userInfo = wx.getStorageSync(KEYS.USER_INFO);
    console.log('直接从本地存储获取的用户信息:', userInfo);
    
    // 检查是否有用户信息，只要有_id就认为已登录
    const hasUserInfo = !!userInfo && !!userInfo._id;
    console.log('是否有用户信息:', hasUserInfo);
    
    // 直接返回是否有用户信息
    console.log('最终微信登录状态:', hasUserInfo);
    console.log('=========== 微信登录状态检查结束 ===========\n');
    
    return hasUserInfo;
  } catch (error) {
    console.error('检查微信登录状态失败:', error);
    // 出错时返回false
    return false;
  }
};

/**
 * 登录函数 - 实现与微信号直接绑定
 * @param {Object} options 登录选项
 * @param {boolean} options.showLoading 是否显示加载提示
 * @param {boolean} options.forceLogin 是否强制登录（无视已有登录状态）
 * @param {string} options.code 微信登录code（如果已经获取）
 * @param {Object} options.userInfo 用户微信信息（如果已经获取）
 * @returns {Promise<Object>} 登录结果
 */
const login = async ({ showLoading = true, forceLogin = false, code = null, userInfo = null } = {}) => {
  // 如果已经登录且不强制登录，则直接返回用户信息
  if (isLoggedIn() && !forceLogin) {
    console.log('用户已登录，直接返回登录信息');
    return {
      success: true,
      userInfo: getUserInfo(),
      openid: getOpenid()
    };
  }

  if (showLoading) {
    wx.showLoading({ title: '正在绑定微信账号...' });
  }

  try {
    // 第一步：如果没有提供code，调用微信登录API获取登录凭证code
    let loginCode = code;
    if (!loginCode) {
      console.log('调用微信登录API获取code...');
      const { code: wxCode } = await wx.login();
      loginCode = wxCode;
      console.log('获取到微信登录code');
    }

    // 第二步：将code和userInfo发送到云函数进行登录验证
    console.log('将登录凭证和用户信息发送到云函数...');
    const result = await callFunction('login', { 
      code: loginCode,
      userInfo: userInfo 
    });
    console.log('云函数登录结果:', result);

    if (result.success) {
      // 保存用户信息和openid
      // 处理云函数返回的openid，兼容openid和openId两种字段名
      const openid = result.openid || result.openId;
      saveOpenid(openid);
      
      // 确保userInfo存在且有nickName
      const userInfoToSave = result.userInfo || {};
      // 如果云函数返回了完整的用户信息，直接使用，不需要重新获取
      if (userInfoToSave.nickName) {
        console.log('使用云函数返回的用户信息');
      } else if (userInfo && userInfo.nickName) {
        // 否则使用传入的用户信息
        console.log('使用传入的用户信息');
        userInfoToSave.nickName = userInfo.nickName;
        userInfoToSave.avatarUrl = userInfo.avatarUrl || userInfoToSave.avatarUrl;
      }
      
      // 保存用户信息
      saveUserInfo(userInfoToSave);
      
      // 直接设置登录状态标志为true
      wx.setStorageSync(KEYS.IS_LOGGED_IN, true);
      // 记录登录时间
      wx.setStorageSync(KEYS.LOGIN_TIME, Date.now());
      console.log('微信账号绑定成功，设置登录状态为true，登录时间:', new Date(Date.now()).toISOString());
      console.log('保存的用户信息:', userInfoToSave);

      return {
        success: true,
        userInfo: userInfoToSave,
        openid: openid,
        message: '微信账号绑定成功'
      };
    } else {
      throw new Error(result.message || '微信账号绑定失败');
    }
  } catch (error) {
    return handleError(error, '微信账号绑定失败');
  } finally {
    if (showLoading) {
      wx.hideLoading();
    }
  }
};

/**
 * 获取用户信息（包含昵称、头像等）- 适配微信绑定登录逻辑
 * @param {boolean} fromUserTap - 是否来自用户点击事件（微信要求getUserProfile必须由用户点击触发）
 * @returns {Promise<Object>} 用户信息
 */
const getUserProfile = async (fromUserTap = false) => {
  try {
    // 检查是否来自用户点击事件
    if (!fromUserTap) {
      return handleError('getUserProfile必须由用户点击事件触发', '请点击按钮获取用户信息');
    }

    // 调用微信获取用户信息API
    const { userInfo } = await wx.getUserProfile({
      desc: '登录'
    });

    return {
      success: true,
      userInfo: userInfo,
      message: '获取用户信息成功'
    };
  } catch (error) {
    return handleError(error, '获取用户信息失败');
  }
};

/**
 * 退出登录 - 清除微信账号绑定状态
 */
const logout = () => {
  console.log('执行微信账号解绑/退出登录操作...');
  try {
    // 清除用户信息、openid和token
    clearUserInfo();
    
    // 清除微信登录状态标志和登录时间
    wx.removeStorageSync(KEYS.IS_LOGGED_IN);
    wx.removeStorageSync(KEYS.LOGIN_TIME);
    
    // 清除管理员登录状态标志
    wx.removeStorageSync('isAdmin');
    console.log('微信登录状态标志、登录时间和管理员标志已清除');
    
    // 记录登出成功日志
    console.log('微信账号解绑/退出登录操作完成');
  } catch (error) {
    console.error('清除微信登录状态失败:', error);
    // 即使出错也尝试继续清理
    try {
      // 再次尝试清理每个存储项
      wx.removeStorageSync(KEYS.USER_INFO);
      wx.removeStorageSync(KEYS.OPENID);
      wx.removeStorageSync(KEYS.LOGIN_TOKEN);
      wx.removeStorageSync(KEYS.IS_LOGGED_IN);
      wx.removeStorageSync(KEYS.LOGIN_TIME);
      wx.removeStorageSync('isAdmin');
      console.log('已尝试单独清理各个存储项');
    } catch (innerError) {
      console.error('单独清理存储项也失败:', innerError);
    }
  }
};

/**
 * 用户注册
 * @param {Object} userInfo 用户注册信息
 * @returns {Promise<Object>} 注册结果
 */
const register = async (userInfo) => {
  try {
    // 调用云函数进行注册
    const result = await callFunction('login', {
      action: 'register',
      userInfo: userInfo
    });

    if (result.success) {
      // 注册成功，保存用户信息
      saveUserInfo(result.userInfo);
      saveOpenid(result.openid);
      // 设置登录状态标志，确保注册后自动登录
      wx.setStorageSync(KEYS.IS_LOGGED_IN, true);
      
      return {
        success: true,
        userInfo: result.userInfo,
        openid: result.openid
      };
    } else {
      throw new Error(result.message || '注册失败');
    }
  } catch (error) {
    return handleError(error, '注册失败');
  }
};

/**
 * 检查登录状态，如果未登录则返回false - 适配微信绑定登录逻辑
 * @param {Object} options 选项
 * @param {boolean} options.redirect 是否跳转（保留参数兼容）
 * @returns {Promise<boolean>} 是否已登录
 */
const checkLogin = async ({ redirect = true } = {}) => {
  console.log('执行微信登录状态检查...');
  
  // 使用新的isLoggedIn函数进行检查
  const loggedIn = isLoggedIn();
  console.log('微信登录状态检查结果:', loggedIn);
  
  if (!loggedIn) {
    console.log('用户未绑定微信账号');
    // 不再直接调用login函数，而是返回false，让调用者决定如何处理
    // 这样可以确保wx.getUserProfile只在用户点击手势的上下文中被调用
    return false;
  }
  
  console.log('用户已绑定微信账号');
  return true;
};

const isVerified = () => {
  const userInfo = getUserInfo();
  return !!(userInfo && userInfo.isVerified);
};

module.exports = {
  login,
  logout,
  register,
  isLoggedIn,
  getUserInfo,
  getUserProfile,
  getOpenid,
  checkLogin,
  clearUserInfo,
  handleError,
  saveUserInfo,
  isVerified
};