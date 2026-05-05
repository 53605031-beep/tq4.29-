/**
 * 换店弹层：键盘顶起时给底部留白，避免列表被输入法挡住。
 * 与 bindfocus / bindblur 配合使用。
 */
function onVenuePickerSearchFocus(ctx) {
  if (!ctx || typeof ctx.setData !== 'function') return;
  if (ctx._venuePickerKbHandler) {
    try {
      wx.offKeyboardHeightChange(ctx._venuePickerKbHandler);
    } catch (e) {
      console.warn('offKeyboardHeightChange', e);
    }
  }
  ctx._venuePickerKbHandler = (res) => {
    if (!ctx.data || !ctx.data.showVenuePicker) return;
    const h = res && typeof res.height === 'number' ? res.height : 0;
    ctx.setData({ venuePickerKbPad: h });
  };
  wx.onKeyboardHeightChange(ctx._venuePickerKbHandler);
}

function onVenuePickerSearchBlur(ctx) {
  if (!ctx || typeof ctx.setData !== 'function') return;
  if (ctx._venuePickerKbHandler) {
    try {
      wx.offKeyboardHeightChange(ctx._venuePickerKbHandler);
    } catch (e) {
      console.warn('offKeyboardHeightChange', e);
    }
    ctx._venuePickerKbHandler = null;
  }
  ctx.setData({ venuePickerKbPad: 0 });
}

module.exports = {
  onVenuePickerSearchFocus,
  onVenuePickerSearchBlur
};
