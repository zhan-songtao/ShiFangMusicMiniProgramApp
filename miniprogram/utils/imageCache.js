// 图片临时URL缓存 - 避免重复getTempFileURL调用
// 临时URL有效期2小时，缓存1.5小时后过期

var cache = {};
var CACHE_MS = 90 * 60 * 1000; // 1.5h

function getCached(fileID) {
  var entry = cache[fileID];
  if (entry && Date.now() - entry.time < CACHE_MS) {
    return entry.url;
  }
  return null;
}

function setCached(fileID, url) {
  cache[fileID] = { url: url, time: Date.now() };
}

// 批量获取临时URL并缓存
async function batchGetTempUrls(fileIDs) {
  var unique = [...new Set(fileIDs.filter(function(id) { return id && id.startsWith('cloud://'); }))];
  if (unique.length === 0) return {};

  // 过滤已缓存的
  var uncached = unique.filter(function(id) { return !getCached(id); });
  if (uncached.length === 0) {
    var result = {};
    unique.forEach(function(id) { result[id] = getCached(id); });
    return result;
  }

  try {
    var res = await wx.cloud.getTempFileURL({ fileList: uncached });
    if (res.fileList) {
      res.fileList.forEach(function(item) {
        if (item.tempFileURL) {
          setCached(item.fileID, item.tempFileURL);
        }
      });
    }
  } catch (e) { /* ignore */ }

  var result = {};
  unique.forEach(function(id) { result[id] = getCached(id); });
  return result;
}

// 为活动列表批量处理图片
async function resolveActivityImages(activities) {
  var ids = activities
    .filter(function(a) { return a.image && a.image.startsWith('cloud://'); })
    .map(function(a) { return a.image; });

  if (ids.length === 0) return activities;

  var urlMap = await batchGetTempUrls(ids);
  return activities.map(function(a) {
    if (a.image && urlMap[a.image]) {
      return Object.assign({}, a, { image: urlMap[a.image] });
    }
    return a;
  });
}

// 为单个图片URL获取（带缓存）
async function resolveImage(fileID) {
  if (!fileID || !fileID.startsWith('cloud://')) return fileID || '/images/avatar.png';
  var cached = getCached(fileID);
  if (cached) return cached;
  var urls = await batchGetTempUrls([fileID]);
  return urls[fileID] || '/images/avatar.png';
}

module.exports = {
  batchGetTempUrls: batchGetTempUrls,
  resolveActivityImages: resolveActivityImages,
  resolveImage: resolveImage
};
