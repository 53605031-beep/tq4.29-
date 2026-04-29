const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const db = cloud.database();

exports.main = async (event, context) => {
  try {
    // 创建测试商品
    const testProducts = [
      {
        productId: `product_test_1`,
        venueId: 'venue_001',
        name: '专业碳纤维球杆',
        category: '球杆',
        mintBeanPrice: 2400,
        price: 2400,
        stock: 10,
        description: '轻量化设计，进攻利器',
        photoUrls: ['/images/product-cue.svg'],
        status: 'approved',
        reviewStatus: 'approved',
        reviewNote: '',
        inStock: true,
        deleted: false,
        hot: true,
        limited: false,
        title: '专业碳纤维球杆',
        desc: '轻量化设计，进攻利器',
        image: '/images/product-cue.svg',
        canExchange: true,
        createdAt: db.serverDate(),
        updatedAt: db.serverDate()
      },
      {
        productId: `product_test_2`,
        venueId: 'venue_001',
        name: '专业台球手套',
        category: '配件',
        mintBeanPrice: 380,
        price: 380,
        stock: 50,
        description: '防滑耐磨，精准控杆',
        photoUrls: ['/images/product-glove.svg'],
        status: 'approved',
        reviewStatus: 'approved',
        reviewNote: '',
        inStock: true,
        deleted: false,
        hot: false,
        limited: false,
        title: '专业台球手套',
        desc: '防滑耐磨，精准控杆',
        image: '/images/product-glove.svg',
        canExchange: true,
        createdAt: db.serverDate(),
        updatedAt: db.serverDate()
      },
      {
        productId: `product_test_3`,
        venueId: 'venue_001',
        name: '赛事级巧克粉套装',
        category: '配件',
        mintBeanPrice: 120,
        price: 120,
        stock: 100,
        description: '高摩擦力，持久耐用',
        photoUrls: ['/images/product-chalk.svg'],
        status: 'approved',
        reviewStatus: 'approved',
        reviewNote: '',
        inStock: true,
        deleted: false,
        hot: false,
        limited: false,
        title: '赛事级巧克粉套装',
        desc: '高摩擦力，持久耐用',
        image: '/images/product-chalk.svg',
        canExchange: true,
        createdAt: db.serverDate(),
        updatedAt: db.serverDate()
      },
      {
        productId: `product_test_4`,
        venueId: 'venue_001',
        name: '运动速干毛巾',
        category: '配件',
        mintBeanPrice: 260,
        price: 260,
        stock: 30,
        description: '吸水速干，便携收纳',
        photoUrls: ['/images/product-towel.svg'],
        status: 'approved',
        reviewStatus: 'approved',
        reviewNote: '',
        inStock: true,
        deleted: false,
        hot: false,
        limited: false,
        title: '运动速干毛巾',
        desc: '吸水速干，便携收纳',
        image: '/images/product-towel.svg',
        canExchange: true,
        createdAt: db.serverDate(),
        updatedAt: db.serverDate()
      },
      {
        productId: `product_test_5`,
        venueId: 'venue_001',
        name: '约球联名限定款球杆包',
        category: '限定',
        mintBeanPrice: 4800,
        price: 4800,
        stock: 5,
        description: '限量发售，独家设计',
        photoUrls: ['/images/product-cue-bag.svg'],
        status: 'approved',
        reviewStatus: 'approved',
        reviewNote: '',
        inStock: true,
        deleted: false,
        hot: false,
        limited: true,
        tag: 'LIMITED EDITION',
        title: '约球联名限定款球杆包',
        desc: '限量发售，独家设计',
        image: '/images/product-cue-bag.svg',
        canExchange: false,
        createdAt: db.serverDate(),
        updatedAt: db.serverDate()
      }
    ];

    // 创建测试相框
    const testFrames = [
      {
        frameId: 'frame_test_1',
        name: '冠军荣耀框',
        type: '相框/头像框',
        image: '/images/frame-champion.svg',
        price: 1200,
        stock: 5,
        description: '冠军专属头像框',
        createdAt: db.serverDate(),
        updatedAt: db.serverDate()
      },
      {
        frameId: 'frame_test_2',
        name: '星辰大海框',
        type: '相框/头像框',
        image: '/images/frame-stars.svg',
        price: 800,
        stock: 8,
        description: '星辰大海，征途漫漫',
        createdAt: db.serverDate(),
        updatedAt: db.serverDate()
      },
      {
        frameId: 'frame_test_3',
        name: '约球专属框',
        type: '相框/头像框',
        image: '/images/frame-exclusive.svg',
        price: 600,
        stock: 0,
        description: '约球专属头像装饰',
        createdAt: db.serverDate(),
        updatedAt: db.serverDate()
      },
      {
        frameId: 'frame_test_4',
        name: '经典复古框',
        type: '相框/头像框',
        image: '/images/frame-retro.svg',
        price: 500,
        stock: 100,
        description: '复古风格头像框',
        createdAt: db.serverDate(),
        updatedAt: db.serverDate()
      }
    ];

    // 清空现有测试数据
    const testProductIds = ['product_test_1', 'product_test_2', 'product_test_3', 'product_test_4', 'product_test_5'];
    const testFrameIds = ['frame_test_1', 'frame_test_2', 'frame_test_3', 'frame_test_4'];

    for (const id of testProductIds) {
      try {
        await db.collection('benefits-products').where({ productId: id }).remove();
      } catch (e) { /* ignore */ }
    }

    for (const id of testFrameIds) {
      try {
        await db.collection('benefits-frames').where({ frameId: id }).remove();
      } catch (e) { /* ignore */ }
    }

    // 插入测试数据
    for (const product of testProducts) {
      await db.collection('benefits-products').add({ data: product });
    }

    for (const frame of testFrames) {
      await db.collection('benefits-frames').add({ data: frame });
    }

    return {
      success: true,
      message: `已创建 ${testProducts.length} 个测试商品和 ${testFrames.length} 个测试相框`
    };

  } catch (e) {
    console.error('initTestData error:', e);
    return { success: false, error: e.message };
  }
};
