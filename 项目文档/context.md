# 项目地图

> 帮助 AI Agent 快速理解项目结构、业务流程和页面关系

---

## 一、项目概述

**项目类型**：微信小程序 - 赛事/社交平台
**核心功能**：组织球类运动赛事、商家入驻、商品管理、社交互动、个人积分系统

---

## 二、TabBar 导航结构（3个主入口）

```
├── 🏠 首页 (home)
│   ├── 发起赛事
│   ├── 浏览赛事
│   └── 加入赛事
├── 🔍 发现 (discover)
│   ├── 搜索好友
│   ├── 附近活动
│   └── 福利站入口（点击跳转）
└── 👤 我的 (profile)
    ├── 个人中心（Bento 风格卡片）
    ├── 赛事记录
    ├── 信用中心
    ├── 编辑个人信息（弹窗）
    └── 商家入驻入口
```

> **注意**：福利站（benefits）已于 2026-04-19 从底部导航栏移除，变为普通页面，入口保留在发现页。TabBar 首页文案于 2026-04-23 从"约局"改为"赛事信息"。

---

## 三、业务模块地图

### 3.1 赛事模块（核心功能）

```
赛事发起 → 场馆选择 → 发布比赛 → 发布成功
                ↓
           等待匹配 → 加入比赛 → 比赛详情
                ↓
           比赛记录 ← 结算
```

**页面清单**：
| 页面 | 路径 | 功能说明 |
|------|------|----------|
| `home` | 首页（赛事信息） | 赛事主入口，展示赛事列表 |
| `post-game` | 发布比赛 | 创建新的赛事活动 |
| `post-success` | 发布成功 | 发布后的成功页面 |
| `venue-select` | 选择场馆 | 选择比赛场馆 |
| `match-waiting` | 等待比赛 | 匹配等待页面 |
| `join-match-detail` | 比赛详情 | 查看/加入比赛详情 |
| `match-record` | 比赛记录 | 查看历史赛事记录 |
| `settlement` | 结算 | 比赛费用结算 |

### 3.2 比赛类型

```
├── 人人赛 (everyone-match)
├── 每日赛 (daily-game)
└── 天梯赛 (ladder-rank)
```

### 3.3 社交模块

```
搜索好友 (search-friends) ←→ 聊天对话框 (chat-dialog)
```

### 3.4 商家模块

```
商家入驻 (merchant-entry) → 商家工作台 (merchant-dashboard)
                                    ↓
                          商品管理 (product-add / product-edit)
                          场馆管理 (add-venue)
                          结算中心 (settlement)
```

**页面清单**：
| 页面 | 路径 | 功能说明 |
|------|------|----------|
| `merchant-entry` | 商家入驻 | 商家入驻申请 |
| `merchant-dashboard` | 商家工作台 | 商家后台管理 |
| `product-add` | 添加商品 | 新增商品 |
| `product-edit` | 编辑商品 | 修改商品信息 |
| `add-venue` | 添加场馆 | 新增场馆 |
| `settlement` | 结算中心 | 商家收益结算 |

### 3.5 管理模块

```
管理员工作台 (admin-dashboard) → 申请列表 → 申请详情
```

**页面清单**：
| 页面 | 路径 | 功能说明 |
|------|------|----------|
| `admin-dashboard` | 管理员工作台 | 管理后台首页 |
| `application-list` | 申请列表 | 商家入驻申请列表 |
| `application-detail` | 申请详情 | 单个申请详情 |

### 3.6 福利模块

```
福利社 (benefits) ← 发现页入口
    ├── 实物礼品（商家商品 products 集合）
    ├── 特权权益（全局商品 global-products 集合）
    └── 薄荷豆兑换（exchangeProduct 云函数）

抽奖：`pages/new-tu/new-tu`（发现页「击打楚秉杰」；原 `pages/lottery` 已移除）
```

**页面清单**：
| 页面 | 路径 | 功能说明 |
|------|------|----------|
| `benefits` | 福利社 | 薄荷豆兑换商品/特权 |
| `new-tu` | 击打楚秉杰 | 每日抽奖小游戏 |

### 3.8 全局特权权益模块

```
管理员后台 (admin-dashboard) → 发布特权权益 (privilege-add)
                                    ↓
                          global-products 集合（全局共享）
                                    ↓
                          福利社特权权益 TAB 展示
```

**页面清单**：
| 页面 | 路径 | 功能说明 |
|------|------|----------|
| `privilege-add` | 发布特权权益 | 长安管理员发布全局特权 |

### 3.7 其他功能

| 页面 | 路径 | 功能说明 |
|------|------|----------|
| `credit-center` | 信用中心 | 用户信用评分 |
| `notification-list` | 通知列表 | 系统通知 |
| `ladder-rank` | 天梯排名 | 天梯赛排行榜 |

---

## 四、页面跳转关系图

```
┌─────────────────────────────────────────────────────────┐
│                      TabBar 页面                        │
├─────────┬─────────┬─────────┬─────────────────────────┤
│  首页    │  发现   │  福利站  │      我的                │
└────┬────┴────┬────┴────┬────┴─────────┬───────────────┘
     │         │         │              │
     ↓         ↓         ↓              ↓
  发布比赛   搜索好友    抽奖          约局记录
     │         │                    商家入驻
     ↓         ↓                        ↓
  选择场馆   聊天                       商家工作台
     │         │                        ↓
     ↓         ↓                   商品管理/场馆管理
  发布成功                                 ↓
     │                              结算
     ↓
  等待匹配
     │
     ├──────────┬───────────┬─────────┐
     ↓          ↓           ↓         ↓
  人人赛     每日赛      天梯赛    比赛详情
                                ↓
                            比赛记录
```

---

## 五、公共组件清单

| 组件 | 路径 | 用途 |
|------|------|------|
| `match-card` | 比赛卡片 | 展示约局信息 |
| `entry-card` | 入驻卡片 | 商家入驻信息 |
| `notification-bar` | 通知栏 | 系统通知展示 |
| `medal-display` | 勋章展示 | 用户成就展示 |

---

## 六、技术注意事项

- **UI 框架**：原生小程序 + 自定义 tabBar
- **状态管理**：`this.setData` 更新数据
- **接口规范**：统一放在 `/apis` 目录
- **样式单位**：使用 `rpx` 适配

---

## 七、云函数开发注意事项

### 7.1 数据库查询规范

**数组字段查询**：必须使用 `elemMatch`

```javascript
// ❌ 错误写法
db.collection('matches').where({
  'players.userId': OPENID  // 查询数组内字段的方式不正确
})

// ✅ 正确写法
db.collection('matches').where({
  players: db.command.elemMatch({
    userId: OPENID
  })
})
```

### 7.2 集合索引要求

`matches` 集合必须添加索引：
- `players.userId`（数组索引）
- `status`（普通索引）

### 7.3 球局导航功能改造（方案A）

**背景**：所有球房必须带有经纬度信息，确保导航功能100%准确跳转到球房位置。

**数据流转链路**：
```
场馆创建 → venues.location (含经纬度)
  → 商户入驻/添加球房 → 强制 wx.chooseLocation() 地图选点
  → 发布球局 → 选择球房时传递 location
  → createMatch 云函数 → 存储 venueLocation
  → matches.venueLocation
  → matchList/matchDetail 云函数 → 返回 location
  → 前端导航 → wx.openLocation({ latitude, longitude })
```

**强制地图选点场景**：
1. **商户入驻页（merchant-entry）**：名称和地址字段改为 `disabled`，必须通过定位图标选择
2. **添加球房页（add-venue）**：已有强制地图选点

**关键云函数修改**：
- `venueList`：返回场馆列表时增加 `location` 字段
- `submitMerchantApplication`：接收并存储 `location`，增加经纬度校验
- `approveVenue`：审核通过创建 venues 时传入 `location`
- `createMatch`：接收并存储 `venueLocation`
- `matchList`：返回数据时增加 `location`（优先取 `venueLocation`，兼容旧数据）
- `matchDetail`：返回数据时增加 `location`
- `myMatch`：新增 `getHostedRecruiting` 动作，精确查询用户发起的招募中球局

### 7.4 商家身份验证机制

**统一使用 `merchantVenueId` 验证商家权限**

商家入驻审核通过后，系统会：
1. 在 `venues` 集合创建球房记录
2. 在 `users` 集合更新用户：`isMerchant: true`, `merchantVenueId: venueId`

所有需要验证商家身份的接口，应通过用户信息中的 `merchantVenueId` 进行验证，而非通过 `applicantId` 匹配：

```javascript
// ✅ 正确方式：通过 merchantVenueId 验证
const userRes = await db.collection('users').where({ userId: OPENID }).limit(1).get();
if (!userRes.data[0].merchantVenueId || userRes.data[0].merchantVenueId !== venueId) {
  return { success: false, error: '无权操作' };
}
```

**已改造的云函数**：
- `manageVenue` (getMyVenue)
- `manageProduct` (handleAdd / handleUpdate / handleList / handleGet / handleDelete)

### 7.5 商品数据统一

**统一使用 `products` 集合存储商家商品数据**

商家新增、管理、福利社展示、商品兑换、管理审核均使用同一个 `products` 集合。

**商品状态流转**：
```
商家新增 → status: 'approved'（自动通过） → 福利社可见
```

**相关云函数**：
- `manageProduct`：商家管理商品（增删改查）
- `getBenefitsData`：福利社数据（查询 `status: 'approved'` 的商品 + 特权权益）
- `exchangeProduct`：商品兑换（事务中扣减库存）
- `adminReviewProduct`：管理员审核商品

### 7.6 全局特权权益

**使用 `global-products` 集合存储长安管理员发布的全局特权权益**

特权权益对所有球房用户可见，与商家商品在福利社中通过 TAB 切换展示。

**相关云函数**：
- `managePrivilege`：管理员管理特权权益（增删改查）
- `getBenefitsData`：返回 `privilegeList` 字段

### 7.7 图片 URL 转换机制

**核心原则：云函数存永久 `cloud://` 标识，前端按需转临时 HTTP URL**

数据库中的图片字段统一存 `cloud://` fileID（永久有效），前端页面渲染时调用 `utils/system.js` 中的 `resolveCloudFileIds` 批量转换为临时 HTTP URL。

**已覆盖页面**：
- `benefits.js`：福利社商品/特权图片
- `merchant-dashboard.js`：商品管理列表图片
- `product-edit.js`：编辑商品页图片预览

**工具函数**：`resolveCloudFileIds(fileIds)` — 批量转换，支持混合输入（cloud:// + http/https），智能识别只转换需要转换的

### 7.8 球局卡片状态判断

**蓝色主卡片三种状态**：
| 场景 | 卡片状态 | 点击跳转 |
|------|----------|----------|
| 我发起的，没人进（recruiting/waiting） | `waiting-host` | 球局详情页 |
| 人满了，已开始（playing） | `ongoing` | 结算页面 |
| 我加入别人的球局（playing） | `ongoing` | 结算页面 |

**判断逻辑**：
1. `fetchOngoingMatch()` → `myMatch` 云函数 `getOngoing` 动作
2. 如果 `hostId === openId` 且 `status in ['recruiting', 'waiting']` → 返回 null（不算进行中）
3. 否则进入 `fetchMyHostedMatch()` → `myMatch` 云函数 `getHostedRecruiting` 动作

### 7.9 云开发环境问题排查

| 问题现象 | 可能原因 | 解决方案 |
|---------|---------|---------|
| timeout 超时 | 查询无索引、集合不存在、环境配额用完 | 添加索引、检查集合、重启开发者工具 |
| 云开发按钮无响应 | 环境异常、缓存问题 | 重启工具、清除缓存、重新登录 |
| 接口调用失败 | 环境 ID 不匹配、权限问题 | 检查 `project.config.json` 配置 |

### 7.10 临时绕过方案

当云函数不可用时，可使用本地数据临时测试：

```javascript
// 临时跳过云函数调用
const res = { success: true, data: { matchId: 'test123' } };
wx.showToast({ title: "发布成功（本地测试）", icon: "success" });
```
