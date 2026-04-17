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
    capacityLine: ""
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
      const capacityLine =
        total !== "" ? `${val.needText || ""} / ${total}` : val.needText || "";
      this.setData({ timeLine1, timeLine2, capacityLine });
    }
  },
  methods: {
    onCardTap() {
      const id = this.data.item?.id;
      if (id) {
        this.triggerEvent("cardtap", { id });
      }
    },
    onJoinTap() {
      const id = this.data.item?.id;
      if (id) {
        this.triggerEvent("jointap", { id });
      }
    }
  }
});
