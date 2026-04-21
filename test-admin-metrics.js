// 测试 adminMetrics 云函数
const cloud = require('wx-server-sdk');

// 模拟云函数环境
cloud.init({
  env: 'cloud1-8g68z6qh2f1ad65e',
  traceUser: true
});

const db = cloud.database();

async function testAdminMetrics() {
  console.log('开始测试 adminMetrics 云函数...');
  
  try {
    // 测试 users 集合
    console.log('\n1. 测试 users 集合:');
    const userCount = await db.collection('users').count();
    console.log('users 集合计数结果:', userCount);
    
    // 测试 users 集合数据
    console.log('\n2. 测试 users 集合数据:');
    const userData = await db.collection('users').limit(5).get();
    console.log('users 集合数据:', userData);
    
    // 测试 launch-logs 集合
    console.log('\n3. 测试 launch-logs 集合:');
    const launchCount = await db.collection('launch-logs').count();
    console.log('launch-logs 集合计数结果:', launchCount);
    
    // 测试 launch-logs 数据
    console.log('\n4. 测试 launch-logs 数据:');
    const launchData = await db.collection('launch-logs').limit(5).get();
    console.log('launch-logs 集合数据:', launchData);
    
  } catch (error) {
    console.error('测试出错:', error);
  }
}

testAdminMetrics();