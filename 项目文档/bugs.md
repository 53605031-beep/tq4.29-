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

## ✅ 已修复并验证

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
