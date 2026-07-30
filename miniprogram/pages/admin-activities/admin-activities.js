Page({
  data: {
    activities: [],
    showModal: false,
    showRegistrationsModal: false,
    isEdit: false,
    formData: {
      id: '',
      title: '',
      date: '',
      startTime: '',
      endTime: '',
      location: '',
      latitude: '',
      longitude: '',
      description: '',
      status: 'active',
      maxParticipants: '',
      image: '',
      enrolledCount: 0,
      contentImages: [],
      type: 'special-concert',
      organizer: '',
      contact: '',
      phone: ''
    },
    totalEnrolled: 0,
    isLoading: false,
    statusOptions: ['报名中', '进行中', '已结束'],
    statusValues: ['active', 'ongoing', 'closed'],
    statusIndex: 0,
    statusText: '报名中',
    typeOptions: ['专题歌会', '街头BUSKING', 'MINIPARTY', '节日特别篇'],
    typeValues: ['special-concert', 'street-busking', 'mini-party', 'holiday-special'],
    typeIndex: 0,
    typeText: '专题歌会',
    startDate: '',
    endDate: '',
    // 报名人员相关
    currentActivityId: '',
    currentActivityTitle: '',
    registrations: []
  },

  onLoad() {
    var adminToken = wx.getStorageSync('adminToken');
    if (!adminToken) {
      wx.showToast({ title: '请先通过管理验证', icon: 'none' });
      setTimeout(function() { wx.navigateBack(); }, 1500);
      return;
    }
    
    // 设置日期选择器的起止日期
    const now = new Date()
    const startDate = now.toISOString().split('T')[0]
    const endDate = new Date(now.getFullYear() + 1, now.getMonth(), now.getDate()).toISOString().split('T')[0]
    
    this.setData({
      startDate: startDate,
      endDate: endDate
    })
    
    // 加载活动列表
    this.loadActivities()
  },
  
  // 加载活动列表
  loadActivities() {
    this.setData({ isLoading: true })
    
    wx.cloud.callFunction({
      name: 'activityManager',
      data: {
        action: 'list',
        params: {
          page: 1,
          pageSize: 100 // 一次性加载所有活动
        }
      },
      success: (res) => {
        if (res.result.success) {
          // 将数据库返回的_id转换为id，保持与前端代码兼容
          const activities = res.result.data.list.map(item => ({
            ...item,
            id: item._id
          }));
          var totalEnrolled = activities.reduce(function(s, a) { return s + (a.enrolledCount || 0); }, 0);
          this.setData({ activities: activities, totalEnrolled: totalEnrolled })
        } else {
          wx.showToast({
            title: '加载活动失败',
            icon: 'none'
          })
        }
      },
      fail: (err) => {
        console.error('调用云函数失败:', err)
        wx.showToast({
          title: '服务器错误',
          icon: 'none'
        })
      },
      complete: () => {
        this.setData({ isLoading: false })
      }
    })
  },

  onAddActivity() {
    this.setData({
      showModal: true,
      isEdit: false,
      formData: {
        id: '',
        title: '',
        date: '',
        startTime: '',
        endTime: '',
        location: '',
        latitude: '',
        longitude: '',
        description: '',
        status: 'active',
        maxParticipants: '',
        image: '',
        enrolledCount: 0,
        contentImages: [],
        type: 'special-concert',
        organizer: '',
        contact: '',
        phone: ''
      },
      statusIndex: 0,
      statusText: '报名中',
      typeIndex: 0,
      typeText: '专题歌会'
    })
  },

  onEditActivity(e) {
    const id = e.currentTarget.dataset.id
    const activity = this.data.activities.find(item => item.id === id)
    if (activity) {
      const status = activity.status || 'active'
      const statusIndex = this.getStatusIndex(status)
      const statusText = this.getStatusText(status)
      
      // 将原来的time字段拆分为startTime和endTime
      let startTime = ''
      let endTime = ''
      if (activity.time) {
        const timeParts = activity.time.split('-')
        if (timeParts.length === 2) {
          startTime = timeParts[0]
          endTime = timeParts[1]
        }
      }
      
      // 获取活动类型索引和文本
      const type = activity.type || 'special-concert'
      const typeIndex = this.getTypeIndex(type)
      const typeText = this.getTypeText(type)
      
      this.setData({
        showModal: true,
        isEdit: true,
        formData: {
          ...activity,
          startTime: startTime,
          endTime: endTime,
          status: status,
          maxParticipants: activity.maxParticipants || '',
          image: activity.image || '',
          type: type,
          organizer: activity.organizer || '',
          contact: activity.contact || '',
          phone: activity.phone || ''
        },
        statusIndex: statusIndex,
        statusText: statusText,
        typeIndex: typeIndex,
        typeText: typeText
      })
    }
  },

  onDeleteActivity(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '删除活动',
      content: '确定要删除这个活动吗？',
      success: (res) => {
        if (res.confirm) {
          wx.cloud.callFunction({
            name: 'activityManager',
            data: {
              action: 'delete',
              data: {
                id: id
              }
            },
            success: (res) => {
              if (res.result.success) {
                // 从本地数据中移除
                const activities = this.data.activities.filter(item => item.id !== id)
                this.setData({ activities })
                wx.showToast({
                  title: '删除成功',
                  icon: 'success'
                })
              } else {
                wx.showToast({
                  title: '删除失败',
                  icon: 'none'
                })
              }
            },
            fail: (err) => {
              console.error('调用云函数失败:', err)
              wx.showToast({
                title: '服务器错误',
                icon: 'none'
              })
            }
          })
        }
      }
    })
  },

  onInputChange(e) {
    const field = e.currentTarget.dataset.field
    const value = e.detail.value
    this.setData({
      [`formData.${field}`]: value
    })
  },
  
  // 获取状态索引
  getStatusIndex(status) {
    const statusMap = {
      'active': 0,
      'ongoing': 1,
      'closed': 2
    }
    return statusMap[status] || 0
  },
  
  // 获取状态文本
  getStatusText(status) {
    const statusMap = {
      'active': '报名中',
      'ongoing': '进行中',
      'closed': '已结束'
    }
    return statusMap[status] || '报名中'
  },
  
  // 获取活动类型索引
  getTypeIndex(type) {
    const typeMap = {
      'special-concert': 0,
      'street-busking': 1,
      'mini-party': 2,
      'holiday-special': 3
    }
    return typeMap[type] || 0
  },
  
  // 获取活动类型文本
  getTypeText(type) {
    const typeMap = {
      'special-concert': '专题歌会',
      'street-busking': '街头BUSKING',
      'mini-party': 'MINIPARTY',
      'holiday-special': '节日特别篇'
    }
    return typeMap[type] || '专题歌会'
  },
  
  // 处理活动日期选择
  onDateChange(e) {
    this.setData({
      'formData.date': e.detail.value
    })
  },
  
  // 处理活动开始时间选择
  onStartTimeChange(e) {
    this.setData({
      'formData.startTime': e.detail.value
    })
  },
  
  // 处理活动结束时间选择
  onEndTimeChange(e) {
    this.setData({
      'formData.endTime': e.detail.value
    })
  },
  
  // 处理活动状态选择
  onStatusChange(e) {
    const statusIndex = e.detail.value;
    const status = this.data.statusValues[statusIndex];
    const statusText = this.data.statusOptions[statusIndex];
    
    this.setData({
      'formData.status': status,
      statusIndex: statusIndex,
      statusText: statusText
    })
  },
  
  // 处理活动类型选择
  onTypeChange(e) {
    const typeIndex = e.detail.value;
    const type = this.data.typeValues[typeIndex];
    const typeText = this.data.typeOptions[typeIndex];
    
    this.setData({
      'formData.type': type,
      typeIndex: typeIndex,
      typeText: typeText
    })
  },

  onChooseLocation() {
    var self = this;
    wx.chooseLocation({
      success: function(res) {
        if (res.name) {
          self.setData({
            'formData.location': res.name,
            'formData.latitude': res.latitude,
            'formData.longitude': res.longitude
          });
        }
      },
      fail: function(err) {
        if (!err.errMsg.includes('cancel')) {
          wx.showToast({ title: '定位失败', icon: 'none' });
        }
      }
    });
  },

  clearLocation() {
    this.setData({
      'formData.latitude': '',
      'formData.longitude': ''
    });
  },

  onAddContentImage: function() {
    var self = this;
    wx.chooseImage({
      count: 1, sizeType: ['compressed'],
      success: function(res) {
        wx.showLoading({ title: '上传中...' });
        var filePath = res.tempFilePaths[0];
        var cloudPath = 'activity_content/' + Date.now() + '.png';
        wx.cloud.uploadFile({ cloudPath: cloudPath, filePath: filePath }).then(function(upload) {
          var imgs = self.data.formData.contentImages || [];
          imgs.push(upload.fileID);
          self.setData({ 'formData.contentImages': imgs });
          wx.hideLoading();
          wx.showToast({ title: '已上传', icon: 'success' });
        }).catch(function() {
          wx.hideLoading();
          wx.showToast({ title: '上传失败', icon: 'none' });
        });
      }
    });
  },

  onDeleteContentImage: function(e) {
    var idx = e.currentTarget.dataset.index;
    var imgs = this.data.formData.contentImages || [];
    imgs.splice(idx, 1);
    this.setData({ 'formData.contentImages': imgs });
  },

  noop: function() {},

  onCloseModal() {
    this.setData({ showModal: false })
  },
  
  // 查看报名人员按钮点击事件
  onViewRegistrations(e) {
    const activityId = e.currentTarget.dataset.id;
    const activity = this.data.activities.find(item => item.id === activityId);
    if (!activity) {
      wx.showToast({
        title: '活动不存在',
        icon: 'none'
      });
      return;
    }
    
    // 设置当前活动信息
    this.setData({
      currentActivityId: activityId,
      currentActivityTitle: activity.title
    });
    
    // 加载报名人员数据
    this.loadRegistrations();
    
    // 显示报名人员列表弹窗
    this.setData({
      showRegistrationsModal: true
    });
  },
  
  // 加载活动报名人员数据
  loadRegistrations() {
    this.setData({ isLoading: true });
    
    wx.showLoading({
      title: '加载中...',
    });
    
    wx.cloud.callFunction({
      name: 'registrationManager',
      data: {
        action: 'activityList',
        activityId: this.data.currentActivityId,
        page: 1,
        pageSize: 100 // 一次性加载所有报名人员
      }
    }).then(res => {
      console.log('获取活动报名人员结果:', res);
      
      let registrations = [];
      if (res.result && res.result.success) {
        registrations = res.result.data?.list || [];
      }
      
      this.setData({
        registrations: registrations,
        isLoading: false
      });
      
      wx.hideLoading();
    }).catch(err => {
      console.error('获取活动报名人员失败:', err);
      wx.hideLoading();
      wx.showToast({
        title: '获取报名人员失败',
        icon: 'none'
      });
      this.setData({ isLoading: false });
    });
  },
  
  // 关闭报名人员列表弹窗
  onCloseRegistrationsModal() {
    this.setData({ showRegistrationsModal: false });
  },

  // 选择图片
  onSelectImage() {
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        const tempFilePath = res.tempFilePaths[0]
        this.uploadImage(tempFilePath)
      },
      fail: (err) => {
        console.error('选择图片失败:', err)
        wx.showToast({
          title: '选择图片失败',
          icon: 'none'
        })
      }
    })
  },

  // 上传图片到云存储
  uploadImage(filePath) {
    wx.showLoading({
      title: '上传中...',
    })

    const timestamp = Date.now()
    const fileExt = filePath.match(/\.[^.]+$/)[0] // 获取文件扩展名
    const cloudPath = `activity_images/${timestamp}${fileExt}` // 云存储路径

    wx.cloud.uploadFile({
      cloudPath: cloudPath,
      filePath: filePath,
      success: (res) => {
        // 上传成功，更新表单数据
        this.setData({
          'formData.image': res.fileID
        })
        wx.hideLoading()
        wx.showToast({
          title: '上传成功',
          icon: 'success'
        })
      },
      fail: (err) => {
        console.error('上传图片失败:', err)
        wx.hideLoading()
        wx.showToast({
          title: '上传图片失败',
          icon: 'none'
        })
      }
    })
  },

  // 删除已选择的图片
  onDeleteImage() {
    this.setData({
      'formData.image': ''
    })
  },

  onSaveActivity() {
    const { formData, isEdit } = this.data
    
    // 简单验证
    if (!formData.title || !formData.date || !formData.startTime || !formData.endTime || !formData.location || !formData.description) {
      wx.showToast({
        title: '请填写完整信息',
        icon: 'none'
      })
      return
    }

    this.setData({ isLoading: true })
    
    const activityData = {
      title: formData.title,
      date: formData.date,
      time: `${formData.startTime}-${formData.endTime}`, // 合并开始时间和结束时间为时间范围
      location: formData.location,
      description: formData.description,
      status: formData.status || 'active',
      type: formData.type || 'special-concert', // 添加活动类型字段
      maxParticipants: formData.maxParticipants ? parseInt(formData.maxParticipants) : null,
      image: formData.image || '',
      enrolledCount: formData.enrolledCount || 0,
      contentImages: formData.contentImages || [],
      latitude: formData.latitude || '',
      longitude: formData.longitude || '',
      organizer: formData.organizer || '',
      contact: formData.contact || '',
      phone: formData.phone || ''
    }

    if (isEdit) {
      // 编辑现有活动
      wx.cloud.callFunction({
        name: 'activityManager',
        data: {
          action: 'update',
          data: {
            id: formData.id,
            ...activityData
          }
        },
        success: (res) => {
          if (res.result.success) {
            // 更新本地数据
            const activities = this.data.activities.map(item => {
              if (item.id === formData.id) {
                return {
                  ...item,
                  ...activityData
                }
              }
              return item
            })
            this.setData({ activities })
            wx.showToast({
              title: '保存成功',
              icon: 'success'
            })
            this.setData({ showModal: false })
          } else {
            wx.showToast({
              title: '保存失败',
              icon: 'none'
            })
          }
        },
        fail: (err) => {
          console.error('调用云函数失败:', err)
          wx.showToast({
            title: '服务器错误',
            icon: 'none'
          })
        },
        complete: () => {
          this.setData({ isLoading: false })
        }
      })
    } else {
      // 添加新活动
      wx.cloud.callFunction({
        name: 'activityManager',
        data: {
          action: 'create',
          data: activityData
        },
        success: (res) => {
          if (res.result.success) {
            // 添加到本地数据
            const newActivity = {
              ...activityData,
              id: res.result.data.activityId // 使用数据库返回的id
            }
            const activities = [...this.data.activities, newActivity]
            this.setData({ activities })
            wx.showToast({
              title: '添加成功',
              icon: 'success'
            })
            this.setData({ showModal: false })
          } else {
            wx.showToast({
              title: '添加失败',
              icon: 'none'
            })
          }
        },
        fail: (err) => {
          console.error('调用云函数失败:', err)
          wx.showToast({
            title: '服务器错误',
            icon: 'none'
          })
        },
        complete: () => {
          this.setData({ isLoading: false })
        }
      })
    }
  }
})