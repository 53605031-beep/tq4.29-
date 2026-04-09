/**
 * 约局相关接口封装（当前为本地模拟数据，上线后替换为真实请求）
 */
const MOCK_NEARBY_LIST = [
  {
    id: "1",
    tagPrimary: { text: "活跃中", type: "tertiary" },
    tagSecondary: { text: "招募中", type: "green" },
    distanceText: "1.2km · 距离最近",
    title: "乐动·奥森羽毛球中心",
    timeText: "19:00 - 21:00",
    needText: "缺2人",
    totalSlots: 8
  },
  {
    id: "2",
    tagPrimary: { text: "热门局", type: "hot" },
    tagSecondary: { text: "进行中", type: "orange" },
    distanceText: "3.5km · 绝佳口碑",
    title: "王者台球俱乐部（国贸店）",
    timeText: "20:30 - 23:00",
    needText: "缺1人",
    totalSlots: 4
  },
  {
    id: "3",
    tagPrimary: { text: "常规局", type: "regular" },
    tagSecondary: { text: "招募中", type: "green" },
    distanceText: "0.8km · 步行可达",
    title: "静安网球中心·5号场",
    timeText: "明天 10:00",
    needText: "缺3人",
    totalSlots: 4
  }
];

/**
 * 获取附近约局列表（模拟异步）
 * @returns {Promise<Array>}
 */
function fetchNearbyGames() {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(MOCK_NEARBY_LIST);
    }, 200);
  });
}

module.exports = {
  fetchNearbyGames
};
