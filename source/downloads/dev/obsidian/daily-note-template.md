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

