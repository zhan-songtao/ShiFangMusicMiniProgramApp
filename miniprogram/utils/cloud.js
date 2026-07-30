// utils/cloud.js

/**
 * 调用云函数
 * @param {string} name 云函数名称
 * @param {object} data 云函数参数
 * @returns {Promise} 云函数调用结果
 */
const callFunction = async (name, data = {}) => {
  try {
    const result = await wx.cloud.callFunction({
      name,
      data
    });
    return result.result;
  } catch (error) {
    console.error(`云函数 ${name} 调用失败:`, error);
    throw error;
  }
};

/**
 * 活动管理相关云函数调用
 */
const activityService = {
  /**
   * 创建活动
   * @param {object} activityData 活动数据
   * @returns {Promise} 创建结果
   */
  create: (activityData) => callFunction('activityManager', {
    action: 'create',
    data: activityData
  }),

  /**
   * 获取活动列表
   * @param {object} params 查询参数
   * @returns {Promise} 活动列表
   */
  list: (params = {}) => callFunction('activityManager', {
    action: 'list',
    data: params
  }),

  /**
   * 获取活动详情
   * @param {string} activityId 活动ID
   * @returns {Promise} 活动详情
   */
  detail: (activityId) => callFunction('activityManager', {
    action: 'detail',
    data: { id: activityId }
  }),

  /**
   * 更新活动
   * @param {object} updateData 更新数据
   * @returns {Promise} 更新结果
   */
  update: (updateData) => callFunction('activityManager', {
    action: 'update',
    data: updateData
  }),

  /**
   * 删除活动
   * @param {string} activityId 活动ID
   * @returns {Promise} 删除结果
   */
  delete: (activityId) => callFunction('activityManager', {
    action: 'delete',
    data: { id: activityId }
  })
};

/**
 * 报名管理相关云函数调用
 */
const registrationService = {
  /**
   * 创建报名记录
   * @param {object} registrationData 报名数据
   * @returns {Promise} 报名结果
   */
  create: (registrationData) => callFunction('registrationManager', {
    action: 'create',
    data: registrationData
  }),

  /**
   * 获取用户的报名历史
   * @param {object} params 查询参数
   * @returns {Promise} 报名历史列表
   */
  userList: (params = {}) => callFunction('registrationManager', {
    action: 'userList',
    data: params
  }),

  /**
   * 获取活动的报名用户列表
   * @param {object} params 查询参数
   * @returns {Promise} 报名用户列表
   */
  activityList: (params) => callFunction('registrationManager', {
    action: 'activityList',
    data: params
  }),

  /**
   * 更新报名记录
   * @param {object} updateData 更新数据
   * @returns {Promise} 更新结果
   */
  update: (updateData) => callFunction('registrationManager', {
    action: 'update',
    data: updateData
  }),

  /**
   * 取消报名
   * @param {string} registrationId 报名记录ID
   * @returns {Promise} 取消结果
   */
  cancel: (registrationId) => callFunction('registrationManager', {
    action: 'cancel',
    data: { 
      id: registrationId.toString() // 确保id是字符串类型
    }
  }),

  /**
   * 检查用户是否已经报名活动
   * @param {string} activityId 活动ID
   * @returns {Promise} 检查结果
   */
  check: (activityId) => callFunction('registrationManager', {
    action: 'check',
    data: { activityId }
  }),
  
  /**
   * 获取用户的报名记录列表
   * @param {object} params 查询参数
   * @returns {Promise} 报名记录列表
   */
  getUserRegistrations: (params = {}) => callFunction('registrationManager', {
    action: 'getUserRegistrations',
    data: params
  }),
  
  /**
   * 取消报名
   * @param {string} registrationId 报名记录ID
   * @returns {Promise} 取消结果
   */
  cancelRegistration: (registrationId) => callFunction('registrationManager', {
    action: 'cancelRegistration',
    data: { registrationId }
  })
};

const messageService = {
  list: (params) => callFunction('messageManager', { action: 'list', data: params }),
  detail: (id) => callFunction('messageManager', { action: 'detail', data: { id } }),
  markRead: (id) => callFunction('messageManager', { action: 'markRead', data: { id } }),
  send: (data) => callFunction('messageManager', { action: 'send', data })
};

const orderService = {
  create: (data) => callFunction('orderManager', { action: 'create', data }),
  list: (params) => callFunction('orderManager', { action: 'list', data: params }),
  detail: (id) => callFunction('orderManager', { action: 'detail', data: { id } }),
  cancel: (id) => callFunction('orderManager', { action: 'cancel', data: { id } })
};

module.exports = {
  callFunction,
  activityService,
  registrationService,
  messageService,
  orderService
};