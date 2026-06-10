# bilibili-to-tingwu

B站视频/合集 → 通义听悟 自动导入工具

通过 AI 编程助手（Claude Code、Cursor 等）自动获取 B站视频 CDN 直链，并批量导入通义听悟进行转写。

## 功能

- **直链模式**：获取 B站视频 CDN 直链，手动下载或导入
- **自动导入模式**：批量自动导入通义听悟，不等待转写，快速提交
- **自动验证**：导入后自动验证是否成功，缺失的自动重试
- 支持单视频、分P视频、合集（多BV号）
- 支持 b23.tv 短链

## 前提条件

1. **Node.js** >= 18（需要 `fetch` API 支持）
2. **Edge 或 Chrome 浏览器**
3. **通义听悟账号**（需在浏览器中登录）
4. **AI 编程助手**：Claude Code、Cursor、Windsurf 等（需支持执行 shell 命令）

## 安装

```bash
git clone https://github.com/your-username/bilibili-to-tingwu.git
cd bilibili-to-tingwu
npm install
```

## 使用方法

### 方式一：作为 AI Skill 使用（推荐）

将 `SKILL.md` 放到你的 AI 工具的 skills 目录：

**Claude Code**：
```bash
# 全局 skill
cp SKILL.md ~/.claude/skills/bilibili-to-tingwu/SKILL.md

# 或项目级 skill
mkdir -p .claude/skills/bilibili-to-tingwu
cp SKILL.md .claude/skills/bilibili-to-tingwu/SKILL.md
```

然后直接对 AI 说：
```
https://www.bilibili.com/video/BV1xxx/
```
AI 会自动识别并获取直链。

说「导入」或「自动导入」会自动导入听悟。

### 方式二：手动调用脚本

1. 启动浏览器并开启 CDP：
```bash
# Windows (Edge)
Start-Process "msedge" -ArgumentList "--remote-debugging-port=9222"

# macOS (Edge)
open -a "Microsoft Edge" --args --remote-debugging-port=9222

# macOS (Chrome)
open -a "Google Chrome" --args --remote-debugging-port=9222

# Linux (Edge)
microsoft-edge --remote-debugging-port=9222

# Linux (Chrome)
google-chrome --remote-debugging-port=9222
```

2. 在浏览器中登录通义听悟：https://tingwu.aliyun.com

3. 获取 B站视频 CDN 直链（通过 B站 API），然后调用导入脚本：
```bash
node tingwu_import.js "<CDN_URL>" "<CID>" "<视频标题>"
```

## 工作原理

1. **获取直链**：调用 B站 `playurl` API 获取视频 CDN 直链
2. **CDP 自动化**：通过 Chrome DevTools Protocol 控制浏览器
3. **模拟操作**：自动打开听悟 → 点击「播客链接转写」→ 填入链接 → 点击「开始解析」→ 点击「开始转写」
4. **搜索验证**：通过听悟搜索框逐条搜索 CID 验证导入是否成功

## 注意事项

- CDN 直链有效期约 **2小时**，过期需重新获取
- 批量导入时每条间隔至少 **2秒**，避免触发限制
- 长视频转写需要较长时间，导入后等待即可
- 听悟网页改版可能导致 CDP 选择器失效，届时需更新脚本
- 本工具仅用于个人学习用途，请勿用于商业用途

## License

MIT
