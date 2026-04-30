/**
 * 获取状态栏高度（用于自定义导航栏占位）
 * @returns {{ statusBarHeight: number, menuButtonHeight: number, menuButtonTop: number }}
 */
function getNavLayout() {
  let statusBarHeight = 20;
  try {
    const windowInfo = wx.getWindowInfo();
    statusBarHeight = windowInfo.statusBarHeight || statusBarHeight;
  } catch (e) {
    try {
      const sys = wx.getSystemInfoSync();
      statusBarHeight = sys.statusBarHeight || statusBarHeight;
    } catch (err) {
      /* 使用默认值 */
    }
  }
  let menuButtonHeight = 32;
  let menuButtonTop = 0;
  try {
    const menuButton = wx.getMenuButtonBoundingClientRect();
    if (menuButton) {
      menuButtonHeight = menuButton.height || menuButtonHeight;
      menuButtonTop = menuButton.top || menuButtonTop;
    }
  } catch (e2) {
    /* 使用默认值 */
  }
  return {
    statusBarHeight,
    menuButtonHeight,
    menuButtonTop
  };
}

/**
 * 初始化云开发环境（多次调用安全）
 */
let _cloudReady = false;
function ensureCloudInit() {
  if (!_cloudReady) {
    wx.cloud.init({ env: 'cloud1-8g68z6qh2f1ad65e', traceUser: true });
    _cloudReady = true;
  }
}

/**
 * 上传单张图片到云存储，返回 cloud:// fileID
 * @param {string} tempFilePath - 微信临时文件路径
 * @param {string} folder - 存储路径前缀，如 'products/'、'avatars/'
 * @returns {Promise<{ success: boolean, fileID?: string, error?: string }>}
 */
async function uploadImageToCloud(tempFilePath, folder = 'general/') {
  try {
    ensureCloudInit();
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 10000);
    const ext = (tempFilePath.split('.').pop() || 'jpg').toLowerCase();
    const cloudPath = `${folder}${timestamp}-${random}.${ext}`;
    console.log('[uploadImageToCloud] start:', cloudPath);

    const uploadRes = await wx.cloud.uploadFile({
      cloudPath,
      filePath: tempFilePath
    });

    console.log('[uploadImageToCloud] upload result:', JSON.stringify(uploadRes));
    const fileID = uploadRes && (uploadRes.fileID || uploadRes.file_id);
    if (!fileID || (typeof fileID !== 'string') || (!fileID.startsWith('cloud://') && !fileID.startsWith('cloud:'))) {
      console.error('[uploadImageToCloud] unexpected result:', uploadRes);
      return { success: false, error: '上传结果格式异常，请重试' };
    }

    console.log('[uploadImageToCloud] success, fileID:', fileID);
    return { success: true, fileID };
  } catch (e) {
    console.error('[uploadImageToCloud] error:', e);
    return { success: false, error: e.message || '上传失败' };
  }
}

/**
 * 将 cloud:// fileID 转换为可访问的 URL（用于 <image src>）
 * @param {string} avatarUrl - 可能是 cloud:// 或 http://
 * @returns {Promise<string>} 可访问的图片 URL
 */
async function resolveAvatarUrl(avatarUrl) {
  if (!avatarUrl) return '';
  if (avatarUrl.startsWith('http://') || avatarUrl.startsWith('https://')) {
    return avatarUrl;
  }
  if (!avatarUrl.startsWith('cloud://') && !avatarUrl.startsWith('cloud:')) {
    return avatarUrl;
  }

  try {
    ensureCloudInit();
    const urlRes = await wx.cloud.getTempFileURL({
      fileList: [avatarUrl]
    });
    if (urlRes && urlRes.fileList && urlRes.fileList.length > 0) {
      const tempUrl = urlRes.fileList[0].tempFileURL || urlRes.fileList[0].download_url;
      if (tempUrl) return tempUrl;
    }
  } catch (e) {
    console.warn('[resolveAvatarUrl] 转换失败，返回原始 fileID:', avatarUrl, e);
  }
  return avatarUrl;
}

/**
 * 批量将 cloud:// fileID 数组转换为可访问的 URL
 * @param {string[]} avatarUrls - 头像 URL 数组
 * @returns {Promise<string[]>} 可访问的图片 URL 数组
 */
async function resolveAvatarUrls(avatarUrls) {
  if (!avatarUrls || avatarUrls.length === 0) return [];
  return resolveCloudFileIds(avatarUrls);
}

/**
 * 通用：批量将 cloud:// fileID 数组转换为可访问的临时 HTTP URL
 * 适用于商品图片、头像等所有存储在云存储中的文件
 * @param {string[]} fileIds - cloud:// fileID 数组（可混合 http/https URL）
 * @returns {Promise<string[]>} 转换后的可访问 URL 数组
 */
async function resolveCloudFileIds(fileIds) {
  if (!fileIds || fileIds.length === 0) return [];

  const cloudIds = [];
  const result = [];

  for (let i = 0; i < fileIds.length; i++) {
    const url = fileIds[i] || '';
    if (url.startsWith('http://') || url.startsWith('https://')) {
      result.push({ index: i, isCloud: false, url });
    } else if (url.startsWith('cloud://') || url.startsWith('cloud:')) {
      cloudIds.push(url);
      result.push({ index: i, isCloud: true, url });
    } else {
      result.push({ index: i, isCloud: false, url });
    }
  }

  if (cloudIds.length === 0) return fileIds;

  try {
    ensureCloudInit();
    console.log('[resolveCloudFileIds] 开始转换:', cloudIds);
    const urlRes = await wx.cloud.getTempFileURL({ fileList: cloudIds });
    console.log('[resolveCloudFileIds] 转换结果:', JSON.stringify(urlRes));
    if (urlRes && urlRes.fileList) {
      let cloudIndex = 0;
      for (const item of result) {
        if (item.isCloud && cloudIndex < urlRes.fileList.length) {
          const fileItem = urlRes.fileList[cloudIndex];
          const tempUrl = fileItem.tempFileURL || fileItem.download_url;
          if (tempUrl) {
            item.url = tempUrl;
          } else {
            console.warn('[resolveCloudFileIds] 转换失败，保留原始 fileID:', cloudIds[cloudIndex]);
          }
          cloudIndex++;
        }
      }
    }
  } catch (e) {
    console.warn('[resolveCloudFileIds] 批量转换失败，保留原始 fileID:', e);
  }

  return result.map(item => item.url || '');
}

/**
 * 批量上传图片数组到云存储
 * @param {string[]} tempFilePaths - 微信临时文件路径数组
 * @param {string} folder - 存储路径前缀
 * @returns {Promise<{ success: boolean, fileIDs?: string[], errors?: string[] }>}
 */
async function uploadImagesToCloud(tempFilePaths, folder = 'general/') {
  if (!tempFilePaths || tempFilePaths.length === 0) {
    return { success: true, fileIDs: [] };
  }

  // 串行上传，避免并发问题
  const fileIDs = [];
  const errors = [];

  for (let i = 0; i < tempFilePaths.length; i++) {
    const res = await uploadImageToCloud(tempFilePaths[i], folder);
    if (res.success) {
      fileIDs.push(res.fileID);
    } else {
      errors.push(`第${i + 1}张: ${res.error}`);
    }
  }

  return { success: errors.length === 0, fileIDs, errors };
}

module.exports = {
  getNavLayout,
  ensureCloudInit,
  uploadImageToCloud,
  uploadImagesToCloud,
  resolveAvatarUrl,
  resolveAvatarUrls,
  resolveCloudFileIds
};
