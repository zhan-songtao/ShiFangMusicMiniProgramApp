// login/index.js
const cloud = require('wx-server-sdk');
const crypto = require('crypto');
cloud.init();
const db = cloud.database();
const _ = db.command;

// Rate limiting config
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

// Helper: hash password with salt
function hashPassword(password, salt) {
  return crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
}

function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

// 加密敏感数据
function encryptSensitive(text) {
  const key = process.env.ENCRYPTION_KEY;
  if (!key || key.length < 32) {
    // 无有效加密密钥时，返回带标记的原文（生产环境必须配置ENCRYPTION_KEY）
    console.warn('ENCRYPTION_KEY未配置，敏感数据将不加密存储');
    return JSON.stringify({ _plain: text });
  }
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(key, 'hex').subarray(0, 32), iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return JSON.stringify({
    iv: iv.toString('hex'),
    data: encrypted.toString('hex'),
    tag: tag.toString('hex')
  });
}

// 解密敏感数据
function decryptSensitive(encryptedStr) {
  try {
    const parsed = JSON.parse(encryptedStr);
    if (parsed._plain) return parsed._plain;
    const key = process.env.ENCRYPTION_KEY;
    if (!key) return '[加密数据]';
    const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(key, 'hex').subarray(0, 32), Buffer.from(parsed.iv, 'hex'));
    decipher.setAuthTag(Buffer.from(parsed.tag, 'hex'));
    const decrypted = Buffer.concat([decipher.update(Buffer.from(parsed.data, 'hex')), decipher.final()]);
    return decrypted.toString('utf8');
  } catch (e) {
    return '[解密失败]';
  }
}

// Helper: check rate limit
async function checkRateLimit(identifier) {
  const now = new Date();
  const windowStart = new Date(now.getTime() - LOCKOUT_MINUTES * 60 * 1000);

  const attempts = await db.collection('login_attempts')
    .where({
      identifier: identifier,
      createTime: _.gte(windowStart)
    })
    .count();
    
  return attempts.total >= MAX_LOGIN_ATTEMPTS;
}

// Helper: record login attempt
async function recordLoginAttempt(identifier, success) {
  await db.collection('login_attempts').add({
    data: {
      identifier: identifier,
      success: success,
      createTime: new Date()
    }
  });
}

exports.main = async (event, context) => {
  try {
    // 处理adminLogin动作 - 管理员账号密码登录
  if (event.action === 'adminLogin') {
    const { username, password } = event;
    const clientIP = context.WX_CLIENTIP || 'unknown';
    const rateKey = `admin_${username}_${clientIP}`;

    // Rate limiting check
    const isLocked = await checkRateLimit(rateKey);
    if (isLocked) {
      return {
        success: false,
        message: `登录尝试次数过多，请${LOCKOUT_MINUTES}分钟后再试`
      };
    }

    if (!username || !password) {
      return { success: false, message: '用户名和密码不能为空' };
    }

    const userCollection = db.collection('users');
    const adminRes = await userCollection.where({
      nickName: username,
      userType: 'admin'
    }).get();

    if (adminRes.data.length === 0) {
      await recordLoginAttempt(rateKey, false);
      return { success: false, message: '用户名或密码错误' };
    }

    const adminUser = adminRes.data[0];

    // Verify password hash
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword) {
      console.error('ADMIN_PASSWORD 环境变量未设置');
      return { success: false, message: '服务器配置错误，请联系开发人员' };
    }

    const salt = adminUser.passwordSalt;
    if (!salt) {
      // Legacy: admin account exists but has no salt (first-time setup)
      // This branch handles migration - only allows login with env password once to set up hash
      if (password === adminPassword) {
        const newSalt = crypto.randomBytes(16).toString('hex');
        const newHash = hashPassword(password, newSalt);
        await userCollection.doc(adminUser._id).update({
          data: {
            passwordHash: newHash,
            passwordSalt: newSalt,
            lastLoginTime: new Date(),
            loginCount: db.command.inc(1)
          }
        });
        await recordLoginAttempt(rateKey, true);
        const token = generateToken();
        await userCollection.doc(adminUser._id).update({
          data: { adminToken: token, tokenCreateTime: new Date() }
        });

        return {
          success: true,
          message: '管理员登录成功',
          adminToken: token,
          adminInfo: {
            nickName: adminUser.nickName,
            userType: adminUser.userType,
            _id: adminUser._id
          }
        };
      }
      await recordLoginAttempt(rateKey, false);
      return { success: false, message: '用户名或密码错误' };
    }

    const inputHash = hashPassword(password, salt);
    if (inputHash === adminUser.passwordHash) {
      await userCollection.doc(adminUser._id).update({
        data: {
          lastLoginTime: new Date(),
          loginCount: db.command.inc(1)
        }
      });

      await recordLoginAttempt(rateKey, true);

      // Generate admin session token
      const token = generateToken();
      await userCollection.doc(adminUser._id).update({
        data: { adminToken: token, tokenCreateTime: new Date() }
      });

      return {
        success: true,
        message: '管理员登录成功',
        adminToken: token,
        adminInfo: {
          nickName: adminUser.nickName,
          userType: adminUser.userType,
          _id: adminUser._id
        }
      };
    } else {
      await recordLoginAttempt(rateKey, false);
      return { success: false, message: '用户名或密码错误' };
    }
  }

  // 管理员验证 - 硬编码openid + 环境变量
  if (event.action === 'checkAdmin') {
    const wxCtx = cloud.getWXContext();
    const openid = wxCtx.OPENID;

    // 管理员openid列表：硬编码 + ADMIN_OPENIDS环境变量（逗号分隔）
    const hardcoded = [''];  // ← 把你的openid填在这里
    const envList = (process.env.ADMIN_OPENIDS || '').split(',').map(s => s.trim()).filter(Boolean);
    const adminOpenids = [...hardcoded.filter(Boolean), ...envList];

    if (!adminOpenids.includes(openid)) {
      return { success: false, message: '非管理员账户' };
    }

    // 是管理员：确保DB中userType为admin，签发token
    const userCollection = db.collection('users');
    const userRes = await userCollection.where({ openid }).get();
    const now = new Date();

    if (userRes.data.length > 0) {
      await userCollection.doc(userRes.data[0]._id).update({
        data: { userType: 'admin', updateTime: now }
      });
    } else {
      await userCollection.add({
        data: {
          openid,
          userType: 'admin',
          nickName: '管理员',
          createTime: now, updateTime: now,
          lastLoginTime: now, loginCount: 1
        }
      });
    }

    const adminUser = (await userCollection.where({ openid }).get()).data[0];
    const token = generateToken();
    await userCollection.doc(adminUser._id).update({
      data: { adminToken: token, tokenCreateTime: new Date() }
    });

    return {
      success: true,
      adminToken: token,
      adminInfo: { nickName: adminUser.nickName, userType: 'admin', _id: adminUser._id }
    };
  }

  // 初始化管理员 - 设置指定openid为管理员（仅已有管理员可操作）
  if (event.action === 'addAdmin') {
    const currentAdmin = await verifyAdminToken(event.adminToken);
    if (!currentAdmin) {
      return { success: false, message: '权限不足' };
    }

    const { targetOpenid } = event;
    if (!targetOpenid) {
      return { success: false, message: '缺少目标openid' };
    }

    const userCollection = db.collection('users');
    const userRes = await userCollection.where({ openid: targetOpenid }).get();

    if (userRes.data.length > 0) {
      await userCollection.doc(userRes.data[0]._id).update({
        data: { userType: 'admin', updateTime: new Date() }
      });
    } else {
      const now = new Date();
      await userCollection.add({
        data: {
          openid: targetOpenid,
          userType: 'admin',
          createTime: now, updateTime: now,
          lastLoginTime: now, loginCount: 0
        }
      });
    }
    return { success: true, message: '管理员已添加' };
  }

  // 初始化管理员账户 - 仅在无管理员时可用
  if (event.action === 'initAdmin') {
    const { username, password } = event;

    if (!username || !password) {
      return { success: false, message: '用户名和密码不能为空' };
    }
    if (password.length < 8) {
      return { success: false, message: '密码长度不能少于8位' };
    }

    const userCollection = db.collection('users');
    const existingAdmin = await userCollection.where({ userType: 'admin' }).count();

    if (existingAdmin.total > 0) {
      return { success: false, message: '管理员账户已存在，不允许重复初始化' };
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(password, salt);
    const now = new Date();

    await userCollection.add({
      data: {
        nickName: username,
        userType: 'admin',
        passwordHash: passwordHash,
        passwordSalt: salt,
        createTime: now,
        updateTime: now,
        lastLoginTime: now,
        loginCount: 0
      }
    });

    return { success: true, message: '管理员账户初始化成功，请妥善保管密码' };
  }
    
    // 处理setAdmin动作 - 需要管理员token
    if (event.action === 'setAdmin') {
      const adminUser = await verifyAdminToken(event.adminToken);
      if (!adminUser) {
        return { success: false, message: '权限不足，需要管理员身份' };
      }

      const { targetOpenid } = event;
      if (!targetOpenid) {
        return { success: false, message: '缺少目标用户openid' };
      }

      const userCollection = db.collection('users');
      const userRes = await userCollection.where({ openid: targetOpenid }).get();

      if (userRes.data.length === 0) {
        const now = new Date();
        await userCollection.add({
          data: {
            openid: targetOpenid,
            createTime: now, updateTime: now,
            lastLoginTime: now, loginCount: 1,
            userType: 'admin'
          }
        });
      } else {
        await userCollection.doc(userRes.data[0]._id).update({
          data: { userType: 'admin', updateTime: new Date() }
        });
      }

      return { success: true, message: '管理员身份设置成功' };
    }

    // 处理getUsers动作 - 需要管理员token
    if (event.action === 'getUsers') {
      const adminUser = await verifyAdminToken(event.adminToken);
      if (!adminUser) {
        return { success: false, message: '权限不足，需要管理员身份' };
      }

      const userCollection = db.collection('users');
      const usersRes = await userCollection
        .field({ passwordHash: false, passwordSalt: false, adminToken: false })
        .orderBy('createTime', 'desc')
        .get();

      return {
        success: true,
        users: usersRes.data,
        total: usersRes.data.length
      };
    }

    // 处理updateUserStatus动作 - 需要管理员token
    if (event.action === 'updateUserStatus') {
      const adminUser = await verifyAdminToken(event.adminToken);
      if (!adminUser) {
        return { success: false, message: '权限不足，需要管理员身份' };
      }

      const { userId, status } = event;
      if (!userId || typeof status !== 'string') {
        return { success: false, message: '参数错误，userId和status不能为空' };
      }

      await db.collection('users').doc(userId).update({
        data: { status, updateTime: new Date() }
      });

      return { success: true, message: '用户状态更新成功' };
    }

    // 处理decryptPhone动作 - 解密手机号
    if (event.action === 'decryptPhone') {
      const wxCtxPhone = cloud.getWXContext();
      try {
        const phoneResult = await cloud.openapi.phonenumber.getPhoneNumber({
          code: event.code
        });
        return {
          success: true,
          phoneNumber: phoneResult.phoneInfo ? phoneResult.phoneInfo.phoneNumber : ''
        };
      } catch (e) {
        console.error('手机号解密失败:', e);
        return { success: false, message: '解密失败' };
      }
    }

    // 处理submitRealName动作 - 实名认证
    if (event.action === 'submitRealName') {
      const wxContext2 = cloud.getWXContext();
      const openid2 = wxContext2.OPENID;
      const { realName, idCard } = event;

      if (!realName || !idCard) {
        return { success: false, message: '姓名和身份证号不能为空' };
      }

      const userCollection2 = db.collection('users');
      const userRes = await userCollection2.where({ openid: openid2 }).get();

      if (userRes.data.length === 0) {
        return { success: false, message: '用户不存在' };
      }

      const encryptedIdCard = encryptSensitive(idCard);
      await userCollection2.doc(userRes.data[0]._id).update({
        data: {
          realName,
          idCard: encryptedIdCard,
          isVerified: true,
          updateTime: new Date()
        }
      });

      return {
        success: true,
        message: '实名认证提交成功'
      };
    }

    // 获取微信上下文
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    console.log('登录请求处理，openid:', openid);
    
    // 容错处理：尝试获取或创建users集合
    let userCollection;
    try {
      console.log('尝试获取users集合...');
      userCollection = db.collection('users');
      // 尝试执行一个简单的查询来验证集合是否存在
      console.log('验证users集合是否存在...');
      await userCollection.count();
      console.log('users集合存在，可以正常使用');
    } catch (collectionError) {
      console.error('users集合访问错误:', JSON.stringify(collectionError));
      // 如果集合不存在，尝试创建它
      if (collectionError.errCode === -502005 || (collectionError.errMsg && collectionError.errMsg.includes('-502005'))) {
        console.log('检测到users集合不存在，正在创建...');
        try {
          await db.createCollection('users');
          console.log('users集合创建成功');
          userCollection = db.collection('users');
          
          // 创建必要的索引
          try {
            console.log('尝试创建openid唯一索引...');
            await db.collection('users').createIndex({
              openid: 1
            }, {
              unique: true
            });
            console.log('openid索引创建成功');
          } catch (indexError) {
            console.warn('索引创建失败（可能已存在）:', indexError.message);
          }
        } catch (createError) {
            console.error('创建users集合失败:', JSON.stringify(createError));
            throw new Error(`创建users集合失败: ${createError.message}`);
          }
      } else {
        console.error('非集合不存在错误，直接抛出:', JSON.stringify(collectionError));
        throw collectionError;
      }
    }
    
    // 查询用户是否已存在
    const userRes = await userCollection.where({
      openid: openid
    }).get();
    
    let userInfo;
    
    // 如果用户不存在，则创建新用户记录
      if (userRes.data.length === 0) {
        const now = new Date();
        let nickName = event.userInfo?.nickName || '微信用户';
        let avatarUrl = event.userInfo?.avatarUrl || '';
        
        // 处理微信政策变化，当nickName为"微信用户"时，不保存完整的userInfo对象
        const newUser = {
          openid: openid,
          createTime: now,
          updateTime: now,
          lastLoginTime: now,
          loginCount: 1,
          userType: 'user', // 默认普通用户
          nickName: nickName,
          avatarUrl: avatarUrl,
          gender: event.userInfo?.gender || 0,
          country: event.userInfo?.country || '',
          province: event.userInfo?.province || '',
          city: event.userInfo?.city || '',
          language: event.userInfo?.language || 'zh_CN'
        };
        
        // 只在用户提供了真实昵称时保存完整的userInfo对象
        if (event.userInfo && nickName !== '微信用户') {
          newUser.userInfo = event.userInfo;
        }
        
        const addResult = await userCollection.add({
          data: newUser
        });
        
        userInfo = {
          _id: addResult._id,
          ...newUser
        };
        
        console.log('新用户创建成功:', userInfo);
      } else {
        // 更新用户登录信息
        userInfo = userRes.data[0];
        const now = new Date();
        
        // 更新数据对象
        const updateData = {
          lastLoginTime: now,
          loginCount: db.command.inc(1),
          updateTime: now
        };
        
        // 如果提供了用户信息，且昵称不是"微信用户"，则更新
        if (event.userInfo && event.userInfo.nickName && event.userInfo.nickName !== '微信用户') {
          updateData.nickName = event.userInfo.nickName;
          updateData.avatarUrl = event.userInfo.avatarUrl;
          updateData.gender = event.userInfo.gender;
          updateData.country = event.userInfo.country;
          updateData.province = event.userInfo.province;
          updateData.city = event.userInfo.city;
          updateData.language = event.userInfo.language;
          updateData.userInfo = event.userInfo;
        }
        
        await userCollection.doc(userInfo._id).update({
          data: updateData
        });
        
        // 更新返回的用户信息
        userInfo = {
          ...userInfo,
          ...updateData,
          loginCount: userInfo.loginCount + 1
        };
        
        console.log('用户信息更新成功:', userInfo);
      }
    
    // 返回用户信息，注意不要返回敏感信息
    return {
      success: true,
      openid: openid,
      userInfo: {
        _id: userInfo._id,
        nickName: userInfo.nickName,
        avatarUrl: userInfo.avatarUrl,
        gender: userInfo.gender,
        country: userInfo.country,
        province: userInfo.province,
        city: userInfo.city,
        language: userInfo.language,
        createTime: userInfo.createTime,
        lastLoginTime: userInfo.lastLoginTime,
        loginCount: userInfo.loginCount,
        userType: userInfo.userType || 'user'
      }
    };
  } catch (error) {
    console.error('登录云函数错误:', error);
    return {
      success: false,
      message: error.message || '登录失败',
      error: error
    };
  }
};

// 验证管理员token
async function verifyAdminToken(token) {
  if (!token) return null;
  const res = await db.collection('users').where({
    adminToken: token,
    userType: 'admin'
  }).get();
  if (res.data.length === 0) return null;

  const admin = res.data[0];
  // Token有效期24小时
  const tokenAge = Date.now() - (admin.tokenCreateTime ? new Date(admin.tokenCreateTime).getTime() : 0);
  if (tokenAge > 24 * 60 * 60 * 1000) return null;

  return admin;
}