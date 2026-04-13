/**
 * 入口卡片组件
 * 支持两种样式：card(方形) 和 banner(横条)
 */
Component({
  properties: {
    // 入口标题
    title: {
      type: String,
      value: ''
    },
    // 入口描述
    desc: {
      type: String,
      value: ''
    },
    // 图标路径
    icon: {
      type: String,
      value: ''
    },
    // 样式类型：card | banner
    type: {
      type: String,
      value: 'card'
    },
    // 主题色：amber | blue | red | emerald
    theme: {
      type: String,
      value: 'blue'
    }
  },

  methods: {
    onTap() {
      this.triggerEvent('tap');
    }
  }
});
