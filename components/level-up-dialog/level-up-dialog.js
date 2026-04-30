const MAX_LEVEL = 30;

Component({
  properties: {
    show: {
      type: Boolean,
      value: false
    },
    oldLevel: {
      type: Number,
      value: 1
    },
    newLevel: {
      type: Number,
      value: 1
    },
    oldPoints: {
      type: Number,
      value: 0
    },
    newPoints: {
      type: Number,
      value: 0
    }
  },

  data: {
    levelRange: 'beginner',
    isMaxLevel: false,
    pointsDiff: 0,
    particles: []
  },

  observers: {
    'show, newLevel': function(show, newLevel) {
      if (show && newLevel) {
        this._initParticles();
        this._playSound();
        this._vibrate();
      }
    }
  },

  methods: {
    _getLevelRange(level) {
      if (level <= 10) return 'beginner';
      if (level <= 20) return 'growth';
      return 'sprint';
    },

    _initParticles() {
      const level = this.data.newLevel;
      const levelRange = this._getLevelRange(level);
      const isMaxLevel = level === MAX_LEVEL;

      let particles = [];
      const icons = levelRange === 'beginner' 
        ? ['✨', '⭐', '🌟'] 
        : levelRange === 'growth' 
          ? ['🎉', '🎊', '✨', '⭐'] 
          : ['🎉', '🎊', '🌟', '💫', '✨'];

      const count = isMaxLevel ? 20 : 12;

      for (let i = 0; i < count; i++) {
        particles.push({
          icon: icons[i % icons.length],
          class: `p${i + 1}`,
          delay: `${i * 0.15}s`,
          left: `${Math.random() * 80 + 10}%`,
          top: `${Math.random() * 60 + 20}%`
        });
      }

      this.setData({
        levelRange,
        isMaxLevel,
        pointsDiff: this.data.newPoints - this.data.oldPoints,
        particles
      });
    },

    _playSound() {
      try {
        const audio = wx.createInnerAudioContext();
        audio.src = '/sounds/card-flip.mp3';
        audio.volume = 0.6;
        audio.play();
        
        setTimeout(() => {
          audio.destroy();
        }, 2000);
      } catch (e) {
        console.error('[level-up-dialog] 音效播放失败:', e);
      }
    },

    _vibrate() {
      try {
        if (this.data.newLevel >= 21 || this.data.newLevel === MAX_LEVEL) {
          wx.vibrateLong();
        } else {
          wx.vibrateShort();
        }
      } catch (e) {
        console.error('[level-up-dialog] 震动失败:', e);
      }
    },

    onMaskTap() {
      this.triggerEvent('close');
    },

    onConfirm() {
      this.triggerEvent('close');
    },

    stopPropagation() {}
  }
});