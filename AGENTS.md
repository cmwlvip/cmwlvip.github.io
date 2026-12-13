# AGENTS.md - Hexo 博客协作规范

## 技术栈与环境

- **博客框架**：`Hexo 6.3.0`（Node.js v24.22.0）
- **当前主题**：`Butterfly5.5.3`

## 目录结构与修改权限

- `source/_posts/`：已发布文章存放目录。
- `source/_drafts/`：草稿存放目录。

## Front-matter

每篇文章顶部必须包含以下 YAML 元数据：
```yaml
---
title: {{ title }} 文章标题
date: {{ date }} 文章创建日期，草稿生成时同步会同步生成
tags: 
categories: 分文章类
description: 文章的摘要描述
sticky: 优先级，默认不设置
cover: 
top_img: /img/top_img00X.jpg ## 从“x、1、2、3、4、5”中随机选取一个替换 `X`
---
```

## 常用命令与安全护栏

- `hexo new draft 'title'`：用于生成草稿存放在`source/_drafts/`，默认优先生成草稿，切勿直接写入 `_posts/`。
- `hexo s --draft`：用于构建草稿预览静态网页。
- `hexo s --draft --debug`：在debug模式下构建草稿预览静态网页。
- `hexo p 'title'`：发布草稿到`source/_posts/`，只有用户明确要求发布或创建正式文章时，才将文章放入


## 常见任务标准流程

### 辅助起草文章

1. 始终在 `source/_drafts/` 下新建草稿（运行 `hexo new draft "<slug>"`，根据主题拟定英文 slug，确保 `source/_drafts/<slug>.md` 与 `source/_posts/<slug>.md` 均不存在）。
2. 补全符合规范的 `Front-matter`，撰写结构化大纲或正文。
3. 运行 `hexo g --draft` 校验无语法或渲染报错后，提示我审阅草稿。

### 润色与修改旧文

- 如果文章中需要使用数学公式，需要在 `Front-matter` 添加 `mathjax: true`
- 如果是已经发布的`_posts`的文章，需同步更新文章的 `updated`


## 安全护栏

- 严禁主动执行 `hexo deploy`、`hexo d` 或 `git push`。
- 不得修改主题代码，不得修改 hexo 代码，需要修改代码需要明确告知用户。
- 用户调整过的内容，未经允许不得随意调整。