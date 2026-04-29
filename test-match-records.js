/**
 * 测试脚本：直接查询 match-results 集合
 * 用于排查对战记录为空的问题
 */

const cloud = require('wx-server-sdk');
cloud.init({ env: 'cloud1-8g68z6qh2f1ad65e' });

const db = cloud.database();
const _ = db.command;

async function testMatchRecords() {
  console.log('========== 开始测试 ==========\n');

  try {
    // 1. 查询 match-results 集合的所有记录
    console.log('【步骤1】查询 match-results 集合的所有记录...');
    const allResults = await db.collection('match-results')
      .orderBy('createdAt', 'desc')
      .limit(20)
      .get();
    
    console.log(`总共找到 ${allResults.data.length} 条比赛结果记录`);
    if (allResults.data.length > 0) {
      console.log('\n最近的 3 条记录：');
      allResults.data.slice(0, 3).forEach((record, idx) => {
        console.log(`\n记录 ${idx + 1}:`);
        console.log(`  matchId: ${record.matchId}`);
        console.log(`  winnerId: ${record.winnerId}`);
        console.log(`  loserId: ${record.loserId}`);
        console.log(`  winnerScore: ${record.winnerScore}`);
        console.log(`  loserScore: ${record.loserScore}`);
        console.log(`  winnerPoints: ${record.winnerPoints}`);
        console.log(`  loserPoints: ${record.loserPoints}`);
        console.log(`  createdAt: ${record.createdAt}`);
      });
    } else {
      console.log('❌ match-results 集合为空，没有比赛记录！');
      console.log('\n可能原因：');
      console.log('1. 结算时 submitResult 云函数未成功执行');
      console.log('2. 球局状态不是 playing，导致结算被拒绝');
      console.log('3. 结算过程中发生错误');
    }

    // 2. 查询 matches 集合中状态为 completed 的记录
    console.log('\n\n【步骤2】查询已完成（completed）的球局...');
    const completedMatches = await db.collection('matches')
      .where({ status: 'completed' })
      .orderBy('matchTime', 'desc')
      .limit(10)
      .get();
    
    console.log(`总共找到 ${completedMatches.data.length} 个已完成的球局`);
    if (completedMatches.data.length > 0) {
      console.log('\n最近的 3 个已完成球局：');
      completedMatches.data.slice(0, 3).forEach((match, idx) => {
        console.log(`\n球局 ${idx + 1}:`);
        console.log(`  _id: ${match._id}`);
        console.log(`  status: ${match.status}`);
        console.log(`  venueName: ${match.venueName}`);
        console.log(`  players: ${JSON.stringify(match.players.map(p => p.userId))}`);
        console.log(`  result: ${JSON.stringify(match.result)}`);
      });
    } else {
      console.log('❌ 没有找到已完成的球局');
    }

    // 3. 查询 users 集合，检查用户统计数据
    console.log('\n\n【步骤3】查询用户统计数据...');
    const allUsers = await db.collection('users')
      .limit(10)
      .get();
    
    console.log(`总共找到 ${allUsers.data.length} 个用户`);
    allUsers.data.forEach((user, idx) => {
      console.log(`\n用户 ${idx + 1}:`);
      console.log(`  userId: ${user.userId}`);
      console.log(`  nickName: ${user.nickName || '未设置'}`);
      console.log(`  totalMatches: ${user.totalMatches || 0}`);
      console.log(`  winMatches: ${user.winMatches || 0}`);
      console.log(`  totalScore: ${user.totalScore || 0}`);
    });

    // 4. 测试查询语法是否正确
    console.log('\n\n【步骤4】测试 _.or() 查询语法...');
    if (allResults.data.length > 0) {
      // 使用第一条记录的 winnerId 测试
      const testWinnerId = allResults.data[0].winnerId;
      console.log(`测试查询 winnerId = ${testWinnerId} 的记录...`);
      
      const testQuery = await db.collection('match-results')
        .where(_.or([{ winnerId: testWinnerId }, { loserId: testWinnerId }]))
        .get();
      
      console.log(`查询到 ${testQuery.data.length} 条记录`);
      if (testQuery.data.length > 0) {
        console.log('✅ _.or() 查询语法工作正常');
      } else {
        console.log('❌ _.or() 查询语法可能有问题');
      }
    } else {
      console.log('⚠️ 没有数据可供测试');
    }

    console.log('\n========== 测试完成 ==========');

  } catch (error) {
    console.error('测试过程中出错:', error);
  }
}

testMatchRecords();
