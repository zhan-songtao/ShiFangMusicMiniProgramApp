// register.js
const app = getApp();
const cloud = wx.cloud;
const auth = require('../../utils/auth');
function uploadImage(filePath, folder) {
  return wx.cloud.uploadFile({ cloudPath: folder + '/' + Date.now() + '.png', filePath: filePath });
}

Page({
  data: {
    userInfo: {
      avatarUrl: '',
      nickName: '',
      gender: -1, // -1: 未选择, 1: 男, 0: 女
      phoneNumber: '',
      email: ''
    },
    invitationCode: '',
    showGender: false,
    genderIndex: 0,
    isLoading: false
  },

  onLoad: function(options) {
    // 可以从选项中获取邀请码等参数
    if (options.invitationCode) {
      this.setData({
        invitationCode: options.invitationCode
      });
    }
    
    // 尝试获取微信用户信息作为默认值
    this.getUserProfile();
  },

  // 处理昵称输入
  onNickNameInput: function(e) {
    const nickName = e.detail.value;
    console.log('昵称输入:', nickName);
    this.setData({
      'userInfo.nickName': nickName
    });
  },

  // 获取微信用户信息
  getUserProfile: async function() {
    try {
      const res = await wx.getUserProfile({
        desc: '用于完善用户资料'
      });
      if (res.userInfo) {
        this.setData({
          'userInfo.avatarUrl': res.userInfo.avatarUrl,
          'userInfo.nickName': res.userInfo.nickName,
          'userInfo.gender': res.userInfo.gender
        });
      }
    } catch (error) {
      console.log('用户取消授权获取信息');
    }
  },

  // 显示性别选择器
  showGenderPicker: function() {
    const that = this;
    wx.showActionSheet({
      itemList: ['男', '女'],
      success: function(res) {
        if (!res.cancel) {
          const genderIndex = res.tapIndex;
          const gender = genderIndex == 0 ? 1 : 0; // 0: 男, 1: 女 -> 映射为 1: 男, 0: 女
          
          that.setData({
            genderIndex: genderIndex,
            'userInfo.gender': gender
          });
        }
      }
    });
  },

  // 上传头像
  uploadAvatar: function() {
    const that = this;
    
    wx.showActionSheet({
      itemList: ['用微信头像', '从相册选择', '拍照'],
      success: async function(res) {
        try {
          // 用微信头像
          if (res.tapIndex === 0) {
            wx.showLoading({
              title: '获取中...'
            });
            
            // 获取用户信息
            const userProfileRes = await wx.getUserProfile({
              desc: '用于完善用户资料'
            });
            
            const userInfo = userProfileRes.userInfo;
            if (userInfo && userInfo.avatarUrl) {
              // 先下载微信头像到本地
              const downloadRes = await wx.downloadFile({
                url: userInfo.avatarUrl
              });
              
              if (downloadRes.statusCode === 200) {
                const tempFilePath = downloadRes.tempFilePath;
                
                wx.showLoading({
                  title: '上传中...'
                });
                
                // 上传微信头像到服务器
                const uploadResult = await uploadImage(tempFilePath, 'avatars');
                
                if (uploadResult.success) {
                  that.setData({
                    'userInfo.avatarUrl': uploadResult.fileID
                  });
                  wx.showToast({
                    title: '上传成功'
                  });
                } else {
                  wx.showToast({
                    title: '上传失败',
                    icon: 'none'
                  });
                }
              } else {
                wx.showToast({
                  title: '下载头像失败',
                  icon: 'none'
                });
              }
            }
          }
          // 从相册选择
          else if (res.tapIndex === 1) {
            await that.handleImageSelection('album');
          }
          // 拍照
          else if (res.tapIndex === 2) {
            await that.handleImageSelection('camera');
          }
        } catch (error) {
          console.error('处理头像失败:', error);
          wx.showToast({
            title: '操作失败',
            icon: 'none'
          });
        } finally {
          wx.hideLoading();
        }
      }
    });
  },
  
  // 处理图片选择
  handleImageSelection: async function(sourceType) {
    const that = this;
    
    const res = await wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: [sourceType]
    });
    
    const tempFilePath = res.tempFilePaths[0];
    
    wx.showLoading({
      title: '上传中...'
    });
    
    // 使用上传工具上传头像
    const uploadResult = await uploadImage(tempFilePath, 'avatars');
    
    if (uploadResult.success) {
      that.setData({
        'userInfo.avatarUrl': uploadResult.fileID
      });
      wx.showToast({
        title: '上传成功'
      });
    } else {
      wx.showToast({
        title: '上传失败',
        icon: 'none'
      });
    }
  },

  // 获取手机号
  getPhoneNumber: function(e) {
    if (e.detail.errMsg === 'getPhoneNumber:ok') {
      // 这里需要调用云函数来解密手机号
      this.decryptPhoneNumber(e.detail.cloudID);
    }
  },

  // 解密手机号
  decryptPhoneNumber: async function(cloudID) {
    try {
      wx.showLoading({
        title: '获取中...'
      });
      
      const result = await wx.cloud.callFunction({
        name: 'login',
        data: {
          action: 'decryptPhone',
          cloudID: cloudID
        }
      });
      
      if (result.result && result.result.phoneNumber) {
        this.setData({
          'userInfo.phoneNumber': result.result.phoneNumber
        });
        wx.showToast({
          title: '获取成功'
        });
      } else {
        wx.showToast({
          title: '获取失败',
          icon: 'none'
        });
      }
    } catch (error) {
      console.error('解密手机号失败:', error);
      wx.showToast({
        title: '获取失败',
        icon: 'none'
      });
    } finally {
      wx.hideLoading();
    }
  },

  // 表单验证
  validateForm: function() {
    const userInfo = this.data.userInfo;
    const nickName = userInfo.nickName;
    const gender = userInfo.gender;
    
    // 添加调试日志
    console.log('表单验证数据:', { nickName, gender });
    
    if (!nickName || nickName.trim() === '') {
      wx.showToast({
        title: '请输入昵称',
        icon: 'none'
      });
      return false;
    }
    
    if (gender === -1) {
      wx.showToast({
        title: '请选择性别',
        icon: 'none'
      });
      return false;
    }
    
    return true;
  },

  // 处理注册
  handleRegister: async function() {
    if (!this.validateForm()) {
      return;
    }
    
    this.setData({
      isLoading: true
    });
    
    try {
      // 调用auth模块的注册功能
      const userInfo = {
        ...this.data.userInfo,
        invitationCode: this.data.invitationCode
      };
      
      const result = await auth.register(userInfo);
      
      if (result.success) {
        // 注册成功，进行登录
        await auth.login();
        
        wx.showToast({
          title: '注册成功',
          icon: 'success'
        });
        
        // 延迟返回上一页
        setTimeout(() => {
          wx.navigateBack();
        }, 1500);
      } else {
        wx.showToast({
          title: result.message || '注册失败',
          icon: 'none'
        });
      }
    } catch (error) {
      console.error('注册失败:', error);
      wx.showToast({
        title: '注册失败，请重试',
        icon: 'none'
      });
    } finally {
      this.setData({
        isLoading: false
      });
    }
  }
});