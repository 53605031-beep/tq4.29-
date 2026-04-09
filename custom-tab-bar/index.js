const TAB_LIST = [
  { pagePath: "/pages/home/home", text: "约局" },
  { pagePath: "/pages/benefits/benefits", text: "福利站" },
  { pagePath: "/pages/profile/profile", text: "我的" }
];

Component({
  data: {
    selected: 0
  },

  methods: {
    onSwitch(e) {
      const index = Number(e.currentTarget.dataset.index);
      console.log("[TabBar] onSwitch index=", index);
      if (index === this.data.selected) {
        console.log("[TabBar] same tab, skip");
        return;
      }
      console.log("[TabBar] calling switchTab:", TAB_LIST[index].pagePath);
      wx.switchTab({
        url: TAB_LIST[index].pagePath,
        fail: function (err) {
          console.error("[TabBar] switchTab fail:", err);
        }
      });
    }
  }
});
