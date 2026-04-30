/**
 * 此云函数已废弃 - 定时触发器已移除
 * 初始化逻辑已迁移至 lotteryToday 云函数
 * 保留此文件仅供参考
 */

const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  return {
    success: false,
    message: '此云函数已废弃，请使用 lotteryToday 云函数进行每日初始化'
  };
};
