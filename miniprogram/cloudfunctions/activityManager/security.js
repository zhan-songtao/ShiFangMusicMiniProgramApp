// 内容安全检查工具
const cloud = require('wx-server-sdk');
cloud.init();

/**
 * 检查文本内容是否安全
 * @param {string} text 待检查文本
 * @returns {boolean} 是否通过安全检查
 */
async function checkTextSecurity(text) {
  if (!text || text.length === 0) return true;
  try {
    const result = await cloud.openapi.security.msgSecCheck({
      content: text.substring(0, 5000) // 限制长度
    });
    return result.errCode === 0;
  } catch (error) {
    console.error('文本安全检查失败:', error);
    // 安全检查失败时，保守处理：允许通过但记录日志
    // 生产环境建议改为 return false 阻止发布
    return true;
  }
}

/**
 * 检查图片内容是否安全
 * @param {string} mediaUrl 图片临时URL
 * @returns {boolean} 是否通过安全检查
 */
async function checkImageSecurity(mediaUrl) {
  if (!mediaUrl) return true;
  try {
    const result = await cloud.openapi.security.imgSecCheck({
      media: { url: mediaUrl, contentType: 'image/png' }
    });
    return result.errCode === 0;
  } catch (error) {
    console.error('图片安全检查失败:', error);
    return true; // 同上
  }
}

module.exports = { checkTextSecurity, checkImageSecurity };
