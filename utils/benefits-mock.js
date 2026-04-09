/**
 * 福利站静态展示数据（与参考 HTML 一致）
 * 商品图为外链，需在小程序后台配置 downloadFile 合法域名：lh3.googleusercontent.com
 */
const AVATAR_URL =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuA6P3xx_ZBlWBAGppSON-uZ1E27Inr9mhq_oY14tV2aY2YEPs88cgfExR6PrSZEAEJ92XHTQb6XGf-vb5qcAd-3kJ3KRYT9wW5eokcgDP8Y6_-KEOdYEuz4WOm-Fa0WEFFSBwRgertDn8vw_5Lk9NAR9Wy1YJewYPuOvgAkxT-uNnnOpu8CAwoYn1ZncJV1sOOMuu1EaJ2MEpWRU_CMfqvmwDg1rScuI9afK-nzoi3UmTLAyrWvC83_fJ5C-cL12roqhYZJJR_ntiOB";

const IMG_BADMINTON =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuCnrT237v0BkL2qqsI7KswFRgkyFXhAEnc9VF7bJKvTi1p83IbL44m1lneGJiwnJ7xs5dzg-W47xQk-aUuUQLCORSw8JKSm-8PyTHZRdJbnmZ5ng_Gx3nQeOEohBur1PpS6tP4MO1TmL88ENLWNW3xwYv2jMeBVRr3jr3oA6yX5WIPliJh3MrWPO3DjP1qPv7jmC59Bg4Lrv0l-vTf0jONnTVu8dE8WUVithCOMW8cVwBDE9if1kijtJuUuoGncEvdKwjn7JrIBrl_k";

const IMG_YOGA =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuC84EYwcysthKrr-9PR81ukU6eKMh6bFiMcEmDDKNtrdeDKxiLF2PVk-Mmu8HVlxCf2KOVaPzErjGjRJyGLu8MSvLOXdX97PkbAA1LZ1IOtxg45kDI5Wauzn9AxUO1hLs39DnIdVMvjvFbdr0_sNTsqtvc0xVTzxAImZmkUSIhyg7SfGkG7RFe3SS-ZhAce4nUCadeHY5TiPoDJgWvWMeVWYdX6RKsvT_ntmhFaUcvSvgUhcmlSo_rZNGeQiArRWUvLqQeWOZtZFwsN";

const IMG_HOODIE =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuCkjOv8dd0QQwYSytkNRH9mCqNkMO_b47NKqAhwno-NJOHP3FxRd_tMgu7nau3UJHMBMQD3oi9gDdJKrgnKTPBwD4MOrMybFPtlUAo3q4k0kU92_njMaAqh529sm8ZXqRvV_hVOqgI-Zl7074qf-R_SOnnvQcpQ3K2DsfDjN13OSmYyv6NmhiC5I0nxLmsZtvg8wAAoBcmvm_2s88IKlrdEIibEvFJIrAkQJ3TmYGa-CmvfgPimW6299_8wq8b6Ena8Uw7oxRAn1oR6";

const IMG_BOTTLE =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuCCLiufqebmbv2otuJUgyNhhIbyeXwXbM7wNLhfzlTnWytj9l8W1_wXNGJtVIe2cia_AO87wM6xqgXQpTSXAea1Vpo1bJJl7njkzF8YVRKXIueFUZAJqsKVGwDiV6asv1-knFrABe9ZNjAQCB8xDCaxuO1ufrAeroj2zQDiuQJBLn56yoezdOPyt4cFjIaBKEiTQ8kdSEsH29RLKjGzKqyUMRnmGxyG7Yj3La47luQVVIDSAoigTWFn3AaiRu41KnxNMG_QfX592J7H";

const IMG_SOCCER =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuB4s7nK7U4tmV4BNlP7PyLVxokj6aEJwdKoSFLBquERmNe-kbnZhe_9Qbj0KaIOLcygAialuyjhQGWpswu65D2D8foAfhrKOi6siLCTEMFkF-ZMeK7Zzh7MLPlf9al4kNZ5ce9dWc_15RwIpSt0qOpL5nsWNB7AHJZDNSyIySU-gkhvfaMNHz2iOoHisyUi5HsXUc9CuJV0mdFILv33L9mdWwlT945CCYx5u8oPcw0oEw5hVskobqaQNeWUGmJ2MCkKTB1FPCl9kZzu";

const categories = [
  { id: "all", label: "全部商品" },
  { id: "gift", label: "周边礼品" },
  { id: "course", label: "兴趣课程" },
  { id: "sale", label: "限时折扣" }
];

const layoutRows = [
  {
    id: "row1",
    type: "pair",
    items: [
      {
        id: "p1",
        image: IMG_BADMINTON,
        hot: true,
        title: "专业碳纤维羽毛球拍",
        desc: "轻量化设计，进攻利器",
        points: "2,400"
      },
      {
        id: "p2",
        image: IMG_YOGA,
        hot: false,
        title: "冥想瑜伽进阶课程",
        desc: "名师授课，身心合一",
        points: "1,200"
      }
    ]
  },
  {
    id: "row2",
    type: "featured",
    item: {
      id: "p3",
      image: IMG_HOODIE,
      tag: "LIMITED EDITION",
      title: "限定款运动连帽衫",
      desc: "约球联名款，独家发售",
      points: "4,800"
    }
  },
  {
    id: "row3",
    type: "pair",
    items: [
      {
        id: "p4",
        image: IMG_BOTTLE,
        hot: false,
        title: "智能运动恒温水壶",
        desc: "精准控温，长效保温",
        points: "850"
      },
      {
        id: "p5",
        image: IMG_SOCCER,
        hot: false,
        title: "耐磨赛事级足球",
        desc: "专业脚感，动力十足",
        points: "1,580"
      }
    ]
  }
];

module.exports = {
  AVATAR_URL,
  categories,
  layoutRows
};
