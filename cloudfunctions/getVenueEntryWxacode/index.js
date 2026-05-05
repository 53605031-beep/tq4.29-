/**
 * 为当前登录商家生成「本店进店」无限小程序码。
 * scene = users.merchantVenueId（即 venues._id），须符合微信 getUnlimited：长度 ≤32，且为允许可见字符。
 * 与客户端 parseVenueIdFromLaunchOptions 中非 JSON、非 24 位 hex 时的「整段 scene 即 venueId」规则一致。
 */
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

const DEFAULT_PAGE = 'pages/discover/discover';

/** 与微信「小程序码 scene」可见字符集一致（过长或非此集会在生成或扫码解析失败） */
function isValidWxacodeScene(s) {
  if (!s || s.length < 1 || s.length > 32) return false;
  return /^[a-zA-Z0-9!#$&'()*+,/:;=?@\-._~]+$/.test(s);
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext();
  const envVersion = event && event.envVersion ? String(event.envVersion) : 'trial';
  const pageRaw = event && event.page ? String(event.page).trim() : DEFAULT_PAGE;
  const page = pageRaw.replace(/^\//, '');

  try {
    const userRes = await db.collection('users').where({ userId: OPENID }).limit(1).get();
    if (!userRes.data.length) {
      return { success: false, error: '用户不存在', code: 'NO_USER' };
    }
    const merchantVenueId = userRes.data[0].merchantVenueId;
    if (!merchantVenueId) {
      return { success: false, error: '非商家或未绑定球房', code: 'NO_MERCHANT' };
    }
    const scene = String(merchantVenueId).trim();
    if (!isValidWxacodeScene(scene)) {
      if (scene.length > 32) {
        return {
          success: false,
          error: '门店ID超过32字，无法用小程序码承载，请联系管理员缩短 venues._id 或做短码映射',
          code: 'SCENE_TOO_LONG'
        };
      }
      return {
        success: false,
        error: '门店ID含微信不支持的字符，请仅使用英文、数字及 - _ . 等（与云库 venues 文档 _id 一致）',
        code: 'BAD_VENUE_ID'
      };
    }

    const apiRes = await cloud.openapi.wxacode.getUnlimited({
      scene,
      page,
      checkPath: false,
      envVersion: ['release', 'trial', 'develop'].includes(envVersion) ? envVersion : 'release',
      width: 430
    });

    if (apiRes && apiRes.errCode != null && Number(apiRes.errCode) !== 0) {
      return {
        success: false,
        error: apiRes.errMsg || `微信接口错误 ${apiRes.errCode}`,
        code: 'WXACODE_API'
      };
    }

    let buffer = null;
    if (Buffer.isBuffer(apiRes)) {
      buffer = apiRes;
    } else if (apiRes && Buffer.isBuffer(apiRes.buffer)) {
      buffer = apiRes.buffer;
    } else if (apiRes && apiRes.fileContent) {
      buffer = Buffer.from(apiRes.fileContent);
    }

    if (!buffer || !buffer.length) {
      console.error('getVenueEntryWxacode empty buffer', typeof apiRes, apiRes && Object.keys(apiRes));
      return { success: false, error: '未返回图片数据，请检查云函数 openapi 权限与小程序是否已发布', code: 'EMPTY_BUFFER' };
    }

    return {
      success: true,
      data: {
        imageBase64: buffer.toString('base64'),
        mimeType: 'image/jpeg',
        venueId: scene,
        page
      }
    };
  } catch (e) {
    console.error('getVenueEntryWxacode error', e);
    return { success: false, error: e.message || '生成失败', code: 'EXCEPTION' };
  }
};
