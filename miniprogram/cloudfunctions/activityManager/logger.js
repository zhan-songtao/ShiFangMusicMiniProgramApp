// 错误日志工具 - 可用于所有云函数
// 使用方法: const { logError } = require('./logger.js');

/**
 * 记录错误到 error_logs 集合
 * @param {string} source 错误来源（云函数名）
 * @param {Error|string} error 错误信息
 * @param {object} context 额外上下文
 */
async function logError(source, error, context = {}) {
  try {
    const cloud = require('wx-server-sdk');
    cloud.init();
    const db = cloud.database();
    await db.collection('error_logs').add({
      data: {
        source,
        message: error.message || String(error),
        stack: error.stack || '',
        context,
        createTime: new Date()
      }
    });
  } catch (e) {
    // 日志记录本身失败时静默处理，避免影响主流程
    console.error('记录错误日志失败:', e);
  }
}

module.exports = { logError };
