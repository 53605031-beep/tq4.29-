Component({
  properties: {
    show: {
      type: Boolean,
      value: false
    },
    player: {
      type: Object,
      value: null
    }
  },

  methods: {
    stopPropagation() {},

    onMaskTap() {
      this.triggerEvent('close');
    },

    onCloseTap() {
      this.triggerEvent('close');
    },

    onAvatarError() {
      this.setData({
        'player.avatar': '/images/avatar-placeholder-1.svg'
      });
    }
  }
});