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

module.exports = {
  getNavLayout
};
