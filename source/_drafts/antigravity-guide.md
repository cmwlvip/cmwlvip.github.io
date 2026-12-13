---
title: Antigravity 使用指南
top_img: /img/top_img00X.jpg
date: 2026-12-11 11:00:06
tags:
  - Antigravity
  - Gemini
  - AI 编程
categories: Tools
description: 以 Windows 桌面版为例，讲解 Antigravity 的斜杠命令、上下文引用、项目审阅、模型选择和 Codex 配置迁移。
sticky:
cover:
---

从 Codex 切到 Antigravity 桌面版，找不到 Plan Mode 按钮时，可以在输入框里用 `/plan` 发起规划。想让智能体先看指定文件，就输入 `@` 并从菜单选中它。下面以 Windows 上的独立桌面版为例，用一个 Hexo 项目串起提问、规划、改文件和验收。

<!-- more -->

## App 与 IDE

Google Antigravity 是 Google 的智能体开发工具。模型负责理解要求和判断下一步，应用负责提供工作区、文件、终端及浏览器等工具。比如要修一个页面错误，智能体可以先读组件和测试，定位原因，随后修改文件并运行检查。终端执行、工作区外访问等操作受当前权限设置约束。

Windows 上容易遇到两个名字相近的入口。**Antigravity App** 是独立桌面应用，打开后通常先看到对话和任务列表，适合委派任务、跟进进度和审阅结果。**Antigravity IDE** 是带文件树、标签页和代码编辑区的开发环境，智能体位于编辑器侧栏，适合边看代码边交互。本文的截图和操作步骤以 App 为主。如果打开的是 IDE，可以在编辑器里按 `Ctrl+L` 进入 Agent 面板，并把当前选区或当前行作为上下文。Google 还提供命令行和其他编辑器的扩展。 [产品形态](https://antigravity.google/docs/overview/) · [IDE 入门](https://antigravity.google/docs/getting-started/?tab=ide)

## 工作区与对话

### 打开项目

还没安装时，从下载页选择适合 Windows 的 x64 或 ARM64 安装包。启动后根据界面提示登录。如果已经看到左侧的 **New Conversation**，可以直接新建对话。个人账号若使用 **Knowledge Work** 布局，部分 Git、终端和差异审阅控件会隐藏。想按本文操作时，可在支持该选项的版本中进入 **Settings → General → Interface Layout**，切到 **Software Engineering**。 [官方下载](https://antigravity.google/download/) · [界面设置](https://antigravity.google/docs/settings/)

在新对话的输入框上方确认目标是 **This Computer**。已有项目可直接选择。第一次打开仓库时，从项目选择器点 **New Project → Add Folder**，选中目录后点 **Next**。对于 Hexo 博客，选择包含 `_config.yml`、`package.json` 和 `source` 的仓库根目录即可。

如果界面显示 **Local Checkout**，选它会直接在现有目录中工作。更适合拿已经提交的改动做起点，方便从差异中识别这次任务改了什么。对于 Git 项目，支持的界面还可以选 **New worktree**，让任务在单独的检出目录中进行。新 worktree 通常需要自行准备依赖，也要留意尚未提交的文件是否已经带过去。 [工作区与项目设置](https://antigravity.google/docs/settings/)

![Windows 版 Antigravity App 的输入区，左下角是附件与模型选择，右下角是权限预设](antigravity-guide/composer.png)

界面保持英文也可以用中文提问。左栏的 **New Conversation** 用来开任务，**Idle** 是当前空闲的会话，**Automations** 管理自动化任务，**Plugins** 管理扩展能力，**Settings** 用来找布局、模型和权限。输入框上方的 **This Computer** 表示会话在本机工作，**No Project** 表示还未绑定项目目录。

### 对话方式

- **只聊技术问题。** 新建会话并选择 `No Project`，直接问即可。它仍沿用会话的工具权限。
- **带着项目讨论。** 选中项目，指定文件，再写明“只读文件和分析，暂缓编辑和终端操作”。这是给模型的任务约束，文件和工具访问仍由权限设置决定。
- **先出方案。** 用 `/plan` 获取实施计划。需求还没想清楚时，先用 `/grill-me` 逐项确定。
- **直接执行。** 在普通消息里说明要实现的目标、允许改动的范围和验收方式。

## 输入框快捷操作

### `@` 引用上下文

输入半角 `@` 后继续键入文件名的一部分，例如 `@_config`。使用方向键选中项目里的 `_config.yml`，再按 `Enter` 或 `Tab`，也可以用鼠标点选。输入框出现带文件名的引用标签，就选中了实际文件。刚输入一个 `@` 时通常只见到分类，继续输入关键词才会出现匹配的文件或目录。也可以点 **+ → Mentions** 打开同一个入口。 [引用与摘录](https://antigravity.google/docs/at-mentions/)

![输入 @_config 后，候选列表同时显示仓库根目录和 Butterfly 主题的配置。按 Tab 选中第一项后，输入框里出现蓝色的 _config.yml 引用标签。](antigravity-guide/file-mention.png)

图中先输入 `@_config`，高亮第一项，再按 `Tab`。上方列表里两项都叫 `_config.yml`，带 `themes/butterfly` 路径的是主题配置。选择后，可以在蓝色文件名后继续输入问题。

| 想给它看什么 | 实际操作 |
| --- | --- |
| 配置文件或目录 | 输入 `@_config` 或 `@_drafts`，核对候选项显示的路径，选中后再写任务。文件或目录引用传的是路径，智能体按需读取。 |
| 单次适用的规则 | 输入 `@rules:` 并搜索规则名，选中后会带入该规则的全文。适合临时加一份手动触发的排版清单。 |
| 以前做过的任务 | 输入 `@conversation:` 后搜标题或对话里的关键词，选中后在新会话里说明要沿用哪个结论。智能体可以按需读那段保存的对话。 |
| 当前会话的计划或回复 | 输入 `@` 加产物名称匹配已有计划，也可以选中回复中的某句话，点击 **Quote**，针对这句话追问。 |

例如，分别从菜单选中 `_config.yml` 和 `package.json`，然后接上下面的问题。有多个同名文件时，先确认引用的是仓库根目录的那一份。

```text
请阅读项目根目录的 package.json 和 _config.yml，
解释这个博客如何组织草稿、正式文章和静态资源，
并根据配置和项目依赖给出本地预览草稿的命令。
每个结论注明依据的文件。只做读取和说明，不改文件，也不运行命令。
```

拿到回复后，对照配置核实项目路径和命令。如果命令需要全局安装工具，追问能否使用仓库里已经安装的版本。这一步能看出智能体是否真的定位了当前项目的入口。

### `/` 调用命令

输入半角 `/`，键入部分命令名并从菜单选中，再补任务描述。插件和已安装的技能也可能出现在这个菜单里。菜单会随客户端、版本和会话环境变化。 [命令速查表](https://antigravity.google/docs/cheatsheet/)

![在 Windows 版 Antigravity 输入半角斜杠，展开包含 plan、grill-me、browser 和 learn 的命令菜单](antigravity-guide/slash-menu.png)

| 命令 | 什么时候用 | 可以跟在命令后面的内容 |
| --- | --- | --- |
| `/grill-me` | 需求还模糊，让它一次问一个问题，并给出建议答案。 | 我想给博客做文章导航，先问我目标读者、分类方式和优先展示的内容。 |
| `/plan` | 目标已明确，先看改动范围和验证步骤。 | 只新增一篇 Hexo 草稿，先给实施计划，等我确认再改。 |
| `/btw` | 主任务正在运行，临时问一句。桌面版在旁边打开 **Side Question**，可以接着问。 | 为什么 Hexo 预览需要加 `--draft`？ |
| `/browser` | 预览服务已启动，要有人按给定路径操作页面、检查结果。 | 打开实际预览地址，找到新草稿，在窄窗口检查标题和目录并截图。 |
| `/learn` | 同一条规则已经纠正过几次，想保留下来。 | 把这次确定的草稿路径和排版要求整理成项目规则，先给我看保存位置。 |
| `/antigravity-guide` | 忘了某个按钮或命令怎么用，想查官方手册。 | 怎样在独立桌面版查看已归档的会话？ |

`/btw` 的回答留在侧问里，主任务继续运行。如果答案会改变实施方案，把结论带回主对话再明确发指令。侧问默认按只读方式回答，但与主任务共用权限设置。 `/learn` 会先给规则或技能提案，确认内容和项目或全局范围后再保存。 [侧问](https://antigravity.google/docs/commands/btw/) · [保存经验](https://antigravity.google/docs/commands/learn/)

截图里还有三个容易混淆的入口。`/compact` 在当前会话过长时压缩已有上下文。`/schedule` 让当前会话在指定时间再执行一条指令。`/goal` 适合验收条件明确、需要持续推进的任务，发送前要写清完成条件。 [命令速查表](https://antigravity.google/docs/cheatsheet/)

## 实战：写一篇 Hexo 草稿

### 提交任务

在 App 里选中 `/plan`，再用 `@` 加入 `scaffolds/draft.md`。如果当前入口的菜单里没有 `/plan`，可以直接要求先给方案、等待确认。 [计划与产物审阅](https://antigravity.google/docs/artifact-review/)

```text
在当前 Hexo 项目的 source/_drafts/ 新建 antigravity-demo.md。
参照 scaffolds/draft.md，标题为“Antigravity 练习”，
正文写一段说明和两个二级标题。
如果目标文件已经存在，请停下来告诉我。
只新增这个文件。先给我计划，说明打算怎么检查草稿，再等我确认。
```

### 审阅与验收

1. **看 Implementation Plan。** 核对它是否找到了规则和模板，以及打算写入哪个目录。如果计划里出现了修改主题配置或安装依赖，可以在计划里给反馈，等范围收紧后再继续。
2. **看执行请求。** App 输入框右侧的权限入口管理工具操作。初次练习可以选 `Request Review`，逐条检查终端命令的用途和运行目录。这个预设仍允许智能体在工作区内读写文件。想让它只出方案，要在任务里明确，并用文件差异核对。计划审阅和工具权限是两套独立的控制。 [智能体权限设置](https://antigravity.google/docs/agent-settings/)
3. **看文件变化。** 从会话中的变更入口打开差异视图，或用本地 Git 的 `git status --short` 检查是否只新增了目标文件。新草稿是未跟踪文件时，普通的 `git diff` 不会显示它的内容，可以直接打开文件核对 Front Matter 和正文。
4. **验证预览。** 如果 Windows 项目已安装本地 Hexo 依赖，在仓库根目录用 PowerShell 运行下方命令，打开终端显示的预览地址，检查标题、正文和页面是否正常。预览完成后按 `Ctrl+C` 停止服务。

```powershell
.\node_modules\.bin\hexo.cmd server --draft
```

Artifacts 是智能体提交给你检查的产物，可以是实施计划、文件差异或浏览器操作记录。聊天里的“已经完成”只是结果说明。拿这次练习来说，新增文件是否在草稿目录、页面能否渲染，分别要靠文件和预览来确认。 [Artifacts 文档](https://antigravity.google/docs/artifacts/)

## 模型选择

点输入框左下角的模型名，就能切换模型和受支持的思考档位。下图是 Windows App 在 2026 年 12 月的本地界面。模型会随套餐、账号类型和版本变化，实际可选项以自己的菜单为准。 [官方模型与套餐对照](https://antigravity.google/docs/models/)

![Antigravity App 模型菜单，显示三款 Gemini 4、Orchestrator 和两款 Claude](antigravity-guide/model.png)

| 菜单选项 | 可以从这些任务试起 |
| --- | --- |
| Gemini 4 Hydrogen | 定义明确的小任务，例如补测试、写简单脚本、更新文档或做小范围修改。也适合先快速读项目、缩小排查范围。 |
| Gemini 4 Neon / Carbon | 需要在多个步骤中持续推理的工作，例如跨模块定位问题、分析复杂迁移、梳理架构约束。两者都可以从同一个真实问题试起，对照它们引用的代码和验证结果。 |
| Claude Sonnet 5.5 | 可作为日常实现的候选，试着让它沿用项目现有写法完成小功能、重构局部逻辑或补测试。官方文档也将它列为可选的执行模型。 |
| Claude Opus 5.5 | 可尝试用于拆解需求、诊断难复现的问题或审阅多文件改动。官方文档将它列为可选的规划模型。 |
| Orchestrator | 在一次对话中让规划模型梳理代码、制定方案和审查进度，由执行模型负责搜索、编辑和跑检查。适合同时需要规划和交付的任务，例如给现有模块加一项涉及多个文件的新功能。 |

表中是任务匹配建议。拿不准时，先从侧重速度的模型和 `Medium` 开始。假如已有明确的报错和复现步骤，模型仍反复给出互相矛盾的修复，再换深推理模型或提高到 `High`。更高档位通常会花更多时间，具体档位以菜单显示为准。若模型想错了项目结构，先补文件路径、约束和失败日志，通常比反复切换模型更容易把讨论拉回具体问题。 [模型选择与规划、执行分工](https://antigravity.google/docs/models/)

## 常用工具

### 浏览器验证

页面改动适合用 `/browser` 做一轮可见验证。先启动项目的预览服务，再把实际地址和要检查的动作交给智能体，例如“打开本地预览，进入新草稿，在窄窗口下检查目录是否挡住正文，截图并说明看到的结果”。支持的桌面版本和账号可以使用内置浏览器。其他受支持入口可能需要连接本机正在运行的 Chrome，具体条件见文档。浏览器验证覆盖的是执行过的操作，验收时可以顺手检查浏览器记录里的路径与窗口条件。 [浏览器命令](https://antigravity.google/docs/commands/browser/)

### 并行任务

无关任务可以各开一个对话，保留各自的上下文和进度。两项任务需要同时改同一个仓库时，使用独立的 Git worktree 能减少文件互相覆盖，也方便分别审阅和合并。开始前要确认选择器指向正确目录，特别是从其他会话切回来时。

### 规则、技能与 MCP

**Rules** 适合记录反复生效的约束，例如“新文章默认写入 `source/_drafts/`”“复用已经存在的标签和分类”。**Skills** 适合保存有步骤、有资料的重复任务，例如一套草稿排版和预览检查流程。**MCP** 用来接入外部工具和数据源，例如让智能体查询团队文档。日常练习只用本地目录就能完成，等遇到需要重复指导或跨服务取资料的任务，再添加对应能力。 [Rules](https://antigravity.google/docs/rules/) · [Skills](https://antigravity.google/docs/skills/) · [工具扩展概览](https://antigravity.google/docs/learn/)

想在所有项目里收到中文答复，可以在 Antigravity 的全局 `~/.gemini/AGENTS.md` 加一句“默认使用简体中文回复，界面按钮保留英文原名”。只针对博客生效的写作要求，可以放到该仓库的 `AGENTS.md`。

## 从 Codex 迁移

| 原来的操作习惯 | Antigravity App 里的入口 |
| --- | --- |
| 切到 Plan Mode 再讨论方案 | 用 `/plan` 发起这一次任务的规划，打开 **Implementation Plan** 留反馈或确认。输入框右下角的 **Request Review** 管工具权限。 |
| 本地目录或 worktree 二选一 | 在项目选择器检查 **Local Checkout** 或 **New worktree**。两款工具并行时，给各自单独的检出目录。 |
| 打开 Diff 查看修改 | 从会话的 **Review** 或 **Review Changes** 核对文件差异。布局缺少该入口时，检查是否用了 **Knowledge Work**。 |
| 复用仓库规则与技能 | Antigravity 会发现项目里的 `AGENTS.md` 和 `.agents/skills/<名称>/SKILL.md`。依赖脚本或专属工具的技能还要检查运行环境。 |

要迁移 Codex 的全局指令、受支持的 Skills、自定义提示词和 MCP 配置，可以在首页点 **Bring over my setup from other Agentic Developer Tools**，或运行 `/migrate-agent-settings`。看完待导入清单再确认，结果会写入 Antigravity 的独立插件目录。有些 MCP 需要在插件页补填环境变量后启用。 [Codex 迁移指南](https://antigravity.google/docs/migration/codex/)

## 会话归档

在 **Antigravity App** 的侧栏会话菜单里可以找 **Pin** 和 **Archive**。归档后，可从 **Display Options** 或 **Conversation History** 筛选已归档会话。使用网页时先看地址：`antigravity.google.com` 是 Antigravity Web，可以访问云端任务或连接本机。另一个地址 `gemini.google.com` 是 Gemini 的聊天网页，本次核对的官方帮助列出了搜索、置顶、重命名和删除，未列出归档入口。 [Antigravity 更新日志](https://antigravity.google/changelog) · [Antigravity Web](https://antigravity.google/docs/remote-agents/) · [Gemini 对话管理](https://support.google.com/gemini/answer/13666746?hl=zh-Hans)

## 常见问题

| 现象 | 从哪里查 |
| --- | --- |
| 智能体找不到文件 | 查看会话绑定的项目和工作目录，用 `@` 引用文件，确认选中的是仓库根目录或正确的 worktree。 |
| 一直停在等待状态 | 回到会话检查是否需要审阅实施计划，或是否有终端命令等工具请求在等待处理。 |
| 模型不在菜单里或显示不可用 | 先看当前登录的账号，检查设置中的模型和额度，再对照官方模型表。 |
| 自己能打开预览，浏览器智能体打不开 | 先确认预览服务仍在运行，并核对当前入口采用内置浏览器还是本机 Chrome，以及浏览器与服务是否在同一环境。 |
| 回复说已完成，目录里看不到结果 | 确认会话是在当前检出目录还是新的 worktree，查看实际变更文件和终端日志。 |

第一次练习做到能指出“它读了哪些文件、在哪个目录改了什么、我是怎么验收的”，就可以用同样的方法处理下一次真实改动。
