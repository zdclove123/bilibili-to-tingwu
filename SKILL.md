---
name: bilibili-to-tingwu
description: |
  B站视频/合集 → 通义听悟，支持两种模式：
  1. 直链模式：只输出CDN直链文件（手动导入听悟）
  2. 自动导入模式：批量自动导入听悟（不等待转写，快速提交，自动验证+重试）
  触发词：「转B站链接」「B站转通义听悟」「BV转直链」「下载B站合集链接」「导入听悟」。
  直接发BV号、b23.tv短链或B站视频链接也可触发。
---

# B站 → 通义听悟 转换与导入

## 两种模式

### 模式A：直链模式（默认）
只获取CDN直链输出文件，用户手动导入听悟。适合只需要链接的场景。

### 模式B：自动导入模式（用户说"导入"/"自动导入"时使用）
获取CDN直链后，自动逐条导入通义听悟，**不等待转写完成**，快速提交后立即处理下一条。
使用 `tingwu_import.js` 脚本，每条仅需约10秒（vs 等待转写完成需1-2分钟）。
**导入完成后自动验证所有CID，缺失的自动重试。**

---

## 执行流程

### Step 0: 解析输入
支持以下格式，自动提取BV号：
- `BV1sWBWBBE2z`
- `https://www.bilibili.com/video/BV1sWBWBBE2z/`
- `https://b23.tv/xxxxx` — 先解析短链获取BV号

b23.tv 短链解析：
```bash
curl -sI "https://b23.tv/xxx" -H "User-Agent: Mozilla/5.0" | grep -i location
```

### Step 1: 识别模式（分P vs 合集）
调用 view API，检查 `data.ugc_season` 是否存在：

```bash
curl -s "https://api.bilibili.com/x/web-interface/view?bvid={BV}" \
  -H "User-Agent: Mozilla/5.0" -H "Referer: https://www.bilibili.com"
```

- **`data.videos > 1`** → 分P模式（一个BV号多个分P）
- **`data.ugc_season` 存在** → 合集模式（多BV号组成的合集）
- **`data.videos == 1` 且无 ugc_season** → 单视频（只有1集）

### Step 2: 获取所有集数信息
- 分P模式：`pagelist` API 获取所有 cid
- 合集模式：从 `ugc_season.sections[0].episodes` 提取 {bvid, cid, title}
- 单视频：直接取 cid

### Step 3: 批量获取CDN直链
遍历所有集数，调用 playurl API（`fnval=1`），提取 `data.durl[0].url`。

HTTP 请求头：
```
User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64)
Referer: https://www.bilibili.com
```

### Step 4: 输出直链文件（模式A到此结束）
- 12条以内输出单文件 `{合集标题}_链接.txt`
- 超过12条每20条一个文件

### Step 5: 自动导入听悟（仅模式B）

**前提条件**：Edge/Chrome 以 CDP 模式运行（`--remote-debugging-port=9222`）

**快速导入脚本**：`tingwu_import.js`（位于项目根目录）

每条视频的调用方式：
```bash
node tingwu_import.js "<CDN_URL>" "<CID>" "<title>"
```

> 注意：如果 `ws` 模块未全局安装，需要先 `npm install` 或设置 `NODE_PATH` 指向 node_modules 目录。

**批量导入流程**：
1. 先确认 CDP 可用（`http://localhost:9222/json/version`）
2. 如果 CDP 不可用，自动启动浏览器：
   - Windows: `Start-Process "msedge" -ArgumentList "--remote-debugging-port=9222"`
   - macOS: `open -a "Microsoft Edge" --args --remote-debugging-port=9222`
   - Linux: `microsoft-edge --remote-debugging-port=9222`
3. 逐条调用 `tingwu_import.js`，每条之间间隔2秒
4. **不等待转写完成**，提交后立即处理下一条

### Step 6: 自动验证 + 重试（仅模式B，必须执行）

**导入全部提交后，立即验证每条记录是否存在于听悟中。缺失的自动重试。**

#### 验证方法：用搜索框逐条搜索CID（推荐）

听悟列表使用虚拟滚动，`body.innerText` 只能看到可见区域的记录，不可靠。
**必须用搜索框逐条搜索CID来验证。**

验证步骤（CDP）：
1. 打开 `https://tingwu.aliyun.com/folders/0` 新标签页
2. 对每个CID：找到搜索框 → 输入CID → 等待2秒 → 检查 body text 是否包含该CID
3. 全部搜索完毕后汇总结果

验证代码模板：
```javascript
// 对每个缺失的CID
for (const cid of allCIDs) {
  // 找到搜索input（选择器：input[type="search"], input[placeholder*="搜索"], input.searchInput, input[class*="search"]）
  // 用 nativeSetter 设置 value，触发 input + change + keydown Enter
  await sleep(2000);
  // 检查 document.body.innerText.includes(cid)
}
```

搜索框选择器优先级：
1. `input[type="search"]`
2. `input[placeholder*="搜索"]`
3. `input.searchInput`
4. `input[class*="search"]`

#### 重试规则

- 对验证失败的每条，重新获取CDN直链（CDN链接可能过期），再调用 `tingwu_import.js` 重新提交
- 重试后再次用搜索框验证，最多重试 **2轮**
- 最终输出结果：成功 N 条 / 重试成功 M 条 / 失败 K 条（列出失败的CID和标题）

#### 失败处理
- 如果某条重试2次仍失败，记录到输出中告知用户
- 不要因为单条失败中断整个流程

### Step 7: 告知用户
- 模式A：直链文件路径
- 模式B：
  - 导入结果（成功/重试/失败数量）
  - 转写需要几分钟完成，稍后在听悟查看
  - 如有失败项，列出供用户手动处理

## 输出格式
直接给用户可用的文件路径和内容摘要，不要只输出文字描述。

## 关键约束
- 合并请求时不要超过B站限流（每条间隔至少500ms）
- 链接有效期约2小时
- 合集模式每集独立BV号，不能共用
- **模式B批量导入时不要等待转写，不要提取内容，只做提交**
- **模式B导入后必须执行Step 6验证，不能跳过**
- **验证必须用搜索框逐条搜索CID，不要用滚动+body.innerText（虚拟滚动不可靠）**
