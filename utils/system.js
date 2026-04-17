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
 * 上传单张图片到云存储，返回云存储文件 ID
 * @param {string} tempFilePath - 微信临时文件路径
 * @param {string} folder - 存储路径前缀，如 'products/'、'venues/'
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

    console.log('[uploadImageToCloud] result:', JSON.stringify(uploadRes));
    const fileID = uploadRes && (uploadRes.fileID || uploadRes.file_id);
    if (fileID && (typeof fileID === 'string') && (fileID.startsWith('cloud://') || fileID.startsWith('cloud:'))) {
      return { success: true, fileID };
    }
    console.error('[uploadImageToCloud] unexpected result:', uploadRes);
    return { success: false, error: '上传结果格式异常，请重试' };
  } catch (e) {
    console.error('[uploadImageToCloud] error:', e);
    return { success: false, error: e.message || '上传失败' };
  }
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
  uploadImagesToCloud
};
