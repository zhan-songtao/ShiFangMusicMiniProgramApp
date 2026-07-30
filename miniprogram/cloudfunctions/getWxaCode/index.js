// getWxaCode/index.js
// 云函数：获取小程序码

const cloud = require('wx-server-sdk');

// 初始化云开发环境
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

exports.main = async (event, context) => {
  try {
    const { scene, page = 'pages/activity-detail/activity-detail' } = event;
    
    console.log('云函数接收到的参数:', { scene, page });
    
    if (!scene) {
      console.error('缺少scene参数');
      return {
        success: false,
        message: '缺少scene参数'
      };
    }
    
    // 确保scene参数是字符串且长度不超过32个字符
    let sceneStr = String(scene);
    if (sceneStr.length > 32) {
      sceneStr = sceneStr.substring(0, 32);
      console.log('scene参数过长，已截断:', sceneStr);
    }
    
    console.log('处理后的scene参数:', sceneStr);
    console.log('page参数:', page);
    
    // 调用微信开放接口获取小程序码
    console.log('开始调用wxacode.getUnlimited接口');
    // 移除page参数，让微信使用默认页面
    const result = await cloud.openapi.wxacode.getUnlimited({
      scene: sceneStr,
      width: 280,
      autoColor: false,
      lineColor: {
        r: 0,
        g: 0,
        b: 0
      },
      isHyaline: false
    });
    
    console.log('wxacode.getUnlimited接口调用成功，返回结果长度:', result.buffer.length);
    
    // 将小程序码保存到云存储
    console.log('开始上传小程序码到云存储');
    const uploadResult = await cloud.uploadFile({
      cloudPath: `wxa-code/${Date.now()}.png`,
      fileContent: result.buffer
    });
    
    console.log('云存储上传成功，fileID:', uploadResult.fileID);
    
    return {
      success: true,
      fileID: uploadResult.fileID
    };
  } catch (error) {
    console.error('获取小程序码失败:', error);
    return {
      success: false,
      message: '获取小程序码失败',
      error: error.message
    };
  }
};