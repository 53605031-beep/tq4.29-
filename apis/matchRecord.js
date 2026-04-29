/**
 * 对战记录相关接口
 */

let _cloudReady = false;

function callCloudFunction(name, data = {}) {
  if (!_cloudReady) {
    wx.cloud.init({ env: 'cloud1-8g68z6qh2f1ad65e', traceUser: true });
    _cloudReady = true;
  }
  return wx.cloud.callFunction({
    name: name,
    data: data
  });
}

async function getMatchRecord() {
  try {
    const res = await callCloudFunction('matchRecord', {});
    console.log('[matchRecord API] 云函数原始返回:', JSON.stringify(res));
    
    if (res.result) {
      // 云函数执行成功
      if (res.result.success) {
        return { success: true, data: res.result.data };
      } else {
        console.error('[matchRecord API] 云函数业务失败:', res.result.error);
        return { success: false, error: res.result.error || '获取对战记录失败' };
      }
    } else {
      // 云函数调用失败
      console.error('[matchRecord API] 云函数调用失败:', res.errMsg);
      return { success: false, error: res.errMsg || '云函数调用失败' };
    }
  } catch (e) {
    console.error('getMatchRecord error:', e);
    return { success: false, error: e.message || '网络错误' };
  }
}

module.exports = {
  getMatchRecord
};
