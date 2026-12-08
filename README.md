# show-deepseek-balance

在 Claude Code 终端状态栏显示 DeepSeek API 余额，会话启动时立即获取，之后每 60 秒刷新一次。

纯 TypeScript 实现的 Claude Code mod：无 Rust、无构建步骤、无 npm 依赖。

## 效果

未配置自定义状态栏时：

```text
DeepSeek 余额 ¥23.45 (2026-12-07 12:34:56)
```

已配置 `statusLine` 命令时，余额会追加在原内容之后，不会覆盖：

```text
my-status · DeepSeek 余额 ¥23.45 (2026-12-07 12:34:56)
```

## 功能特性

- 通过 `ui.render` 的 `StatusLine` 组件渲染到 Claude Code 真实终端状态栏。
- 会话启动立即请求一次，之后每 60 秒刷新。
- 优先显示 CNY 余额；接口只返回 USD 时显示 USD。
- 余额不足时追加 ` (余额不足)`。
- 末尾附带最近一次成功获取余额的本地时间 ` (YYYY-MM-DD HH:mm:ss)`。
- 未配置 Key 或请求失败时给出明确提示，不影响 Claude Code 正常工作。
- 保留已有的 `statusLine` 输出，只做追加。

## 环境要求

- 支持 mods 的 Claude Code 2.1.x（本机验证版本 2.1.337）
- 一键安装（GitHub/Gitee）需要 Claude Code 2.1.275+
- 终端界面（terminal surface）

## 安装与加载

### 从 GitHub 安装

仓库：<https://github.com/XCLHove/show-deepseek-balance>（SSH：`git@github.com:XCLHove/show-deepseek-balance.git`）

在 Claude Code 终端会话中输入：

```text
/plugin install show-deepseek-balance --marketplace XCLHove/show-deepseek-balance
```

按提示输入 `y` 添加 marketplace，然后选择安装范围（推荐 user scope）。

也可以分两步：

```text
/plugin marketplace add XCLHove/show-deepseek-balance
/plugin install show-deepseek-balance@xclhove
```

从 shell 安装：

```powershell
claude plugin install show-deepseek-balance --marketplace XCLHove/show-deepseek-balance
```

私有仓库需要本机已配置 GitHub SSH/凭证。

### 从 Gitee 安装

国内网络可优先使用 Gitee 镜像：<https://gitee.com/xclhove/show-deepseek-balance>（git URL：`https://gitee.com/xclhove/show-deepseek-balance.git`）

在 Claude Code 终端会话中输入：

```text
/plugin install show-deepseek-balance --marketplace https://gitee.com/xclhove/show-deepseek-balance.git
```

也可以分两步：

```text
/plugin marketplace add https://gitee.com/xclhove/show-deepseek-balance.git
/plugin install show-deepseek-balance@xclhove
```

从 shell 安装：

```powershell
claude plugin install show-deepseek-balance --marketplace https://gitee.com/xclhove/show-deepseek-balance.git
```

> `--marketplace` 的 `owner/repo` 简写只适用于 GitHub；Gitee 必须使用以 `.git` 结尾的完整 git URL，否则会被当作直接 marketplace JSON URL，报 `Invalid marketplace schema from URL`。

### 更新

在 Claude Code 终端会话中更新到最新版本：

```text
/plugin marketplace update xclhove
/plugin update show-deepseek-balance@xclhove
/reload-plugins
```

也可以从 shell 更新：

```powershell
claude plugin marketplace update xclhove
claude plugin update show-deepseek-balance@xclhove
```

`claude plugin update` 之后需要重启 Claude Code，或在会话内执行 `/reload-plugins`，新版本才会生效。更新后可用 `claude plugin list` 确认版本号。

### 本地开发加载

项目本身可直接作为本地插件加载，不需要构建或安装依赖。

先校验插件结构：

```powershell
claude plugin validate F:\code\rust\show-deepseek-balance
```

校验应通过；仅会出现目录发布相关警告（缺少 LICENSE、icon），不影响本地使用。

### 当前会话测试

在 `C:\Users\xclhove\.claude\dev-mods\<session-id>\` 下创建指向项目的 junction，可在当前会话中加载并支持热更新。

这需要当前会话已开启 mod 热重载（例如加载 plugin-authoring skill 后）；否则请直接使用下面的 `claude --plugin-dir`。请把 `<session-id>` 替换为 `~/.claude/dev-mods/` 下实际存在的会话目录名：

```powershell
New-Item -ItemType Directory -Force "C:\Users\xclhove\.claude\dev-mods\<session-id>"
New-Item -ItemType Junction `
  -Path "C:\Users\xclhove\.claude\dev-mods\<session-id>\show-deepseek-balance" `
  -Target "F:\code\rust\show-deepseek-balance"
```

### 永久加载（二选一）

1. 在 skills 目录创建指向项目的 junction：

```powershell
New-Item -ItemType Junction `
  -Path "C:\Users\xclhove\.claude\skills\show-deepseek-balance" `
  -Target "F:\code\rust\show-deepseek-balance"
```

2. 在 `~/.claude/settings.json` 中把项目目录加入 `CLAUDE_CODE_PLUGIN_DIRS`（多个目录使用平台路径分隔符连接）：

```json
{
  "env": {
    "CLAUDE_CODE_PLUGIN_DIRS": "F:\\code\\rust\\show-deepseek-balance"
  }
}
```

### 手动加载

```powershell
claude --plugin-dir F:\code\rust\show-deepseek-balance
```

> 不要把同一插件同时通过多种方式加载（例如同时保留 dev-mods junction 和 skills junction，或同时设置 `CLAUDE_CODE_PLUGIN_DIRS`）。重复加载会出现两条余额，并每分钟请求两次。

## Key 配置

Key 按以下顺序解析：

1. 如果 `ANTHROPIC_BASE_URL` 是 HTTPS，且 hostname 为 `deepseek.com` 或 `*.deepseek.com`，使用 `ANTHROPIC_AUTH_TOKEN`（该场景下它就是 DeepSeek Key）。
2. 否则使用 `DEEPSEEK_API_KEY`。

使用 DeepSeek 的 Anthropic 兼容端点：

```json
{
  "env": {
    "ANTHROPIC_BASE_URL": "https://api.deepseek.com/anthropic",
    "ANTHROPIC_AUTH_TOKEN": "<DeepSeek Key>"
  }
}
```

或单独配置：

```json
{
  "env": {
    "DEEPSEEK_API_KEY": "<DeepSeek Key>"
  }
}
```

## 安全说明

- 请求始终发往固定地址 `https://api.deepseek.com/user/balance`。
- 只有 `ANTHROPIC_BASE_URL` 为 HTTPS 且 host 是 `deepseek.com` 或其真实子域名时，才会把 `ANTHROPIC_AUTH_TOKEN` 当作 DeepSeek Key 使用。
- 其他情况下只读取 `DEEPSEEK_API_KEY`，非 DeepSeek 的 `ANTHROPIC_AUTH_TOKEN` 不会被发送到 DeepSeek。
- Key 仅出现在请求的 `Authorization: Bearer <Key>` 头中，不会被插件记录、打印或保存。

## 显示规则

| 情况 | 状态栏文本 |
| --- | --- |
| 正常（CNY） | `DeepSeek 余额 ¥<余额> (<时间>)` |
| 正常（仅 USD） | `DeepSeek 余额 $<余额> (<时间>)` |
| `is_available === false` | `DeepSeek 余额 ¥<余额> (余额不足) (<时间>)` |
| 无可用 Key | `DeepSeek 未配置 Key` |
| HTTP / 解析 / 超时失败 | `DeepSeek 获取失败` |
| 已有状态栏内容 | `已有内容 · DeepSeek 余额 ¥<余额> (<时间>)` |

金额保留两位小数；无法解析为数字时原样显示接口返回值。时间戳为本地时间，仅在成功获取余额时附加。

## 刷新机制

- `session.start` 时通过 `$.clock.after(0, ...)` 立即获取一次。
- 之后通过 `$.clock.every(60_000, ...)` 固定每 60 秒刷新。
- 请求异步执行，单次超时 10 秒，不会拉长刷新周期。
- 刷新失败时状态栏显示 `DeepSeek 获取失败`，下个周期自动重试。

## 目录结构

```text
show-deepseek-balance/
├─ .claude-plugin/
│  ├─ plugin.json        # 插件名、版本、作者、仓库
│  ├─ marketplace.json   # GitHub marketplace 条目
│  └─ types/             # 引擎生成，已 gitignore
├─ hooks/
│  ├─ hooks.json         # 声明 register.ts 模块
│  └─ register.ts        # Key 解析、请求、格式化与状态栏渲染
├─ types/
│  └─ index.d.ts         # 插件状态类型声明
├─ tsconfig.json         # 编辑器类型检查（extends 引擎生成配置）
├─ .gitignore
└─ README.md
```

## 开发与调试

- 刷新间隔在 `hooks/register.ts` 的 `REFRESH_MS` 中修改。
- 显示格式在 `fetchBalance` 内调整。
- 通过 junction 加载时，修改后由热更新生效；或重启 Claude Code。
- 需要排查加载或渲染问题时启用调试输出：

```powershell
claude --debug --plugin-dir F:\code\rust\show-deepseek-balance
```

## 卸载

- 如果通过 GitHub marketplace 安装，使用 `/plugin uninstall show-deepseek-balance@xclhove`（或 `/plugin` 界面卸载）。
- 删除对应 junction：`C:\Users\xclhove\.claude\dev-mods\<session-id>\show-deepseek-balance` 或 `C:\Users\xclhove\.claude\skills\show-deepseek-balance`；如果是复制的目录，则删除该目录。
- 若使用 `CLAUDE_CODE_PLUGIN_DIRS`，从 `~/.claude/settings.json` 中移除该项目路径。
- 如果 `DEEPSEEK_API_KEY` 只是为本插件添加的，可按需移除；不要因为卸载插件而删除 Claude Code 自身用于连接 DeepSeek 的 `ANTHROPIC_AUTH_TOKEN` / `ANTHROPIC_BASE_URL`。

## 常见问题与限制

| 现象 | 排查方向 |
| --- | --- |
| 状态栏完全不显示 | 确认使用终端界面；确认插件已加载；检查 `statusLine` 是否被其他配置覆盖 |
| 显示 `DeepSeek 未配置 Key` | 检查 `DEEPSEEK_API_KEY`，或 `ANTHROPIC_BASE_URL` 是否为 HTTPS 的 deepseek.com 域名并配置了 `ANTHROPIC_AUTH_TOKEN` |
| 显示 `DeepSeek 获取失败` | 检查网络连通性、Key 是否有效、接口是否超时（10 秒）或返回异常 |
| 状态栏出现两份余额 | 检查是否同时通过多种方式加载了同一插件，移除多余的 junction 或配置 |
| GitHub/Gitee 安装失败 | 确认网络/代理能访问对应站点；Gitee 必须使用以 `.git` 结尾的 git URL；私有仓库需配置对应平台的凭证；确认 `.claude-plugin/marketplace.json` 存在且插件名正确 |
| 桌面端 / VSCode 扩展不显示 | 状态栏渲染只在终端界面触发，桌面端与扩展不支持 |

其他限制：

- 本仓库自带 `.claude-plugin/marketplace.json`，可通过上面的 GitHub/Gitee 命令安装。若要提交到 Anthropic 的插件目录，还需要补充 LICENSE、icon 等元数据。
- 当前仅提供状态栏余额显示，无其他功能。
