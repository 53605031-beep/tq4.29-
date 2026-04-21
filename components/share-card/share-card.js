Component({
  properties: {
    dateText: { type: String, value: "今日" },
    timeText: { type: String, value: "19:30" },
    formatText: { type: String, value: "赛制：中式8球 抢7局" },
    venueName: { type: String, value: "青石桌球俱乐部（CBD旗舰店）" },
    playersText: { type: String, value: "已报 3/4 人 (缺1人)" },
    showBallDeco: { type: Boolean, value: true },
    showCueDeco: { type: Boolean, value: true },
    cardWidth: { type: Number, value: 520 },
    borderRadius: { type: Number, value: 48 },
    cardRadius: { type: Number, value: 32 }
  }
});
