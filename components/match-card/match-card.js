Component({
  properties: {
    item: {
      type: Object,
      value: {}
    }
  },
  data: {
    timeLine1: "",
    timeLine2: "",
    capacityLine: "",
    isJoined: false,
    isHost: false,
    isPlaying: false,
    isFull: false,
    tagType: "tertiary",  // 标签类型
    tagText: "招募中",      // 标签文字
    payTypeTag: "",   // 付费方式标签
    formatTag: ""     // 赛制标签
  },
  observers: {
    item(val) {
      if (!val || typeof val !== "object") {
        return;
      }
      const timeText = val.timeText || "";
      let timeLine1 = timeText;
      let timeLine2 = "";
      const byDashSpace = timeText.split(/\s-\s/).map((s) => s.trim());
      if (byDashSpace.length === 2) {
        timeLine1 = byDashSpace[0];
        timeLine2 = byDashSpace[1];
      } else {
        const dash = timeText.indexOf("-");
        if (dash > 0 && dash < timeText.length - 1) {
          timeLine1 = timeText.slice(0, dash).trim();
          timeLine2 = timeText.slice(dash + 1).trim();
        } else {
          const sp = timeText.indexOf(" ");
          if (sp > 0) {
            timeLine1 = timeText.slice(0, sp);
            timeLine2 = timeText.slice(sp + 1).trim();
          }
        }
      }
      const total =
        val.totalSlots !== undefined && val.totalSlots !== null
          ? val.totalSlots
          : "";
      const isJoined = val.isJoined || false;
      const isHost = val.isHost || false;
      const isPlaying = val.status === 'waiting' || val.status === 'playing' || val.status === 'ongoing';
      const isRecruiting = val.status === 'recruiting';
      const isFull = val.isFull || false;

      const capacityLine = isFull 
        ? '已满员'
        : (total !== "" ? `${val.needText || ""} / ${total}` : val.needText || "");

      // 处理标签（优先级：已加入 > 进行中 > 已满员 > 招募中）
      let tagType = "tertiary";
      let tagText = "招募中";
      if (isJoined) {
        tagType = "green";
        tagText = "已加入";
      } else if (isPlaying) {
        tagType = "hot";
        tagText = "进行中";
      } else if (isFull && !isJoined) {
        tagType = "default";
        tagText = "已满员";
      } else if (isHost) {
        tagType = "yellow";
        tagText = "我发起";
      }

      // 处理付费方式和赛制标签
      const payTypeMap = {
        'loser_pays': '负方付费',
        'aa': 'AA制',
        'host': '我请客'
      };
      const payTypeTag = payTypeMap[val.payType] || 'AA制';
      const formatTag = `抢${val.gameFormat || 5}局`;

      this.setData({
        timeLine1,
        timeLine2,
        capacityLine,
        isJoined,
        isHost,
        isPlaying,
        isFull,
        tagType,
        tagText,
        payTypeTag,
        formatTag
      });
    }
  },
  methods: {
    onCardTap() {
      const { isFull, isJoined } = this.data;

      if (isFull && !isJoined) {
        wx.showToast({ title: '球局已满员', icon: 'none' });
        return;
      }

      const id = this.data.item?.id;
      if (id) {
        this.triggerEvent("cardtap", { id });
      }
    },
    onJoinTap() {
      const id = this.data.item?.id;

      if (id) {
        // 统一触发导航事件
        this.triggerEvent("navtap", {
          address: this.data.item.address || '',
          location: this.data.item.location || null,
          matchId: id
        });
      }
    }
  }
});
