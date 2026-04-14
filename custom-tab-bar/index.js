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
      const pages = getCurrentPages();
      if (!pages.length) return;
      
      const currentPage = pages[pages.length - 1];
      if (!currentPage) return;
      
      // 获取当前页面路径，确保格式一致
      let route = currentPage.route || currentPage.__route__ || '';
      
      // 确保路径以 / 开头
      if (!route.startsWith('/')) {
        route = '/' + route;
      }
      
      // 精确匹配
      const tabIndex = TAB_LIST.findIndex(
        (tab) => tab.pagePath === route
      );
      
      // 如果匹配成功则更新，否则保持当前状态
      if (tabIndex !== -1 && tabIndex !== this.data.selected) {
        this.setData({ selected: tabIndex });
      }
    },

    onSwitch(e) {
      const index = Number(e.currentTarget.dataset.index);
      if (index === this.data.selected) return;
      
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
