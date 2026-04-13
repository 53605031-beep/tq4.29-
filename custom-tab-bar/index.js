const TAB_LIST = [
  { pagePath: "/pages/home/home", text: "约局" },
  { pagePath: "/pages/benefits/benefits", text: "福利站" },
  { pagePath: "/pages/profile/profile", text: "我的" }
];

Component({
  data: {
    selected: 0,
    isReady: false
  },

  lifetimes: {
    attached() {
      this._updateSelected();
      this.setData({ isReady: true });
    }
  },

  pageLifetimes: {
    show() {
      setTimeout(() => {
        this._updateSelected();
      }, 50);
    }
  },

  methods: {
    _updateSelected() {
      if (!this.data.isReady) return;
      const pages = getCurrentPages();
      const currentPage = pages[pages.length - 1];
      if (!currentPage) return;
      const route = currentPage.route || '';
      const tabIndex = TAB_LIST.findIndex(
        (tab) => tab.pagePath === `/${route}`
      );
      if (tabIndex !== -1 && tabIndex !== this.data.selected) {
        this.setData({ selected: tabIndex });
      }
    },

    onSwitch(e) {
      const index = Number(e.currentTarget.dataset.index);
      this.setData({ selected: index });
      wx.switchTab({
        url: TAB_LIST[index].pagePath,
        fail: function (err) {
          console.error("[TabBar] switchTab fail:", err);
        }
      });
    }
  }
});
