# Bug 追踪文档

> 记录项目中发现的问题和修复状态

---

## 📋 使用说明

| 状态标记 | 含义 |
|---------|------|
| 🆕 | 新发现的 Bug |
| 🔍 | 正在调查中 |
| 🔧 | 正在修复中 |
| ✅ | 已修复，待验证 |
| ✅ | 已验证，问题已解决 |
| ⚠️ | 暂不处理（已知问题） |

---

## 🆕 待处理 Bug

暂无

---

## 🔧 2026-04-23 已修复
### 用户昵称持久化问题
- **问题**：用户选择微信头像/昵称后，切换页面丢失，恢复为旧昵称或"新用户"
- **根因**：
  1. `updateUserInfo` API 传参格式不匹配云函数期望（缺少 `updateData` 包装）
  2. `lotteryDraw` 云函数创建新用户时昵称硬编码为"新用户"
  3. 头像使用本地临时路径，切换页面后失效
- **修复**：
  1. API 传参改为 `{ action: 'update', updateData: { nickName, avatarUrl } }`
  2. `lotteryDraw` 创建用户改为随机昵称"球友XXXX"
  3. 头像先上传云存储，保存云端 URL
  4. `getUserInfo` 云函数：空昵称自动生成随机昵称并写入数据库
- **状态**：✅ 代码已修复，需部署 `userInfo` 和 `lotteryDraw` 云函数

### 头像昵称编辑弹窗问题
- **问题**：
  1. 点击"更换头像"后头像不更新
  2. 点击昵称输入框弹窗消失
- **根因**：
  1. `catchtap` 事件处理不当，弹窗内按钮事件冒泡到遮罩
  2. `<input>` 聚焦时布局变化触发 mask 点击事件
- **修复**：
  1. 弹窗内容区全部加 `catchtap="stopPropagation"` 阻止事件冒泡
  2. 昵称输入框改为居中弹窗（避免被底部 TabBar 遮挡）
  3. 改为点击头像昵称区域打开弹窗，弹窗内完成头像选择和昵称输入，点确定一键保存
- **状态**：✅ 已修复

---

## ✅ 已修复并验证

### 发布详情页添加球房可重复添加
- **发现时间**：2026-04-21
- **修复时间**：2026-04-21
- **严重程度**：🟡 中
- **问题描述**：用户在发布页→选择球房→添加球房的流程中，可以重复添加相同的球房
- **修复内容**：
  1. `pages/add-venue/add-venue.js`：提交前先检查本地缓存的球房列表，通过球房名称或地址匹配判断是否重复，重复时弹出模态框提示用户
  2. `cloudfunctions/addVenue/index.js`：写入数据库前查询 venues 集合是否存在同名球房，存在则直接返回错误
- **需上传云函数**：`addVenue`

### 发布成功页时间默认选中导致按钮可点
- **发现时间**：2026-04-21
- **修复时间**：2026-04-21
- **严重程度**：🟡 中
- **问题描述**：发布详情页开始时间默认选中第一个选项，导致用户未主动选择时间就能点击发布按钮
- **修复内容**：
  1. `pages/post-game/post-game.js`：`selectedTimeIndex` 从 `0` 改为 `-1`，`initTimeOptions` 不再自动选中第一个
  2. `pages/post-game/post-game.wxml`：时间选择器增加占位文字"请选择开始时间"
  3. `pages/post-game/post-game.wxss`：占位文字灰色样式

### 发布详情页时间只能选到 22:00
- **发现时间**：2026-04-21
- **修复时间**：2026-04-21
- **严重程度**：🟡 中
- **问题描述**：台球厅晚上 22:00 以后正是高峰期，很多用户想在深夜打球
- **修复内容**：`pages/post-game/post-game.js` 时间范围从 `22:00` 延长到 `23:45`，全天 00:00-23:45 每 15 分钟一个选项

### 发布成功页分享按钮无效
- **发现时间**：2026-04-21
- **修复时间**：2026-04-21
- **严重程度**：🔴 高
- **问题描述**：点击分享按钮无法调起微信分享面板
- **修复内容**：
  1. `pages/post-success/post-success.wxml`：按钮从 `bindtap="onShare"` 改为 `open-type="share"`
  2. `pages/post-success/post-success.js`：删除无效的 `onShare` 方法，新增 `onShareAppMessage()` 配置分享内容

### 发布成功页分享图替换为球局分享卡
- **完成时间**：2026-04-21
- **涉及文件**：
  - 新建 `components/share-card/` 组件（1:1 还原 UI 截图）
  - `pages/post-success/post-success.{wxml,js,wxss}`：用 share-card 组件替换原有插画
  - `cloudfunctions/matchDetail/index.js`：新增返回 `matchTime`、`sportType`、`maxPlayers` 字段
  - 新建图片资源：`images/share-card-8ball.svg`、`images/share-card-cue.svg`
- **需上传云函数**：`matchDetail`

### 发布成功页提示文案优化
- **完成时间**：2026-04-21
- **修复内容**：提示文案从"快去邀请球友加入吧，人满即可开局！"改为"点击下面分享出去，成功率增加72%"，红色渐变醒目文字，带呼吸缩放动画

### 管理员后台用户启动次数排名取不到数据
- **发现时间**：2026-04-21
- **修复时间**：2026-04-21
- **严重程度**：🔴 高
- **问题描述**：用户启动次数排名列表中，有些用户的启动次数取不到或显示为 0
- **根因分析**：云函数 `getUserLaunches` 的聚合查询只统计了 `launch-logs` 总次数，但 `todayLaunches` 和 `totalLaunches` 直接取 `users` 集合字段，如果字段不存在就显示 0
- **修复内容**：
  1. `cloudfunctions/getUserLaunches/index.js`：完全重写统计逻辑
     - 第一步：从 `launch-logs` 聚合统计每个用户的总启动次数和最后登录时间
     - 第二步：从 `launch-logs` 聚合统计每个用户的今日启动次数（按 date 字段过滤）
     - 第三步：查询 `users` 集合获取昵称和头像
     - 第四步：合并数据并排序，不再依赖 `users` 表的启动字段
  2. `pages/admin-dashboard/admin-dashboard.wxml`：用户信息列增加头像/首字母头像显示
  3. `pages/admin-dashboard/admin-dashboard.wxss`：新增头像占位符样式
- **需上传云函数**：`getUserLaunches`

### 管理员后台用户启动次数排名增加去重逻辑
- **完成时间**：2026-04-21
- **修复内容**：
  1. `cloudfunctions/venueList/index.js`：查询球房列表时增加 `deduplicateVenues()` 函数，按"名称+地址"自动去重，保留最新的一条
  2. 新建 `cloudfunctions/deduplicateVenues/` 云函数，一次性清理数据库中现有的重复数据
- **需上传云函数**：`venueList`、`deduplicateVenues`

### 球局详情页费用说明字段不匹配
- **发现时间**：2026-04-21
- **修复时间**：2026-04-21
- **严重程度**：🔴 高
- **涉及文件**：`cloudfunctions/matchDetail/index.js`
- **修复内容**：返回字段名从 `payMode` 改为 `payModeText`，与 WXML 引用 `match.payModeText` 保持一致
- **需上传云函数**：`matchDetail`

### 首页蓝色主卡片状态判断错误
- **发现时间**：2026-04-21
- **修复时间**：2026-04-21
- **严重程度**：🔴 高
- **问题描述**：发起球局后没人加入，点击蓝色主卡片却进入结算页面（应该进入球局详情页）
- **涉及文件**：`cloudfunctions/myMatch/index.js`、`pages/home/home.js`
- **修复内容**：
  1. `getOngoingMatch` 新增判断——如果用户是发起人且球局状态为 `recruiting/waiting`，不算进行中，返回 null
  2. `fetchMyHostedMatch` 改为调用 `myMatch` 云函数新增的 `getHostedRecruiting` 动作，直接按 `hostId` 精确查询
- **需上传云函数**：`myMatch`

### 球局导航功能（导航到用户位置而非目的地）
- **发现时间**：2026-04-21
- **修复时间**：2026-04-21
- **严重程度**：🔴 高
- **问题描述**：点击"查看导航"后，打开的是用户当前位置而非球房目的地
- **修复方案**：方案 A — 所有球房必须带有经纬度信息
- **涉及文件**：
  - `pages/merchant-entry/merchant-entry.{wxml,js}`：地址字段改为 `disabled`，强制地图选点
  - `cloudfunctions/submitMerchantApplication/index.js`：接收并存储 `location`，增加经纬度校验
  - `cloudfunctions/approveVenue/index.js`：审核通过创建 venues 时传入 `location`
  - `cloudfunctions/createMatch/index.js`：接收并存储 `venueLocation`
  - `cloudfunctions/matchList/index.js`：返回数据时增加 `location`（优先取 `venueLocation`）
  - `cloudfunctions/matchDetail/index.js`：返回数据时增加 `location`
  - `components/match-card/`：新增导航按钮和样式
  - `pages/home/home.{wxml,js}`：处理导航事件
  - `pages/join-match-detail/`：场馆位置增加导航按钮
- **需上传云函数**：`venueList`、`submitMerchantApplication`、`approveVenue`、`createMatch`、`matchList`、`matchDetail`

---

### 抽奖页面多项问题修复
- **发现时间**：2026-04-20
- **修复时间**：2026-04-20
- **严重程度**：🔴 高
- **涉及文件（历史）**：当时为 `pages/lottery/lottery.js`；**2026-05 起**该页已从工程删除，同类能力由 **`pages/new-tu/new-tu.js`** 承接；下列编号 1～5 为当时对 `lottery.js` 的修复记录，便于对照逻辑是否在 `new-tu` 中仍成立。
- **涉及文件（仍有效）**：`cloudfunctions/myMatch/index.js`
- **修复内容**：
  1. （历史 `lottery.js`）`wx.switchTab({ url: '/pages/index/index' })` 改为 `wx.navigateBack()`（路径不存在且非 TabBar 页）
  2. （历史 `lottery.js`）移除 `onShow` 中错误的 `this.getTabBar().setData({ selected: 1 })`（二级页面不应设置 TabBar 选中）
  3. （历史 `lottery.js`）冷却时间由本地计算改为使用云函数返回的 `nextDrawTime`（防止用户修改系统时间绕过冷却）
  4. （历史 `lottery.js`）`fetchCards` 增加 `wx.showLoading` 和 `finally { wx.hideLoading() }`（网络错误时正确关闭加载提示）
  5. （历史 `lottery.js`）`startCountdownTimer` 增加定时器防抖检查（防止多个定时器同时运行）
  6. `myMatch/index.js`：`getOngoingMatch` 查询状态从 `['waiting', 'playing']` 改为 `['recruiting', 'waiting', 'playing']`（用户刚发起的招募中球局也能在首页蓝色卡片显示）

### createMatch 云函数超时问题
- **发现时间**：2026-04-18
- **修复时间**：2026-04-19
- **严重程度**：🔴 高
- **修复内容**：
  1. `createMatch/index.js`：将 `'players.userId': OPENID` 改为 `players: db.command.elemMatch({ userId: OPENID })`
  2. `joinMatch/index.js`：同上
  3. `matchList/index.js`：同上
- **后续操作**：需要在微信开发者工具的云开发控制台中为 `matches` 集合添加复合索引：
  - `players.userId`（数组索引）
  - `status`（普通索引）

### 云开发按钮无响应
- **发现时间**：2026-04-18
- **修复时间**：2026-04-19
- **严重程度**：🟡 中
- **相关页面/组件**：微信开发者工具
- **备注**：用户表示"之前可以的"，可能是环境问题，可尝试重启工具或清除缓存

---

### 发布页付费方式「我请客」功能
- **完成时间**：2026-04-19
- **涉及文件**：
  - `pages/post-game/post-game.wxml`：新增第三张「我请客」卡片
  - `pages/post-game/post-game.wxss`：付费方式从2列改为3列网格
  - `pages/post-game/post-game.js`：`payTypeMap` 映射调整，type 1→`loser_pays`，type 2→`aa`，type 3→`host`
  - `cloudfunctions/matchDetail/index.js`：`payModeMap` 中 `host` 档位从「召集人请客」改为「我请客」
  - `components/match-card/`：场馆标题下方新增付费方式 + 赛制横向标签
- **需上传云函数**：`matchDetail`

### 福利站 TabBar 移除改造
- **完成时间**：2026-04-19
- **方案**：方案 A — 福利站从底部导航栏移除，变成普通页面
- **涉及文件**：`app.json`、`custom-tab-bar/index.{js,wxml}`、`pages/benefits/benefits.{json,wxml,js,wxss}`、`pages/profile/profile.js`
- **修复问题**：
  - 移除 `navigationStyle: custom` 后恢复原生导航栏返回箭头
  - 移除 WXML 中的自定义头部避免与原生导航栏冲突
  - 调整 TabBar 索引（"我的"从 3 改为 2）
  - 清理废弃的 JS/WXSS 代码

---

## ⚠️ 已知问题（暂不处理）

暂无

---

## 📝 添加新 Bug 模板

```markdown
### Bug 标题
- **发现时间**：YYYY-MM-DD
- **发现人**：[你的名字]
- **严重程度**：🔴 高 / 🟡 中 / 🟢 低
- **复现步骤**：
  1. 
  2. 
  3. 
- **预期结果**：
- **实际结果**：
- **相关页面/组件**：
- **备注**：
```

---

## 📌 修复记录

暂无

---

*提示：发现新 Bug 时，按照模板格式添加到这里哦！*
