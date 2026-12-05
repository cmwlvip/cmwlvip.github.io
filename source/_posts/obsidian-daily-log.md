---
title: Obsidian：每日工作记录神器
tags:
  - Obsidian
  - Markdown
categories: Tools
description: 用 Obsidian 搭建 DailyLog，用来记录每天的学习、编程、工作、研究和生活。
comments: false
toc_style_simple: false
top_img: /img/top_img005.jpg
date: 2026-11-30 16:28:03
updated: 2026-12-01 20:32:13
sticky:
cover:
---


## Obsidian 简介

[Obsidian](https://obsidian.md/) 是一款以本地 Markdown 文件为基础的笔记软件。它把笔记和附件存放在一个称为「仓库」（Vault）的本地文件夹里，支持在笔记之间建立链接。

我用它做每日工作日志。每天记一页，写下做过的事、得到的结果和下一步，第二天打开就能接着做。本文以 Windows 桌面版 Obsidian 1.15.1 为例，搭建一个可套用模板、按日期回看、自动归档截图的 `DailyLog` 仓库。

<!-- more -->

## 安装与仓库配置

从官网下载 Windows 安装包并运行安装程序。

### 首次启动

首次启动时，Obsidian 提供以下选项。

- **快速开始**使用默认配置。
- **新建仓库**创建新的本地笔记库。
- **打开本地仓库**打开已有的笔记库。
- **同步远程仓库**通过 `Obsidian Sync` 同步远程仓库。

本文选择「新建仓库」。

![Obsidian 首次启动界面，显示快速开始和三个仓库入口](obsidian-daily-log/vault-picker.png)

### 创建 DailyLog 仓库

将仓库名称填为 `DailyLog`，存放位置选为 `D:\Notes`。如果 `Notes` 文件夹不存在，可以先创建。点击「创建」后，仓库路径为 `D:\Notes\DailyLog`。

仓库（Vault）就是这个本地文件夹，用于存放 Markdown 笔记、附件和 `.obsidian` 配置目录。快捷键、主题、插件等仓库设置都保存在 `.obsidian` 中。

### 主界面布局

创建并打开 `DailyLog` 仓库后，可以从三个区域找到常用功能。

- **左侧文件列表**用于新建、浏览和整理仓库里的笔记与文件夹。
- **中间笔记区**用于编辑和阅读 Markdown 笔记。
- **右侧边栏**用于显示关系图谱等辅助视图。启用 `Calendar` 后，也可以在这里查看月历。

![新仓库的主界面，左侧是文件列表，中间显示欢迎笔记，右侧是关系图谱](obsidian-daily-log/vault-workspace.png)

### 规划 `DailyLog` 目录结构

在左侧文件管理器中创建以下文件夹。

```text
DailyLog/
│
├── 01-每日记录/
│
├── 03-知识库/
│
└── 99-模板/
```

|文件夹|用途|
|---|---|
|`01-每日记录`|保存每天自动创建的日志|
|`03-知识库`|保存软件使用教程、技术资料和知识笔记|
|`99-模板`|保存每日笔记模板|

后续可以根据需要逐步扩展目录。

```text
DailyLog/
│
├── 01-每日记录/
├── 02-项目记录/
├── 03-知识库/
├── 04-每周总结/
├── 05-每月总结/
└── 99-模板/
```

## 启用核心插件

在「设置 → 核心插件」中启用「日记」和「模板」。

### 日记（Daily Notes）

日记多了，可以用 Obsidian 的「日记」核心插件按年、月自动归档。「新笔记的存放位置」填写实际的文件夹，例如 `01-每日记录`。「自定义格式」中用 `/` 分隔年份、月份和文件名。

#### 推荐配置

进入「设置 → 日记」，可以参考这组配置。

| 设置项 | 推荐值 |
| --- | --- |
| 日期格式（自定义格式） | `YYYY/MM/YYYY-MM-DD` |
| 新笔记的存放位置 | `01-每日记录` |
| 日记模板位置 | `99-模板/每日记录模板` |

模板文件在后面的「模板（Templates）」小节创建。这种格式每月用一个文件夹，文件名保留完整日期，方便查找和引用。

![按年、月归档的日记设置，存放位置为 01-每日记录](obsidian-daily-log/daily-notes-settings.png)

#### 生成后的目录结构

以 2026 年 12 月 1 日为例，生成的日记路径是 `01-每日记录/2026/12/2026-12-01.md`。

```text
01-每日记录/
├── 2026/
│   ├── 11/
│   │   └── 2026-11-19.md
│   └── 12/
│       └── 2026-12-01.md
└── 2027/
    └── 01/
        └── 2027-01-01.md
```

首次创建某年某月的日记时，Obsidian 会自动补齐对应的子文件夹。

#### 其他日期格式方案

可以按使用习惯选择不同的格式。下面的路径都以 2026 年 12 月 1 日为例，相对于所选的日记存放目录。

| 归档方式 | 自定义格式 | 生成路径 |
| --- | --- | --- |
| 中文年月目录 | `YYYY年/MM月/YYYY-MM-DD` | `2026年/12月/2026-12-01.md` |
| 月目录含完整年月 | `YYYY/YYYY-MM/YYYY-MM-DD` | `2026/2026-12/2026-12-01.md` |
| 文件名只保留日 | `YYYY/MM/DD` | `2026/12/01.md` |
| 文件名附带星期 | `YYYY/MM/YYYY-MM-DD-dddd` | `2026/12/2026-12-01-星期二.md` |
| 平铺存放 | `YYYY-MM-DD` | `2026-12-01.md` |

#### 已有日记的迁移

更改格式后，新日记会按新的路径创建。旧日记可以按需要手动整理。

1. 在「设置 → 文件与链接」中启用「自动更新内部链接」。
2. 在 Obsidian 的文件列表里把旧日记移到对应目录。如果新格式也改变了文件名，例如只保留日，一并重命名。当天已有日记时，可以先迁移这篇，再运行「打开今天的日记」，以免生成两份。
3. 迁移后打开几篇日记，检查笔记引用和图片是否正常。

### 模板（Templates）

「模板」提供在笔记中手动插入模板的命令。在「设置 → 模板」中，把「模板文件夹位置」设为 `99-模板`。

![在模板设置页的目录列表中选择 99-模板](obsidian-daily-log/templates-folder-settings.png)

在左侧文件列表中，右键 `99-模板` 文件夹，新建名为「每日记录模板」的笔记，粘贴下面的 Markdown 内容。

```markdown
## 📅 今日记录 （{{date:dddd}}）

> 按时间顺序记录今天做过的事情，不必拘泥于格式。

-  09:00 — 
- 14:00 — 
- 19:00 — 

## 🎯 今日成果

- 

## 💡 问题与思考

- 

## 📌 明日衔接todo

- [ ] 
```

`{{date:dddd}}` 会在「今日记录」标题中填入完整的星期名，中文界面下例如「星期四」。具体日期可以从日记文件名查看，如 `2026-11-19.md`。当天做过的事用带时间的普通列表记录，「明日衔接todo」用 `- [ ]` 列出待办，勾选后会变成 `- [x]`。

创建模板后，回到「设置 → 日记」，在「日记模板位置」中选择 `99-模板/每日记录模板`。

按 `Ctrl + P` 打开命令面板，运行「打开今天的日记」（`Open today's daily note`）。如果当天的笔记还没创建，Obsidian 会按当前设置创建文件并填入模板。首次使用时，检查日记路径是否符合所选的存放位置和日期格式，以及「今日记录」标题中的星期和四个栏目是否正确生成。之后修改模板会影响新建的日志，已有日志保留原来的内容。

![早期模板生成的日期笔记，顶部文件名与正文日期各显示一次](obsidian-daily-log/daily-note-template-preview.png)

## 插件

社区插件可以在「设置 → 第三方插件 → 浏览」中搜索，安装后需启用，启用后方可使用。如果仓库处于受限模式，先关闭受限模式。

### 日历（Calendar）

Obsidian 自带的每日笔记功能可以创建日期笔记，但为了方便回顾历史记录，我们安装 `Calendar` 社区插件。`Calendar` 在右侧边栏提供月历，用于按日期浏览工作日志。在社区插件中搜索 `Calendar`，安装 `Liam Cain` 开发的版本。

![社区插件搜索结果中的 Calendar，作者为 Liam Cain](obsidian-daily-log/calendar-plugin-search.png)

插件读取「日记」的日期格式、保存位置和模板设置。点击已有日志的日期会打开对应文件，也可以从尚无日志的日期发起创建。如果月历没有显示，先展开右侧边栏，再从命令面板搜索 `Calendar` 的显示命令。

![Calendar 启用后的右侧月历，当前选中 2026 年 11 月 19 日](obsidian-daily-log/calendar-sidebar.png)

### 附件重命名与清理（Advanced Rename and Delete Handler）

这个插件负责笔记重命名、移动或删除时的附件处理，具体行为由插件设置决定。它也是下一个插件 `Custom Attachment Location` 的依赖。可以在社区插件中先搜索完整名称，安装并启用。

如果已经装了 `Custom Attachment Location` 并看到 `Required plugin missing`，可以点击 `Install and enable` 安装依赖。原记录中一键安装弹出了错误提示，可以改用上述手动安装方式。安装后确认两个插件都已启用。

![Custom Attachment Location 提示缺少依赖，同时弹出一键安装失败的消息](obsidian-daily-log/attachment-dependency-error.png)

### 图片自动归档（Custom Attachment Location）

**使用本插件可以让每篇笔记自动拥有一个与笔记同名的附件文件夹，粘贴图片时自动保存到对应文件夹。**安装本插件前需要安装 `Advanced Rename and Delete Handler` 插件。

![修改前的附件设置页，Follow Obsidian attachment location 开关位于顶部](obsidian-daily-log/attachment-location-settings.png)

在社区插件中安装并启用 `Custom Attachment Location`。打开它的设置页，关闭 `Follow Obsidian attachment location`，然后在「新附件位置」（`New attachment location`）填入下面的路径。

```text
./{{noteFileName}}
```

`./` 表示笔记所在的目录，`{{noteFileName}}` 取去掉 `.md` 扩展名的文件名。如果填的是 `./assets/{{noteFileName}}`，路径中就会多一层 `assets/`。

打开当天的日志，复制一张图片并按 `Ctrl + V`。确认正文能显示图片，再检查日记所在目录里是否生成了同名附件文件夹。采用上面的按年、月归档示例时，2026 年 11 月 19 日的日记和截图可以按下面的结构存放。

```text
01-每日记录/
└── 2026/
    └── 11/
        ├── 2026-11-19.md
        └── 2026-11-19/
            └── 截图.png
```

![调整年月归档前的验证画面，左侧显示日记和同名附件目录，右侧为 Calendar 月历](obsidian-daily-log/calendar-and-attachments.png)

修改路径后，新粘贴的图片会使用新规则，已有附件仍保存在原位置。将仓库同步到另一台设备后，可以打开一篇带图日志检查原有链接，再粘贴一张新图确认保存目录。

### 后台运行与系统托盘（Background Tray）

`Background Tray` 用于在 Windows 系统托盘中保留 Obsidian 的入口。在社区插件中安装并启用后，打开 `Run in background` 和 `Create tray icon`。关闭窗口时，Obsidian 会留在后台，点击托盘图标即可重新打开窗口。

![Background Tray 设置中已开启后台运行和创建托盘图标](obsidian-daily-log/background-tray.png)

## 界面

可以给 Obsidian 换上了 `Donghang` 的 `One Dark Pro` 社区主题。它采用深灰底色，侧栏和笔记区的配色更统一，标题、链接和代码块也更容易区分，整个界面看起来更舒服。

在「设置 → 外观」中点击「管理」，搜索 `One Dark Pro`，选择 `Donghang` 的版本，安装后应用主题。

![Obsidian 社区主题页面中的 One Dark Pro，作者为 Donghang](obsidian-daily-log/obsidian-one-dark-pro-theme.png)

## 快捷键

可以在「设置 → 快捷键」中自定义一些常见的快捷键。

| 快捷键 | 操作 |
| --- | --- |
| `Ctrl + Shift + E` | 切换实时预览和源码模式 |
| `Ctrl + Shift + C` | 切换侧边栏 |

## 更多

### 自定义日记模板

日记可以分成当天填写的内容和用来回看的内容。这份模板用「项目与论文」「学习与博客」「Todo」记录当天进度，用三张可折叠的卡片回看工作、待办和收藏。顶部图标可以直接跳到对应位置。

#### 下载与配置

| 文件 | 用途 |
| --- | --- |
| [日记模板](/downloads/dev/obsidian/daily-note-template.md) | 提供日记栏目、页内导航和三张查询卡片 |
| [日记卡片样式](/downloads/dev/obsidian/daily-note-cards.css) | 调整卡片配色和查询栏的显示 |
| [my-回车续写 1.1.0](/downloads/dev/obsidian/my-entry-continuation-1.1.0.zip) | 给项目、论文和学习条目续写前缀，可选装 |

1. 把 `daily-note-template.md` 放进 `99-模板/`。在「设置 → 日记 → 日记模板位置」中选择 `99-模板/daily-note-template.md`，给新建日记使用这份模板。
2. 在「设置 → 核心插件」中启用「搜索」。模板用 `query` 代码块调用 Obsidian 搜索。示例按 `01-每日记录/YYYY/MM/` 查找月度记录，与前文的按年、月归档配置对应。
3. 把 `daily-note-cards.css` 放进仓库的 `.obsidian/snippets/`。在「设置 → 外观 → CSS 代码片段」里刷新列表并启用 `daily-note-cards`。模板顶部的 `cssclasses` 会把样式限定在采用这份模板的笔记里。

如果日记使用其他存放位置，把三个查询里的 `01-每日记录` 改成实际目录。两张月度卡片的路径也要和年、月目录的命名方式对应。例如目录名为 `2026年/12月` 时，可以把两处 `{{date:YYYY/MM}}` 改成 `{{date:YYYY年/MM月}}`。

#### 模板内容

````markdown
---
cssclasses:
  - daily-note-cards
---
 
📌 {{date:dddd}}　[[#🔬 项目与论文|🔬]] · [[#🌱 学习与博客|🌱]] · [[#✔️ Todo|✔️]] · [[#^daily-note-jump-work|🎯]] · [[#^daily-note-jump-todo|🔔]] · [[#^daily-note-jump-stars|⭐]]

## 🔬 项目与论文

- 🛠️ 项目 | 做了什么 → 结果或结论
- 📄 论文 | 写作、讨论或实验 → 进展或下一步

## 🌱 学习与博客

- 📚 学习：
- ✍️ 博客：
- 💡 思考：

## ✔️ Todo

- [ ] 

## 🔎 回看与筛选

​ ^daily-note-jump-work

> [!daily-note-month-work]- 🎯 本月工作
> 本月主线的工作  `#m-task`
>
> ```query
> path:"01-每日记录/{{date:YYYY/MM}}/" line:/^[ \t]*(?:[-*+]|\d{1,9}[.)])[ \t]+.+[ \t]+#m-task[ \t]*$/
> ```

​ ^daily-note-jump-todo

> [!todo]- 🔔 未完成跟进
> ✔️ Todo List
>
> ```query
> path:"01-每日记录/" /(?<=(?:^|\n)##[ \t]+✔️ Todo(?:[ \t]+#+)?[ \t]*\r?\n(?:(?!#{1,6}[ \t])[^\r\n]*\r?\n)*)[ \t]*[-*+][ \t]+\[ \][ \t]+(?![ \t]*(?:#todo[ \t]*)?(?:\r?\n|$))[^ \t\r\n][^\r\n]*/
> ```

​ ^daily-note-jump-stars

> [!tip]- ⭐ 本月收藏
> 回看学习心得、博客资料或链接 `#m-star`
>
> ```query
> path:"01-每日记录/{{date:YYYY/MM}}/" line:/^[ \t]*(?:[-*+]|\d{1,9}[.)])[ \t]+.+[ \t]+#m-star[ \t]*$/
> ```
````

#### 使用导航和查询卡片

顶部的星期由日记模板变量填入。🔬、🌱 和 ✔️ 跳到同一篇笔记中的标题，🎯、🔔 和 ⭐ 跳到三张卡片上方的块锚点。到达后点击卡片标题即可展开。`[!类型]-` 末尾的 `-` 表示卡片默认折叠。

| 卡片 | 收录范围和写法 |
| --- | --- |
| 🎯 本月工作 | 从该篇日记的月份目录中，收录行尾带 `#m-task` 的列表条目，包括普通列表和编号列表 |
| 🔔 未完成跟进 | 从日记目录及其子目录中，收录 `## ✔️ Todo` 下有实际内容且仍未勾选的任务 |
| ⭐ 本月收藏 | 从该篇日记的月份目录中，收录行尾带 `#m-star` 的列表条目 |

例如，把 `#m-task` 写在项目条目的末尾，就能在「本月工作」里找到这条记录。把 `- [ ] 整理会议纪要` 写在「✔️ Todo」下面，它会进入「未完成跟进」，勾选后会从结果中移除。月度查询的年月路径在创建日记时填入，打开旧日记时仍可回看那篇日记所在月份的记录。

#### 安装回车续写插件

`my-回车续写` 适用于 Obsidian 桌面版。在配置过前缀的条目末尾按 `Enter`，下一行会带上同样的前缀。空条目再按一次 `Enter` 就能结束续写。项目和论文可以各自编号，一组只有一条时用普通项目符号，添加第二条后开始编号，删回一条时恢复项目符号。

1. 解压安装包，把 `my-entry-continuation` 文件夹放进仓库的 `.obsidian/plugins/`。确认 `manifest.json` 和 `main.js` 直接位于该文件夹下。
2. 打开「设置 → 第三方插件」，刷新已安装的插件列表，启用 `my-回车续写`。插件列表仍未显示时，可以重启 Obsidian 后再查看。
3. 打开「设置 → my-回车续写」，在「续写前缀」中每行填一个前缀。把前两项也分别填入「自动编号的前缀」，再把「生效文件夹」设为 `01-每日记录`，让规则覆盖各年的月份子目录。

```text
🛠️ 项目 |
📄 论文 |
📚 学习：
```

配置后，可以在日记里写一条项目或论文记录，在行尾按 `Enter` 检查续写和编号。再展开查询卡片，确认带月度标签的条目和未勾选的待办进入了对应结果。

### 项目跟踪与周回顾

一项工作持续多天时，可以在 `02-项目记录` 下建立单独的笔记，记录目标、阶段进展和关键决定，再从每日笔记链接过去。周末按日期打开本周的日志，看看哪些问题已有结论，以及下周需要接着处理什么。

### 后续扩展方向

- **项目记录**可按长期项目建立独立笔记，集中整理目标、阶段进度、遇到的问题和重要决定。
- **每周总结**可汇总本周的工作成果、学习收获和待解决的问题，并列出下周要推进的事项。
- **每月总结**可按月整理学习成果、项目进度、时间投入、重要事件和阶段性收获。
- **自动化统计**可尝试用 `Dataview` 汇总每日笔记中的任务完成情况、工作活动和项目进度。
- **多设备同步**可比较 `Obsidian Sync`、`Git` 和个人云盘方案，按设备使用习惯和数据管理需求选择。

## 参考资料

- [Obsidian 下载](https://obsidian.md/download)
- Obsidian 官方文档 · [模板](https://obsidian.md/help/plugins/templates) · [每日笔记](https://obsidian.md/help/plugins/daily-notes) · [文件与链接设置](https://obsidian.md/help/settings)
- 社区插件 · [Calendar](https://github.com/liamcain/obsidian-calendar-plugin#usage) · [Custom Attachment Location](https://community.obsidian.md/plugins/obsidian-custom-attachment-location) · [Background Tray](https://community.obsidian.md/plugins/background-tray)
- Obsidian 功能文档 · [搜索](https://obsidian.md/help/plugins/search) · [内部链接](https://obsidian.md/help/links) · [提示框](https://obsidian.md/help/callouts) · [CSS 代码片段](https://obsidian.md/help/snippets) · [加载本地插件](https://docs.obsidian.md/Plugins/Getting%20started/Build%20a%20plugin)
