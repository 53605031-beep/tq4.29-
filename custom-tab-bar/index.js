const TAB_LIST = [
  { pagePath: "/pages/home/home", text: "约局" },
  { pagePath: "/pages/discover/discover", text: "发现" },
  { pagePath: "/pages/benefits/benefits", text: "福利站" },
  { pagePath: "/pages/profile/profile", text: "我的" }
];

Component({
  data: {
    selected: 0
  },

  lifetimes: {
    attached() {
      this._updateSelected();
    }
  },

  pageLifetimes: {
    show() {
      this._updateSelected();
    }
  },

  methods: {
    _updateSelected() {
      setTimeout(() => {
        const pages = getCurrentPages();
        const currentPage = pages[pages.length - 1];
        if (!currentPage) return;
        const route = currentPage.route;
        const tabIndex = TAB_LIST.findIndex(
          (tab) => tab.pagePath === `/${route}`
        );
        this.setData({ selected: tabIndex !== -1 ? tabIndex : 0 });
      }, 0);
    },

    onSwitch(e) {
      const index = Number(e.currentTarget.dataset.index);
      if (index === this.data.selected) return;
      wx.switchTab({
        url: TAB_LIST[index].pagePath,
        fail: function (err) {
          console.error("[TabBar] switchTab fail:", err);
        }
      });
    }
  }
});
