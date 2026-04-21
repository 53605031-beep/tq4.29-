// 测试用户注册和计数问题
const cloud = require('wx-server-sdk');

// 模拟云函数环境
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
});

const db = cloud.database();

async function testUserCount() {
  console.log('=== 测试用户计数问题 ===');
  
  try {
    // 1. 测试 users 集合是否存在
    console.log('\n1. 检查 users 集合...');
    const userCount = await db.collection('users').count();
    console.log('users 集合计数:', userCount);
    console.log('total 值:', userCount.total);
    
    // 2. 测试 users 集合数据
    console.log('\n2. 检查 users 集合数据...');
    const userData = await db.collection('users').limit(5).get();
    console.log('users 集合数据:', userData);
    console.log('数据长度:', userData.data.length);
    
    // 3. 测试其他集合
    console.log('\n3. 检查其他集合...');
    const launchCount = await db.collection('launch-logs').count();
    console.log('launch-logs 集合计数:', launchCount);
    
    const matchCount = await db.collection('matches').count();
    console.log('matches 集合计数:', matchCount);
    
  } catch (error) {
    console.error('测试出错:', error);
  }
}

testUserCount();