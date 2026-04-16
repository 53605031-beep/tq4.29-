/**
 * 勋章展示组件
 * 用于展示用户获得的各种勋章
 * 
 * Properties:
 * - medals: Array 勋章列表 [{id, name, icon, rarity, description}]
 * - compact: Boolean 紧凑模式（横排一行）
 * - size: String 尺寸 'small' | 'normal' | 'large'
 */

Component({
  properties: {
    medals: {
      type: Array,
      value: []
    },
    compact: {
      type: Boolean,
      value: false
    },
    size: {
      type: String,
      value: 'normal'
    }
  },

  data: {
    displayMedals: []
  },

  observers: {
    'medals': function(medals) {
      this.processMedals(medals);
    }
  },

  lifetimes: {
    attached() {
      this.processMedals(this.data.medals);
    }
  },

  methods: {
    processMedals(medals) {
      if (!medals || medals.length === 0) {
        this.setData({ displayMedals: [] });
        return;
      }

      const defaultMedals = [
        { id: 'first-win', name: '首战中奖', icon: '/images/icons/icon-medal-gold.svg', rarity: 'legendary' },
        { id: 'ten-draws', name: '十次抽取', icon: '/images/icons/icon-medal-blue.svg', rarity: 'rare' },
        { id: 'lucky-star', name: '幸运之星', icon: '/images/icons/icon-star-primary.svg', rarity: 'epic' },
        { id: 'active-player', name: '活跃玩家', icon: '/images/icons/icon-verified-user.svg', rarity: 'common' }
      ];

      const displayMedals = medals.length > 0 ? medals : defaultMedals;
      this.setData({ displayMedals });
    },

    onMedalTap(e) {
      const medal = e.currentTarget.dataset.medal;
      this.triggerEvent('medalTap', { medal });
    },

    getMedalClass(rarity) {
      const rarityMap = {
        legendary: 'legendary',
        epic: 'epic',
        rare: 'rare',
        common: 'common'
      };
      return rarityMap[rarity] || 'common';
    }
  }
});
