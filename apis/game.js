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
 * 模拟用户当前进行中的球局数据
 * status: waiting(等待加入) | playing(进行中) | null(无进行中球局)
 */
const MOCK_ONGOING_MATCH = {
  id: "M20260412001",
  status: "playing",
  venue: "水晶宫台球俱乐部",
  playerA: {
    name: "张三",
    avatar: "/images/avatar-placeholder-1.svg"
  },
  playerB: {
    name: "李四",
    avatar: "/images/avatar-placeholder-2.svg"
  }
};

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

/**
 * 获取当前用户进行中的球局
 * @returns {Promise<Object|null>} 返回球局数据或null(无进行中球局)
 */
function fetchOngoingMatch() {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(null);
    }, 300);
  });
}

module.exports = {
  fetchNearbyGames,
  fetchOngoingMatch
};
