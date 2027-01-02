---
title: 深度学习：数学基础、算法原理与工程实践
date: 2026-12-17 16:46:24
tags:
  - 深度学习
  - 机器学习
  - 神经网络
  - PyTorch
  - NumPy
categories: 深度学习
description: 从线性代数、概率统计与机器学习基础出发，结合交互实验、手算例题与 PyTorch 代码贯通深度神经网络架构与工程调优。
comments: false
toc_style_simple: false
top_img: /img/top_img005.jpg
mathjax: true
sticky:
cover:
---

<style>
.dl-lab iframe { display:block; width:100%; border:0; margin:1.2em 0; }
img.dl-figure { display:block; width:auto; max-width:100%; height:auto; margin:1em auto; }
@media (prefers-color-scheme: light) {
  html[data-theme="dark"] img.dl-figure { background:#eef4f9; padding:8px; border-radius:8px; }
}
@media (prefers-color-scheme: dark) {
  html[data-theme="light"] img.dl-figure { background:#1c2530; padding:8px; border-radius:8px; }
}
.dl-anchor, .dl-lab, #dlref { display:block; scroll-margin-top:86px; }
#article-container mjx-container[display="true"] { max-width:100%; overflow-x:auto; overflow-y:hidden; padding:.45em 0; }
.dl-graphic { overflow-x:auto; margin:1.3em 0; }
.dl-graphic img.dl-figure { margin:0 auto; min-width:460px; border-radius:8px; }
.dl-graphic img[src*="digits.svg"] { min-width:0; width:100%; max-width:600px; }
</style>

深度学习表面上是层层堆叠的神经网络，拆到底层却始终绕不开四个基本问题：**数据如何表示为张量并高效运算？怎样定义目标与不确定性？误差怎样沿计算图反向传播？当网络变深或样本受限时，架构与训练策略如何适配数据结构？** 本笔记以「直觉引入 → 核心公式 → 避坑提醒 → 交互实验/配图 → 手算与代码核验」的方式，把核心原理整理成好理解、易上手的知识模块。

<!-- more -->

<img class="dl-figure" src="deep-learning-500-interactive/course-roadmap.svg" alt="深度学习知识体系学习路线图：地基篇、核心篇、架构篇与实战篇">

| 模块划分 | 贯穿的核心问题 | 核心知识点与交互实验 |
| --- | --- | --- |
| [数学基础](#dl-ch1) | 张量、范数、矩阵分解与概率分布怎样支撑机器学习建模？ | 张量与范数归纳；正定与 SVD；偏导数；六类概率分布；条件独立与数字特征（含 2 个交互实验） |
| [机器学习基础](#dl01) | 从回归、分类、评估到降维、核方法与树集成，传统机器学习怎样建模与选型？ | 学习范式；交叉熵与梯度下降实验；ROC/AUC 与代价曲线；PCA/LDA 投影实验；SVM；决策树/RF/GBDT；贝叶斯与 EM；聚类 |
| [神经网络与反向传播](#dl06) | 为什么多层线性变换必须配合激活函数？梯度如何传回每一层？ | 异或分类边界实验；计算图与逐节点反传实验；梯度消失/爆炸、权重初始化、BN/LN/GN 与 Dropout |
| [空间、序列与生成架构](#dl09) | 卷积、门控循环、注意力与生成对抗分别利用了什么结构假设？ | 卷积滑窗与参数量计算器；经典 CNN 演进与残差；RNN/LSTM/GRU；注意力遮罩实验；VAE/GAN/扩散 |
| [PyTorch 实战、迁移与诊断](#dl14) | 如何完成端到端训练、在小样本上微调，并系统排查训练故障？ | NumPy 与 Autograd 梯度对账；MNIST 完整训练与错例复盘；冻结/微调对照；学习率调度器实验 |
| [附录与实验导航](#dlref) | 遇到常用符号、公式或想直接跳转交互实验时去哪找？ | 核心符号与公式速查表；十二个交互实验直达入口；经典文献与实现参考 |

{% hideToggle 符号约定与运行环境 %}

- **代数记号**：标量用斜体字母（如 `$x, \lambda$`）；向量用粗体小写字母（如 `$\boldsymbol{x}$`，理论公式默认列向量，批量数据矩阵 `$\boldsymbol{X} \in \mathbb{R}^{B \times n}$` 按行存放样本）；矩阵用粗体大写字母（如 `$\boldsymbol{A} \in \mathbb{R}^{m \times n}$`）；三阶及以上张量用无衬线大写字母（如 `$\mathsf{A}$`）。
- **概率记号**：离散型概率质量函数（PMF）用大写 `$P(\cdot)$`，连续型概率密度函数（PDF）用小写 `$p(\cdot)$`；数学期望、方差、协方差分别记作 `$\mathbb{E}[\cdot]$`、`$\operatorname{Var}(\cdot)$`、`$\operatorname{Cov}(\cdot,\cdot)$`。
- **代码环境**：页面内嵌的十二个交互实验可直接在浏览器中拖动调参；基础数学与手写反传代码仅依赖 `NumPy`，实战章节使用 `PyTorch` 与 `torchvision`。

{% endhideToggle %}

---

<a class="dl-anchor" id="dl-ch1"></a>

## 数学基础：线性代数、微积分与概率统计

进入具体模型与训练算法之前，先打牢三块数学地基：线性代数负责**表示数据与拆解空间变换**（张量、矩阵乘法、范数、正定性与奇异值分解），微积分负责**刻画参数微调时的局部变化率**（导数与偏导数），概率论与数理统计则负责**量化噪声、推导损失函数并描述变量间的依赖结构**（随机变量、常见分布族、条件独立性与数字特征）。

### 标量、向量、矩阵与张量运算

在计算机里，无论是房价特征、语音波形还是彩色图像，进入模型前都要排成规则的数值网格。按**坐标轴的个数（阶数，Order / Rank）**由低到高，线性代数与深度学习中的核心数据对象依次递进：

| 对象 | 张量阶数 | 记号与索引示例 | 几何/物理直觉比喻 | 深度学习典型实例 |
| --- | --- | --- | --- | --- |
| **标量（Scalar）** | `$0$` 阶 | 斜体小写 `$s \in \mathbb{R}$` | 只知道一根棍子的**长度**，不知道朝向 | 单步损失值 `loss`、学习率 `$\eta$` |
| **向量（Vector）** | `$1$` 阶 | 粗体小写 `$\boldsymbol{x} = (x_1, x_2, \dots, x_n)^\top$` | 既知道棍子的长度，也知道它**指向前还是后** | 单个样本的 `$n$` 维特征向量、偏置 `$\boldsymbol{b}$` |
| **矩阵（Matrix）** | `$2$` 阶 | 粗体大写 `$\boldsymbol{A} \in \mathbb{R}^{m \times n}$`，元素 `$A_{i,j}$` | 二维数据表（行表样本对象、列表特征属性）或线性变换 | 批量展平样本 `$\boldsymbol{X}_{B \times 784}$`、全连接层权重 `$\boldsymbol{W}$` |
| **张量（Tensor）** | `$k$` 阶 | `$\mathsf{A}$`，元素 `$\mathsf{A}_{i,j,k,\dots}$` | 不仅知长度与前后指向，还知**上下与左右的偏转状态** | 图像批次 `$[B, C, H, W]$`、序列特征 `$[B, T, D]$` |

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/shape.svg" alt="B 表示批大小：展平只改变排列方式（像素总数不变），再经矩阵乘法映射为十类分数"></div>

#### 张量与矩阵的区别与联系

初学者常问「张量不就是多维数组吗，和矩阵有什么区别？」可以从**代数推广**、**几何本质**和**工程框架**三个层面区分：

1. **代数视角（维数递推与特例包含）**：向量是一维有序“表格”，矩阵是二维纵横“表格”，`$k$` 阶张量则是分布在 `$k$` 维规则坐标网格中的数组。反过来，低阶对象都可看作矩阵的退化特例——标量可视为 `$1 \times 1$` 矩阵，三维行/列向量也可分别视为 `$1 \times 3$` 或 `$3 \times 1$` 矩阵。
2. **几何与物理视角（坐标不变性）**：几何意义上的向量与张量是**不随参照系（坐标系）选取而改变的客观几何量**。当基底发生旋转或缩放时，张量本身代表的物理作用不变，只是它在当前坐标系下的表示分量（例如二阶张量在三维空间中常借用 `$3 \times 3$` 矩阵表达）会遵循严格的协变/逆变法则同步变换。
3. **深度学习框架视角**：PyTorch 或 TensorFlow 中的 `Tensor` 是对多维数组的工程实现，除了承载任意阶数值网格外，还额外绑定了设备位置（CPU/GPU）与自动求导计算图信息。

{% note warning %}

**易错区分：「四阶（维）张量」与「784 维向量」中的“维”不是一回事**

- 说图像批次 `[4, 1, 28, 28]` 是**四维（更严谨称四阶）张量**，指的是它有 **4 个坐标轴**（`ndim = 4`：批次、通道、高、宽）。
- 说展平后的手写图片是 **784 维向量**，指的是这根一阶张量沿唯一坐标轴有 **784 个分量**（`shape = (784,)`）。遇到歧义时，直接写出张量形状（Shape）最清晰。

{% endnote %}

#### 矩阵与向量相乘的双重视角

设 `$\boldsymbol{A} \in \mathbb{R}^{m \times n}$` 为 `$m$` 行 `$n$` 列的矩阵，`$\boldsymbol{x} \in \mathbb{R}^{n \times 1}$` 为 `$n$` 维列向量（`$n$` 行 `$1$` 列）。两者相乘的前提是**矩阵的列数等于向量的行数**（内维 `$n$` 一致），结果是一个 **`$m$` 维列向量** `$\boldsymbol{y} = \boldsymbol{A}\boldsymbol{x} \in \mathbb{R}^{m \times 1}$`。同一运算可以从行、列两个互补角度理解：

$$
\underbrace{\begin{bmatrix} —\ \boldsymbol{a}_{1,:}^\top\ — \\ \vdots \\ —\ \boldsymbol{a}_{m,:}^\top\ — \end{bmatrix}}_{m \times n}
\underbrace{\begin{bmatrix} x_1 \\ \vdots \\ x_n \end{bmatrix}}_{n \times 1}
=
\underbrace{\begin{bmatrix} \boldsymbol{a}_{1,:}^\top \boldsymbol{x} \\ \vdots \\ \boldsymbol{a}_{m,:}^\top \boldsymbol{x} \end{bmatrix}}_{m \times 1}
\quad \Longleftrightarrow \quad
\boldsymbol{A}\boldsymbol{x} = x_1 \boldsymbol{a}_{:,1} + x_2 \boldsymbol{a}_{:,2} + \dots + x_n \boldsymbol{a}_{:,n}.
$$

- **行视角（逐行点乘 / 特征匹配）**：把 `$\boldsymbol{A}$` 的每一行看作一个长度为 `$n$` 的行向量 `$\boldsymbol{a}_{i,:}^\top$`，依次与 `$\boldsymbol{x}$` 做点乘（内积）`$y_i = \sum_{j=1}^n A_{i,j} x_j$`。在神经网络线性层中，这相当于用 `$m$` 组不同的检测模板同时给同一个输入样本打分。
- **列视角（列向量的线性组合 / 空间投影）**：以 `$x_1, \dots, x_n$` 为组合系数，把 `$\boldsymbol{A}$` 的 `$n$` 个列向量叠加成 `$m$` 维空间中的新向量。这揭示了 `$\boldsymbol{y}$` 必定落在 `$\boldsymbol{A}$` 的列空间（Column Space）内。

当一次输入 `$B$` 个样本排成行矩阵 `$\boldsymbol{X} \in \mathbb{R}^{B \times n}$`、`$d$` 个输出单元的权重按列排成 `$\boldsymbol{W} \in \mathbb{R}^{n \times d}$` 时，加上沿样本轴广播的偏置 `$\boldsymbol{b} \in \mathbb{R}^{d}$`，一次矩阵乘法 `$\boldsymbol{Z} = \boldsymbol{X}\boldsymbol{W} + \boldsymbol{b} \in \mathbb{R}^{B \times d}$` 即可并行算出全部样本在全部输出通道上的得分。

---

### 向量范数与矩阵范数归纳

在优化与正则化中，我们经常需要把一个向量或矩阵压缩成一个非负实数来衡量它的“大小”——例如衡量预测误差有多大、限制权重不要膨胀、判断梯度是否爆炸。满足**非负正定性**（`$\lVert \boldsymbol{x} \rVert \ge 0$` 且仅零元取 `$0$`）、**绝对齐次性**（`$\lVert \alpha \boldsymbol{x} \rVert = \lvert \alpha \rvert \lVert \boldsymbol{x} \rVert$`）和**三角不等式**（`$\lVert \boldsymbol{x} + \boldsymbol{y} \rVert \le \lVert \boldsymbol{x} \rVert + \lVert \boldsymbol{y} \rVert$`）的长度度量称为**范数（Norm）**。

#### 向量范数全景与手算核对

一般向量 `$L_p$` 范数定义为 `$\lVert \boldsymbol{x} \rVert_p = \left(\sum_{i=1}^N \lvert x_i \rvert^p\right)^{1/p}$`（`$p \ge 1$`）。以向量 `$\boldsymbol{a} = [-5,\ 6,\ 8,\ -10]^\top$` 为例，各常见范数的定义、手算结果及深度学习用途汇总如下：

| 名称与记号 | 计算公式 | 代入 `$\boldsymbol{a} = [-5, 6, 8, -10]^\top$` | 深度学习核心用途与性质 |
| --- | --- | --- | --- |
| **`$L_1$` 范数** `$\lVert \boldsymbol{x} \rVert_1$` | `$\sum_{i=1}^N \lvert x_i \rvert$` | `$5 + 6 + 8 + 10 = \mathbf{29}$` | 曼哈顿距离；Lasso / `$L_1$` 正则促进权重稀疏 |
| **`$L_2$` 范数** `$\lVert \boldsymbol{x} \rVert_2$` | `$\sqrt{\sum_{i=1}^N \lvert x_i \rvert^2}$` | `$\sqrt{25 + 36 + 64 + 100} = \sqrt{225} = \mathbf{15}$` | 欧氏长度；权重衰减（Weight Decay）与梯度范数裁剪 |
| **正无穷范数** `$\lVert \boldsymbol{x} \rVert_{+\infty}$` | `$\max_{1 \le i \le N} \lvert x_i \rvert$` | `$\max(5, 6, 8, 10) = \mathbf{10}$` | 最大分量幅度；对抗样本攻击常用 `$L_\infty$` 扰动预算 |
| **负无穷记号** `$\lVert \boldsymbol{x} \rVert_{-\infty}$` | `$\min_{1 \le i \le N} \lvert x_i \rvert$` | `$\min(5, 6, 8, 10) = \mathbf{5}$` | 最小绝对分量（注：违反三角不等式，非严格范数） |
| **`$L_0$` 稀疏计数** `$\lVert \boldsymbol{x} \rVert_0$` | `$\sum_{i=1}^N \mathbb{I}(x_i \neq 0)$` | `$4$` 个元素均非零，结果为 **`$4$`** | 非零元素个数，直接度量稀疏度（非凸不可导，非严格范数） |

<img class="dl-figure" src="deep-learning-500-interactive/norms-svd.svg" alt="左图对比二维空间 L1 菱形、L2 圆形与 L无穷正方形单位球；右图展示截断奇异值分解低秩近似">

观察上图左侧的二维单位球 `$\{\boldsymbol{x} : \lVert \boldsymbol{x} \rVert_p = 1\}$`：`$L_2$` 单位球是光滑圆周，而 **`$L_1$` 单位球是四个尖角恰好落在坐标轴上的菱形**。当损失函数的等高线向外扩张去接触约束边界时，撞上菱形坐标轴尖角（如 `$(1, 0)$` 或 `$(0, 1)$`，即令另一维权重精确等于 `$0$`）的概率远高于光滑圆面——这就是 `$L_1$` 正则能够充当 `$L_0$` 最优凸近似、自动产生**稀疏解**的几何根源。

#### 矩阵范数的两大谱系

矩阵 `$\boldsymbol{A} \in \mathbb{R}^{m \times n}$` 既有“二维数表”属性，又有“线性算子”属性，因此矩阵范数分为两大家族：**算子诱导范数**（衡量矩阵能把单位向量最多拉伸多少倍：`$\lVert \boldsymbol{A} \rVert_p := \sup_{\boldsymbol{x} \neq \boldsymbol{0}} \frac{\lVert \boldsymbol{A}\boldsymbol{x} \rVert_p}{\lVert \boldsymbol{x} \rVert_p}$`）与**逐元素 / 奇异值范数**（把矩阵按元素或按奇异值直接聚合）。

以 `$2 \times 3$` 矩阵 `$\boldsymbol{A} = \begin{bmatrix} -1 & 2 & -3 \\ 4 & -6 & 6 \end{bmatrix}$` 为例，九种常见矩阵范数逐一核对如下：

| 类别 | 矩阵范数名称与记号 | 计算法则 | 代入 `$\boldsymbol{A} = [-1, 2, -3;\ 4, -6, 6]$` 逐步复算 | 典型建模用途 |
| --- | --- | --- | --- | --- |
| **诱导范数** | **矩阵 `$1$`-范数（列和范数）** `$\lVert \boldsymbol{A} \rVert_1$` | `$\max_{1 \le j \le n} \sum_{i=1}^m \lvert a_{ij} \rvert$` | 三列绝对值和为 `$[5, 8, 9]$`，取最大得 **`$9$`** | 算子在 `$L_1$` 度量下的最大增益 |
| **诱导范数** | **矩阵 `$\infty$`-范数（行和范数）** `$\lVert \boldsymbol{A} \rVert_\infty$` | `$\max_{1 \le i \le m} \sum_{j=1}^n \lvert a_{ij} \rvert$` | 两行绝对值和为 `$[6, 16]$`，取最大得 **`$16$`** | 算子在 `$L_\infty$` 度量下的最大增益 |
| **诱导范数** | **矩阵 `$2$`-范数（谱范数）** `$\lVert \boldsymbol{A} \rVert_2$` | `$\sqrt{\lambda_{\max}(\boldsymbol{A}^\top \boldsymbol{A})} = \sigma_{\max}(\boldsymbol{A})$` | `$\lambda_{\max}(\boldsymbol{A}^\top\boldsymbol{A}) \approx 101.2494$`，开方得 **`$10.0623$`** | 控制网络层的 Lipschitz 常数（如 GAN 谱归一化） |
| **奇异值类** | **核范数（迹范数）** `$\lVert \boldsymbol{A} \rVert_*$` | `$\sum_{k=1}^{\min(m,n)} \sigma_k(\boldsymbol{A})$` | 奇异值为 `$10.0623$` 与 `$0.8664$`，相加得 **`$10.9287$`** | 矩阵秩 `$\operatorname{rank}(\boldsymbol{A})$` 的凸近似，用于**低秩恢复** |
| **逐元素类** | **Frobenius 范数（`$F$` 范数）** `$\lVert \boldsymbol{A} \rVert_F$` | `$\sqrt{\sum_{i=1}^m \sum_{j=1}^n \lvert a_{ij} \rvert^2} = \sqrt{\sum_k \sigma_k^2}$` | `$\sqrt{1+4+9+16+36+36} = \sqrt{102} \approx \mathbf{10.0995}$` | 最常用的权重矩阵正则项（光滑凸函数，易求导） |
| **逐元素类** | **矩阵 `$L_0$` 计数** | 非零元素总个数 | `$6$` 个位置全非零，结果为 **`$6$`** | 度量权重剪枝后的整体稀疏度 |
| **逐元素类** | **矩阵逐元素 `$L_1$` 范数** | `$\sum_{i=1}^m \sum_{j=1}^n \lvert a_{ij} \rvert$` | `$1+2+3+4+6+6 = \mathbf{22}$` | `$L_0$` 的凸松弛，诱导非结构化元素级稀疏 |
| **混合分组** | **`$L_{2,1}$` 范数** `$\lVert \boldsymbol{A} \rVert_{2,1}$` | `$\sum_{j=1}^n \sqrt{\sum_{i=1}^m a_{ij}^2}$`（先列 `$L_2$` 再求和） | `$\sqrt{17} + \sqrt{40} + \sqrt{45} \approx \mathbf{17.1559}$` | **结构化稀疏 / 特征选择**（整列权重协同归零） |
| **逐元素类** | **逐元素 `$p$`-范数** `$\lVert \boldsymbol{A} \rVert_{p,\text{elem}}$` | `$\left(\sum_{i=1}^m \sum_{j=1}^n \lvert a_{ij} \rvert^p\right)^{1/p}$` | `$p=2$` 时即退化为 `$F$` 范数 `$10.0995$` | 把矩阵展平为长向量后的向量 `$L_p$` 范数 |

{% note warning %}

**高频混淆：矩阵 `$2$`-范数（谱范数） `$\neq$` 矩阵 `$F$`-范数！**

不少资料口头上把 Frobenius 范数俗称为“矩阵的 `$L_2$` 范数”，但在线性代数与 `np.linalg.norm(A, ord=2)` 中，**`ord=2` 计算的是谱范数 `$\sigma_{\max}(\boldsymbol{A}) \approx 10.0623$`**（只取最大奇异值），而 **`ord='fro'` 计算的才是全体元素平方和开根号的 `$F$` 范数 `$\sqrt{\sum \sigma_k^2} \approx 10.0995$`**。只有当矩阵秩为 `$1$`（其余奇异值全为 `$0$`）时，两者才相等。

{% endnote %}

用一段简短的 `NumPy` 代码即可一次性复核上面两张表里的全部手算数值：

```python
import numpy as np

a = np.array([-5., 6., 8., -10.])
print("向量范数 L1, L2, L_inf, L_-inf, L0:",
      np.linalg.norm(a, 1), np.linalg.norm(a, 2),
      np.linalg.norm(a, np.inf), np.linalg.norm(a, -np.inf), np.count_nonzero(a))
# 输出: 29.0  15.0  10.0  5.0  4

A = np.array([[-1., 2., -3.],
              [ 4., -6., 6.]])
print("诱导 1 / 2(谱) / inf 范数:",
      np.linalg.norm(A, 1), round(np.linalg.norm(A, 2), 4), np.linalg.norm(A, np.inf))
print("核范数 / F 范数 / 逐元素 L1 / L2,1 范数:",
      round(np.linalg.norm(A, "nuc"), 4), round(np.linalg.norm(A, "fro"), 4),
      np.abs(A).sum(), round(np.linalg.norm(A, axis=0).sum(), 4))
# 输出:
# 诱导 1 / 2(谱) / inf 范数: 9.0  10.0623  16.0
# 核范数 / F 范数 / 逐元素 L1 / L2,1 范数: 10.9287  10.0995  22.0  17.1559
```

---

### 正定矩阵、特征值分解与奇异值分解

理解了矩阵如何度量大小，下一步要拆开矩阵内部，看它**沿哪些主方向拉伸空间**，以及它对应的二次曲面**是否朝所有方向严格向上弯曲**。

#### 如何判断一个矩阵为正定

讨论正定性时，默认针对 **`$n$` 阶实对称矩阵 `$\boldsymbol{A} = \boldsymbol{A}^\top \in \mathbb{R}^{n \times n}$`**。若对任意非零向量 `$\boldsymbol{x} \neq \boldsymbol{0}$`，二次型恒满足

$$
\boldsymbol{x}^\top \boldsymbol{A} \boldsymbol{x} > 0,
$$

则称 `$\boldsymbol{A}$` 为**正定矩阵（Positive Definite Matrix）**（若改为 `$\ge 0$` 则称**半正定**）。在深度学习中，正定矩阵直接出现在两处核心场景：一是极小点处**海森矩阵（Hessian）正定**保证损失曲面在该点周围呈严格碗状谷底；二是**多维高斯分布的协方差矩阵 `$\boldsymbol{\Sigma}$` 必须对称正定**，密度函数中的 `$\det(\boldsymbol{\Sigma})$` 与 `$\boldsymbol{\Sigma}^{-1}$` 才有意义。

对于 `$n$` 阶实对称矩阵 `$\boldsymbol{A}$`，以下 **7 条判别条件彼此充要（完全等价）**：

1. **顺序主子式全大于 `$0$`**（Sylvester 准则）：从左上角依次切出的 `$1 \times 1, 2 \times 2, \dots, n \times n$` 子方阵行列式 `$D_1 > 0, D_2 > 0, \dots, D_n > 0$`（手算 `$2 \times 2$` 或 `$3 \times 3$` 矩阵最快）；
2. **全部特征值严格为正**：`$\lambda_1, \lambda_2, \dots, \lambda_n > 0$`；
3. **满秩分解 / Cholesky 分解判据**：存在可逆矩阵 `$\boldsymbol{C}$` 使得 `$\boldsymbol{A} = \boldsymbol{C}^\top \boldsymbol{C}$`（数值计算中通常直接尝试 Cholesky 分解 `$\boldsymbol{A} = \boldsymbol{L}\boldsymbol{L}^\top$`，能成功分解即为正定）；
4. **正惯性指数等于 `$n$`**（二次型化为平方和标准形后，`$n$` 个平方项系数全为正）；
5. **标准形中主对角线元素全为正**；
6. **合同于单位矩阵 `$\boldsymbol{I}_n$`**（即规范形为单位矩阵 `$\boldsymbol{I}_n$`）；
7. **是某组线性无关基向量的度量矩阵（Gram 矩阵）**，即存在线性无关基 `$\{\boldsymbol{e}_1, \dots, \boldsymbol{e}_n\}$` 使 `$A_{ij} = \langle \boldsymbol{e}_i, \boldsymbol{e}_j \rangle$`。

{% note info %}

**手算避坑：判断「半正定」不能只看顺序主子式！**

顺序主子式 `$D_k > 0$` 是**正定**的充要条件，但把 `$>$` 改成 `$\ge$` 并不能判定**半正定**！例如对角阵 `$\boldsymbol{A} = \operatorname{diag}(0, -1)$`，其一阶顺序主子式 `$D_1 = 0 \ge 0$`、二阶顺序主子式 `$D_2 = 0 \ge 0$`，但它有一个负特征值 `$-1$`（不定/半负定）。判定半正定必须检查**所有主子式**（任意抽选相同行列构成的子行列式）均 `$\ge 0$`。

{% endnote %}

#### 特征值分解（EVD）与特征向量

对于**方阵** `$\boldsymbol{A} \in \mathbb{R}^{n \times n}$`，若非零向量 `$\boldsymbol{v}$` 在左乘 `$\boldsymbol{A}$` 后**方向保持不变**（仅发生尺度伸缩，含反向）：

$$
\boldsymbol{A}\boldsymbol{v} = \lambda \boldsymbol{v},
$$

则称 `$\boldsymbol{v}$` 为 `$\boldsymbol{A}$` 的**特征向量**（指明变换的不变主方向“是什么”），标量 `$\lambda$` 为对应的**特征值**（衡量该方向的变化幅度“有多重要”）。若 `$n$` 阶方阵拥有 `$n$` 个线性无关的特征向量，排成矩阵 `$\boldsymbol{Q} = [\boldsymbol{v}_1, \dots, \boldsymbol{v}_n]$`，并将特征值从大到小排在对角阵 `$\boldsymbol{\Lambda} = \operatorname{diag}(\lambda_1, \dots, \lambda_n)$` 上，即可写出**特征值分解**：

$$
\boldsymbol{A} = \boldsymbol{Q}\boldsymbol{\Lambda}\boldsymbol{Q}^{-1}.
$$

特别地，当 `$\boldsymbol{A}$` 为**实对称矩阵**时，不同特征向量可取为两两正交的单位向量（`$\boldsymbol{Q}^{-1} = \boldsymbol{Q}^\top$`），分解简化为正交旋转—轴向缩放—逆旋转三步：`$\boldsymbol{A} = \boldsymbol{Q}\boldsymbol{\Lambda}\boldsymbol{Q}^\top = \sum_{i=1}^n \lambda_i \boldsymbol{v}_i \boldsymbol{v}_i^\top$`。

#### 奇异值分解（SVD）及奇异值与特征值的关系

特征值分解只能用于方阵，而深度学习中的样本矩阵 `$\boldsymbol{X}_{B \times n}$` 或跨维权重矩阵 `$\boldsymbol{W}_{n \times d}$` 往往是长方形矩阵。**奇异值分解（Singular Value Decomposition, SVD）**适用于**任意形状的矩阵 `$\boldsymbol{A} \in \mathbb{R}^{m \times n}$`**：

$$
\boldsymbol{A}_{m \times n} = \boldsymbol{U}_{m \times m} \boldsymbol{\Sigma}_{m \times n} \boldsymbol{V}_{n \times n}^\top,
$$

其中 `$\boldsymbol{U}$`（列为**左奇异向量** `$\boldsymbol{u}_i$`）和 `$\boldsymbol{V}$`（列为**右奇异向量** `$\boldsymbol{v}_i$`）均为正交矩阵，`$\boldsymbol{\Sigma}$` 除主对角线上的非负**奇异值** `$\sigma_1 \ge \sigma_2 \ge \dots \ge \sigma_r > 0$`（`$r = \operatorname{rank}(\boldsymbol{A})$`）外其余元素全为 `$0$`。

**奇异值与特征值究竟怎样对应？** 不妨用三行代数直接证出它们的关系：用 `$\boldsymbol{A}^\top$` 左乘 `$\boldsymbol{A}$`，利用 `$\boldsymbol{U}^\top \boldsymbol{U} = \boldsymbol{I}_m$` 消去 `$\boldsymbol{U}$`，立即得到实对称半正定矩阵 `$\boldsymbol{A}^\top \boldsymbol{A}$` 的正交特征分解：

$$
\boldsymbol{A}^\top \boldsymbol{A}
= (\boldsymbol{V}\boldsymbol{\Sigma}^\top \boldsymbol{U}^\top)(\boldsymbol{U}\boldsymbol{\Sigma}\boldsymbol{V}^\top)
= \boldsymbol{V}(\boldsymbol{\Sigma}^\top \boldsymbol{\Sigma})\boldsymbol{V}^\top
\quad \Longrightarrow \quad
(\boldsymbol{A}^\top \boldsymbol{A})\boldsymbol{v}_i = \sigma_i^2 \boldsymbol{v}_i.
$$

同理计算 `$\boldsymbol{A}\boldsymbol{A}^\top = \boldsymbol{U}(\boldsymbol{\Sigma}\boldsymbol{\Sigma}^\top)\boldsymbol{U}^\top$` 可得 `$(\boldsymbol{A}\boldsymbol{A}^\top)\boldsymbol{u}_i = \sigma_i^2 \boldsymbol{u}_i$`。由此得到三条核心对应关系：

1. **右奇异向量 `$\boldsymbol{v}_i$`** 就是 `$\boldsymbol{A}^\top \boldsymbol{A}$` 的正交特征向量；
2. **左奇异向量 `$\boldsymbol{u}_i$`** 就是 `$\boldsymbol{A}\boldsymbol{A}^\top$` 的正交特征向量，且满足 `$\boldsymbol{u}_i = \dfrac{1}{\sigma_i}\boldsymbol{A}\boldsymbol{v}_i$`（对所有 `$\sigma_i > 0$`）；
3. **非零奇异值 `$\sigma_i$` 等于 `$\boldsymbol{A}^\top \boldsymbol{A}$`（或 `$\boldsymbol{A}\boldsymbol{A}^\top$`）非零特征值的算术平方根**：`$\sigma_i = \sqrt{\lambda_i(\boldsymbol{A}^\top \boldsymbol{A})}$`。注意仅当 `$\boldsymbol{A}$` 本身是**实对称半正定方阵**时，才有 `$\sigma_i(\boldsymbol{A}) = \lambda_i(\boldsymbol{A})$`。

在实际图像与表示矩阵中，奇异值 `$\sigma_i$` 通常衰减极快（前 `$1\% \sim 10\%$` 的奇异值往往承载了 `$99\%$` 以上的能量）。只保留前 `$r$` 个最大奇异值（`$r \ll \min(m, n)$`），即得到**截断奇异值分解（低秩近似）**：

$$
\boldsymbol{A}_{m \times n} \approx \boldsymbol{U}_{m \times r}\boldsymbol{\Sigma}_{r \times r}\boldsymbol{V}_{r \times n}^\top = \sum_{i=1}^r \sigma_i \boldsymbol{u}_i \boldsymbol{v}_i^\top.
$$

由 Eckart–Young 定理，这是在谱范数和 Frobenius 范数意义下误差最小的秩-`$r$` 近似——无论是主成分分析（PCA）降维、图像压缩，还是大模型微调中的低秩适配（LoRA 用两个窄矩阵乘积近似增量权重），底层都在利用这一低秩结构。

下面通过交互实验直观观察 `$2 \times 2$` 矩阵如何把输入单位圆映射为输出椭圆，并实时核对正定主子式、奇异值与三大矩阵范数：

<div class="dl-lab" id="lab-matrix" data-title="二维矩阵变换、正定判别与 SVD 实验室"><iframe title="二维矩阵变换、正定判别与 SVD 实验室" loading="lazy" src="lab.html?demo=matrix" height="430"></iframe></div>

- 先看默认的**实对称正定**预设：`$D_1 = 1.8 > 0,\ D_2 = 1.67 > 0$`，两个特征值均为正；蓝、绿两根正交主轴旋转前后方向一致。
- 切到**实对称不定（鞍面）**：`$D_2 = -2.14 < 0$`，一个方向拉伸、另一方向翻转，对应损失曲面上的鞍点；但注意奇异值 `$\sigma_1, \sigma_2$` 依然非负。
- 切到**秩亏退化（`$r=1$`）**：两列成比例，`$\sigma_2 = 0$`，整个二维单位圆被拍扁成一条线段，此时谱范数、`$F$` 范数与核范数三者完全相等！

---

### 导数、偏导数与多维局部变化率

有了矩阵与损失函数后，参数应该朝哪边调、调多少？微积分用**导数**与**偏导数**精确回答“自变量微调一点点时，函数值随之改变的瞬时比率”。

#### 导数的定义与物理、几何意义

在一元函数 `$y = f(x)$` 中，只有一个自变量变动。借用物理学中的运动过程最容易建立直觉：设路程关于时间的函数为 `$s(t)$`，在时刻 `$t_0$` 到 `$t_0 + \Delta t$` 之间，平均速度为 `$\bar v = \dfrac{\Delta s}{\Delta t} = \dfrac{s(t_0 + \Delta t) - s(t_0)}{\Delta t}$`。当时间间隔无限缩短（`$\Delta t \to 0$`）时，平均速度的极限就是 `$t_0$` 时刻的**瞬时速度**。一般地，若极限

$$
f'(x_0) = \lim_{\Delta x \to 0} \frac{\Delta y}{\Delta x} = \lim_{\Delta x \to 0} \frac{f(x_0 + \Delta x) - f(x_0)}{\Delta x}
$$

存在，则称其为 `$y = f(x)$` 在 `$x_0$` 处的**导数**，常见等价记号有 `$f'(x_0)$`、`$\left. y' \right|_{x=x_0}$`、`$\left.\dfrac{\mathrm dy}{\mathrm dx}\right|_{x=x_0}$` 或 `$\left.\dfrac{\mathrm df(x)}{\mathrm dx}\right|_{x=x_0}$`。几何上，它就是平面曲线 `$y = f(x)$` 在点 `$(x_0, f(x_0))$` 处**切线的斜率**。

#### 偏导数的计算及与导数的区别

当自变量不止一个时（例如神经网络成千上万个权重，或最简单的二元函数 `$z = f(x, y)$`），图像从一条平面**曲线**变成了一张空间**曲面**。曲线上一点只有一条切线，而**曲面上一点沿不同水平方向切过去有无数条切线**。如果我们先把 `$y$` 冻结在常数 `$y_0$`，相当于拿平面 `$y = y_0$` 去截曲面 `$z = f(x, y)$` 得到一条单变量截线 `$f(x, y_0)$`——这条截线在 `$x = x_0$` 处的切线斜率，就是函数关于 `$x$` 的**偏导数（Partial Derivative）**：

$$
f_x(x_0, y_0) = \left.\frac{\partial z}{\partial x}\right|_{\substack{x=x_0 \\ y=y_0}} = \lim_{\Delta x \to 0} \frac{f(x_0 + \Delta x, y_0) - f(x_0, y_0)}{\Delta x}.
$$

求偏导的实操规则非常直接：**对哪个变量求偏导，就把其余自变量一律视作常数，直接套用一元求导法则**。例如对 `$z = 3x^2 + xy$`：

- 求关于 `$x$` 的偏导时，`$y$` 视作常数系数，故 `$z_x = \dfrac{\partial z}{\partial x} = 6x + y$`；
- 求关于 `$y$` 的偏导时，`$3x^2$` 视作常数项（导数为 `$0$`）、`$x$` 视作系数，故 `$z_y = \dfrac{\partial z}{\partial y} = x$`。

| 对比维度 | 一元导数 `$\dfrac{\mathrm dy}{\mathrm dx}$` | 多元偏导数 `$\dfrac{\partial z}{\partial x}$` | 梯度 `$\nabla f$` 与全导数延伸 |
| --- | --- | --- | --- |
| **本质共性** | 自变量增量趋于 `$0$` 时，函数增量与自变量增量比值的极限 | 本质完全相同，仍是差商极限（把其余独立变量固定后转化为一元导数） | 由各坐标轴偏导组装或沿计算路径链式叠加而成 |
| **适用对象** | 一元函数 `$y = f(x)$`（仅有一个变动方向） | 多元函数 `$z = f(x, y, \dots)$`（每个独立自变量各有一个偏导） | 标量场对全体参数向量求导得梯度 `$\nabla f = (\frac{\partial f}{\partial x_1}, \dots, \frac{\partial f}{\partial x_n})^\top$` |
| **几何含义** | 平面曲线在该点**唯一切线**的斜率 | 空间曲面与坐标平面 `$y=y_0$`（或 `$x=x_0$`）**交线切线**的斜率 | 梯度指向曲面**最速上升方向**；若 `$y = y(x)$` 也随 `$x$` 变，则全导数 `$\frac{\mathrm dz}{\mathrm dx} = \frac{\partial z}{\partial x} + \frac{\partial z}{\partial y}\frac{\mathrm dy}{\mathrm dx}$` |

---

### 随机变量、概率分布族与不确定性建模

如果世界是完全确定且无噪声的，查表或解方程就够了；真实数据之所以需要“学习”，恰恰因为到处充满不确定性。

#### 机器学习为什么要使用概率

即使单次随机试验的结果带有偶然性，在相同条件下大量重复试验却会呈现稳定的数量规律。机器学习引入概率论主要解决两件事：

1. **量化三大不确定性来源**：① 被建模系统内在的随机性（如量子涨落、随机丢弃策略）；② **不完全观测**（有限特征抓不住所有隐含因素，相同像素外观下可能是不同书写者的意图）；③ **观测与标注噪声**（传感器噪点、人工打标失误）。
2. **支撑算法假设与目标函数推导**：许多经典算法直接建立在概率分布假设之上。例如**朴素贝叶斯（Naive Bayes）垃圾邮件分类器**假设：给定邮件类别（垃圾/正常）后，词 `$x$` 是否出现**条件独立**于词 `$y$` 是否出现。尽管现实中“限时”和“特惠”常常结伴出现、假设并非严格成立，但这一概率简化让高维联合概率瞬间拆成单字频率乘积，依然能快速且相当准确地过滤垃圾邮件。同样，后文的交叉熵损失与均方误差也分别来自伯努利分布与高斯噪声假设下的极大似然估计。

#### 变量、随机变量与概率分布（PMF 与 PDF）

- **普通变量 vs 随机变量**：普通确定性变量的取值是唯一锁定的（可看作取某值概率恒为 `$1$` 的退化情形，如 `$P(x=100)=1$`）；**随机变量（Random Variable）**则是把随机现象的各种可能样本点映射为实数的函数（例如某时段公交站候车人数，或以 `$0.5$` 概率取 `$50$`、以 `$0.5$` 概率取 `$100$` 的收益变量）。
- **随机变量 vs 模糊变量**：两者的不确定性有本质差别——随机变量在**试验测定前**不知道落到哪个值，但**一旦测定完成，结果就是精确无歧义的**（骰子停下就是 `$6$` 点）；而模糊变量（如“今天天气比较热”）即便测出气温 `$27^\circ\text{C}$`，概念归属本身仍存在程度上的模糊性。

单靠随机变量 `$X$` 只列出了“可能取哪些状态”，还必须配上一套**概率分布（Probability Distribution）**来规定每个状态（或区间）出现的可能性大小。按取值离散还是连续，分布由两类函数刻画：

| 对比项 | 离散型：概率质量函数（PMF，记作大写 `$P$`） | 连续型：概率密度函数（PDF，记作小写 `$p$`） |
| --- | --- | --- |
| **物理含义** | 直接给出随机变量精确等于某状态的概率：`$P(X = x)$` | 给出 `$x$` 附近的**概率相对密集程度（密度）**，无穷小微元概率约为 `$p(x)\,\delta x$` |
| **非负与上界** | `$\forall x \in \mathcal{X},\quad 0 \le P(x) \le 1$`（单点概率绝不超过 `$1$`） | `$\forall x \in \mathcal{X},\quad p(x) \ge 0$`（**注意：不要求 `$p(x) \le 1$`**！） |
| **归一化条件** | 所有状态求和为 `$1$`：`$\displaystyle\sum_{x \in \mathcal{X}} P(x) = 1$` | 全定义域积分为 `$1$`：`$\displaystyle\int_{-\infty}^{+\infty} p(x)\,\mathrm dx = 1$` |
| **事件概率求法** | 对集合内离散点求和；联合分布记作 `$P(X=x, Y=y)$` | **单点概率恒为 `$0$`**，区间概率靠积分：`$P(a \le X \le b) = \displaystyle\int_a^b p(x)\,\mathrm dx$` |

{% note warning %}

**连续型概率密度 `$p(x) > 1$` 完全合法！**

例如区间 `$[0, 0.2]$` 上的均匀分布密度为 `$p(x) = 5 > 1$`，标准差 `$\sigma = 0.2$` 的窄高斯分布在均值处的峰值密度也高达 `$\frac{1}{\sqrt{2\pi}\times 0.2} \approx 1.995 > 1$`。因为 `$p(x)$` 是单位长度上的“概率密度”（类似物质密度），只要乘上区间宽度积分后的总面积等于 `$1$`，局部峰值多高都不违反概率公理。

{% endnote %}

#### 深度学习中的六类常见概率分布

围绕离散分类、连续噪声与训练集采样建模，最常遇到以下六类概率分布。下面按「离散分类 → 高斯主线 → 边界、尖峰与经验分布」串联它们的公式与建模角色：

{% tabs 常见概率分布族 %}
<!-- tab Bernoulli 与范畴分布 -->
1. **Bernoulli（伯努利）分布**：描述单次二值随机变量 `$x \in \{0, 1\}$`，由单个参数 `$\phi \in [0, 1]$`（取 `$1$` 的概率）控制：
   $$
   P(X = x) = \phi^x (1 - \phi)^{1 - x},\qquad \mathbb{E}[X] = \phi,\qquad \operatorname{Var}(X) = \phi(1 - \phi).
   $$
   二分类神经网络最后经过 Sigmoid 输出的 `$p \in (0, 1)$`，正是在预测条件伯努利分布的参数 `$\phi$`。
2. **Multinoulli（范畴 / 分类）分布**：单个 `$k$` 值离散随机变量（`$k$` 有限）上的分布，由概率向量 `$\boldsymbol{p} = (p_1, \dots, p_k)^\top \in [0, 1]^k$` 参数化（满足 `$\sum_{i=1}^k p_i = 1$`，前 `$k-1$` 项确定后 `$p_k = 1 - \sum_{i=1}^{k-1} p_i$`）。多分类网络的 **Softmax 输出层**给出的就是范畴分布参数。
<!-- endtab -->
<!-- tab 高斯分布与选择依据 -->
1. **一维高斯（正态）分布**：由均值 `$\mu$`（控制中心峰值位置）与方差 `$\sigma^2$`（控制钟形宽度）决定：
   $$
   \mathcal{N}(x; \mu, \sigma^2) = \sqrt{\frac{1}{2\pi\sigma^2}}\exp\!\left(-\frac{(x - \mu)^2}{2\sigma^2}\right)
   \;\overset{\beta = 1/\sigma^2}{=}\;
   \sqrt{\frac{\beta}{2\pi}}\exp\!\left(-\frac{1}{2}\beta(x - \mu)^2\right).
   $$
   - **几何特征与 `$3\sigma$` 法则**：密度在 `$x = \mu$` 处取唯一下峰最大值，在 `$x = \mu \pm \sigma$` 处为两侧**拐点**；落在 `$\mu \pm 1\sigma$`、`$\mu \pm 2\sigma$`、`$\mu \pm 3\sigma$` 内的概率分别约为 **`$68.3\%$`、`$95.5\%$`、`$99.73\%$`**。令 `$\mu=0, \sigma=1$` 即**标准正态分布**；引入**精度（Precision）** `$\beta = 1/\sigma^2 \in (0, \infty)$` 可避免反复做除法求值。
2. **何时默认采用正态分布？（两大理论支柱）**
   缺乏实数连续变量分布的先验知识时，默认选正态分布通常最稳妥，原因有二：
   - **中心极限定理（CLT）**：大量相互独立的微弱随机效应叠加后近似服从正态分布，因此复杂系统中的观测总噪声很适合用高斯分布建模；
   - **最大熵原理**：在**具有相同方差**的所有连续概率分布中，**正态分布的微分熵（不确定性）最大**——换言之，选正态分布等于在给定均值和方差下**对模型强加的人为先验假设最少**。（注：若已知数据严格非负、多峰或具极端长尾异常值，则应改用指数分布、混合模型或 Laplace 分布。）
3. **多维正态分布推广**：在 `$\mathbb{R}^n$` 空间中，均值向量为 `$\boldsymbol{\mu} \in \mathbb{R}^n$`，协方差为**对称正定矩阵** `$\boldsymbol{\Sigma} \in \mathbb{R}^{n \times n}$`（或用**精度矩阵** `$\boldsymbol{\beta} = \boldsymbol{\Sigma}^{-1}$` 避免求逆）：
   $$
   \mathcal{N}(\boldsymbol{x}; \boldsymbol{\mu}, \boldsymbol{\Sigma})
   = \frac{1}{\sqrt{(2\pi)^n \det(\boldsymbol{\Sigma})}}\exp\!\left(-\frac{1}{2}(\boldsymbol{x}-\boldsymbol{\mu})^\top \boldsymbol{\Sigma}^{-1}(\boldsymbol{x}-\boldsymbol{\mu})\right).
   $$
<!-- endtab -->
<!-- tab 指数、Laplace 与 Dirac 经验分布 -->
1. **指数分布（Exponential）**：使用指示函数 `$\mathbb{I}_{x \ge 0}$` 令负半轴概率密度恒为零，在 `$x = 0$` 处取得**边界峰值**：
   $$
   p(x; \lambda) = \lambda\,\mathbb{I}_{x \ge 0}\exp(-\lambda x),\qquad \lambda > 0,
   $$
   常用于建模随机事件到达的时间间隔与寿命（具有无记忆性）。
2. **Laplace（拉普拉斯）分布**：允许在任意中心 `$\mu$` 处放置一个尖锐的概率密度峰值（尺度参数 `$\gamma > 0$`）：
   $$
   \operatorname{Laplace}(x; \mu, \gamma) = \frac{1}{2\gamma}\exp\!\left(-\frac{\lvert x - \mu \rvert}{\gamma}\right).
   $$
   对比高斯分布的平方项 `$(x-\mu)^2$`，Laplace 用的是绝对值 `$\lvert x-\mu \rvert$`，中心呈不可导尖峰且**尾部更厚**（对离群异常值更宽容）。取负对数似然 `$-\ln p(x)$` 时，**高斯噪声直接导出均方误差（MSE / `$L_2$` 正则），Laplace 噪声则直接导出平均绝对误差（MAE / `$L_1$` 正则）**！
3. **Dirac `$\delta$` 分布与经验分布（Empirical Distribution）**：
   狄拉克 `$\delta$` 函数（广义函数/单位脉冲）把全部概率质量压缩在单点 `$\mu$` 上：当 `$x \neq \mu$` 时 `$\delta(x - \mu) = 0$`，且对任意包含 `$\mu$` 的区间 `$a < \mu < b$` 有 `$\int_a^b \delta(x - \mu)\,\mathrm dx = 1$`。
   借助它，可以把手头拥有的 `$m$` 个训练样本 `$\{\boldsymbol{x}^{(1)}, \dots, \boldsymbol{x}^{(m)}\}$` 写成连续空间上的**经验分布**：
   $$
   \hat p(\boldsymbol{x}) = \frac{1}{m}\sum_{i=1}^m \delta\bigl(\boldsymbol{x} - \boldsymbol{x}^{(i)}\bigr).
   $$
   经验分布给每个真实观测点分配了 `$1/m$` 的等权质量——**我们在训练集上对所有样本损失取算术平均 `$\frac{1}{m}\sum_{i=1}^m L(\boldsymbol{x}^{(i)})$`（经验风险），数学本质正是在训练集定义的经验分布 `$\hat p$` 上求期望 `$\mathbb{E}_{\boldsymbol{x} \sim \hat p}[L(\boldsymbol{x})]$`！**
<!-- endtab -->
{% endtabs %}

在下方交互实验中，先试着把尺度参数拖小到 `0.20` 观察**峰值密度突破 `1.0`**，再把「观察视角」切换为**负对数似然 `$-\ln p(x)$`**，直观对比高斯抛物线（MSE）与 Laplace 折线（MAE）：

<div class="dl-lab" id="lab-prob" data-title="概率密度分布、区间积分与负对数似然实验室"><iframe title="概率密度分布、区间积分与负对数似然实验室" loading="lazy" src="lab.html?demo=prob" height="420"></iframe></div>

---

### 条件概率、独立性与随机变量数字特征

单个随机变量描述一个维度的波动；进入真实任务后，特征 `$\boldsymbol{X}$`、标签 `$Y$` 与隐含环境因子 `$Z$` 交织在一起，这就需要联合分布、条件概率、独立性判据以及协方差等数字特征。

#### 联合概率、边缘概率与条件概率

<img class="dl-figure" src="deep-learning-500-interactive/prob-conditional.svg" alt="左图用二元概率四格表演示联合分布求和得边缘分布、按列归一化得条件概率；右图对比共因条件独立与共果解释消除">

结合上图左侧的四格表，可以一眼分清三个核心概念的区别与转换规则：

- **联合概率（Joint Probability）** `$P(X = a, Y = b)$`：多个事件（条件）**同时发生**的概率，对应表格内部四个格子的数值，全体格子总和为 `$1$`。
- **边缘概率（Marginal Probability）** `$P(X = a)$` 或 `$P(Y = b)$`：只关心单个随机变量、把其他无关变量所有可能状态累加（连续型为积分）消去后得到的概率：
  $$
  P(X = a) = \sum_{y} P(X = a, Y = y),\qquad p(x) = \int_{-\infty}^{+\infty} p(x, y)\,\mathrm dy.
  $$
  **非对称铁律**：**已知联合分布一定能唯一求出边缘分布；反之，仅知道边缘分布（如只知最后一行和最后一列小计），无法反推内部的联合分布**（除非额外已知变量相互独立）。
- **条件概率（Conditional Probability）** `$P(A \mid B)$`：在样本空间 `$\Omega$` 中已知事件 `$B$` 已经发生（`$P(B) > 0$`）的前提下，事件 `$A$` 发生的概率。几何上相当于把全集从 `$\Omega$` 缩减到子集 `$B$`，在表格中即**锁定 `$Y=1$` 那一列并按列和重新归一化**：
  $$
  P(A \mid B) = \frac{P(A \cap B)}{P(B)}.
  $$

{% note info %}

**经典笔试/面试题：已知两个小孩中有一个是女孩，另一个也是女孩的概率是多少？**

假设生男生女独立等可能，按出生先后（长幼有序，“姐弟”与“兄妹”是两个不同样本点），完备样本空间为 `$\Omega = \{(\text{女},\text{女}),\ (\text{女},\text{男}),\ (\text{男},\text{女}),\ (\text{男},\text{男})\}$`，每项概率均为 `$1/4$`。
- **穷举缩减法**：已知事件 `$B =$`「至少有一个女孩」，排除 `$(\text{男},\text{男})$` 后缩减样本空间仅剩 **3 种等可能情况** `$\{(\text{女},\text{女}), (\text{女},\text{男}), (\text{男},\text{女})\}$`，其中两个都是女孩 `$A = \{(\text{女},\text{女})\}$` 占 1 种，故概率为 **`$1/3$`**。
- **条件概率公式法**：`$P(A \cap B) = P(\text{女},\text{女}) = 1/4$`，`$P(B) = 1 - P(\text{男},\text{男}) = 3/4$`，因此 `$P(A \mid B) = \dfrac{1/4}{3/4} = \mathbf{1/3}$`。
- **对比变体**：若题目改为「已知**老大**是女孩」，则缩减样本空间变为 `$\{(\text{女},\text{女}), (\text{女},\text{男})\}$`，另一个也是女孩的概率才是 `$1/2$`。条件表述一字之差，分母完全不同！

{% endnote %}

#### 条件概率的链式法则

将条件概率公式移项即得乘法公式 `$P(A, B) = P(B \mid A)P(A)$`（当 `$P(A) > 0$`）。对 `$n$` 个事件（`$P(A_1, \dots, A_n) > 0$`）用数学归纳法递推展开，就得到**条件概率的链式法则（Chain Rule of Probability）**：

$$
P(A_1, A_2, \dots, A_n)
= P(A_1)\,P(A_2 \mid A_1)\,P(A_3 \mid A_1, A_2)\cdots P(A_n \mid A_1, \dots, A_{n-1})
= P(A_1)\prod_{i=2}^n P(A_i \mid A_1, \dots, A_{i-1}).
$$

这条公式保证了**任何高维联合概率分布都能精确拆解为一系列单变量条件概率的连乘**——今日所有自回归大语言模型（如 GPT 将整段文本联合概率拆为逐词预测 `$\prod_{t=1}^T P(w_t \mid w_1, \dots, w_{t-1})$`）都直接建立在这条法则之上。（注意区分：概率链式法则做的是**联合分布拆条件连乘**，而微积分反向传播的链式法则做的是**复合函数局部导数连乘**。）

#### 独立性与条件独立性的双向转化

- **相互独立（`$X \perp Y$`）**：联合分布可分解为各自边缘分布因子的乘积，即 `$\forall x, y,\ P(X=x, Y=y) = P(X=x)P(Y=y)$`。这在数学上极方便，但现实世界中无条件的完全独立相当稀少。
- **条件独立（`$X \perp Y \mid Z$`）**：给定第三个变量 `$Z$` 后，`$X$` 与 `$Y$` 之间不再提供任何额外信息，即
  $$
  X \perp Y \mid Z \quad \Longleftrightarrow \quad P(X, Y \mid Z) = P(X \mid Z)\,P(Y \mid Z).
  $$

对照前图右侧面板，**引入条件 `$Z$` 既可能“创造独立”，也可能“破坏独立”**：

1. **本来不独立 `$\xrightarrow{\text{给定共因 } Z}$` 变为条件独立**：设 `$Z$` 为“今天是否下雨”，`$Y$` 为“今天地面是否湿”，`$X$` 为“明天是否下雨”。未观察 `$Z$` 时，看到地面湿 `$Y$` 会让我们提高明天下雨 `$X$` 的估计（两者相关）；但**一旦确知今天是否下雨 `$Z$`**，地面湿不湿就对明天天气毫无额外影响，即 `$X \perp Y \mid Z$`。
2. **本来相互独立 `$\xrightarrow{\text{给定共果 } Z}$` 失去独立性**：掷两枚相互独立的公平硬币 `$X, Y \in \{0, 1\}$`（`$P(X,Y) = P(X)P(Y) = 1/4$`），令事件 `$Z = X \oplus Y$` 表示“两枚硬币朝向不同”。未给定 `$Z$` 时 `$X \perp Y$`；但一旦给定条件 `$Z = 1$`，只要看到 `$X = 1$` 就必然推出 `$Y = 0$`，此时 `$P(X=1, Y=1 \mid Z=1) = 0 \neq \frac{1}{2}\times\frac{1}{2}$`，原本独立的事件因共同结果被观测而产生了强耦合！

#### 期望、方差、协方差与相关系数总结

为简洁刻画分布的中心位置、离散幅度与两变量间的线性协同关系，概率统计使用四个核心数字特征：

| 数字特征 | 定义公式 | 核心运算性质与深度学习注意事项 |
| --- | --- | --- |
| **期望（均值）** `$\mathbb{E}[X]$` | 离散：`$\sum_k x_k P(x_k)$`；连续：`$\int_{-\infty}^{+\infty} x p(x)\,\mathrm dx$`；函数期望：`$\mathbb{E}[f(X)] = \int f(x)p(x)\,\mathrm dx$` | ① **无条件线性性**：`$\mathbb{E}[\sum_{i=1}^n a_i X_i + c] = \sum_{i=1}^n a_i \mathbb{E}[X_i] + c$`（无需独立！）；<br>② 一般 `$\mathbb{E}[XY] \neq \mathbb{E}[X]\mathbb{E}[Y]$`，**当 `$X \perp Y$` 时** `$\mathbb{E}[XY] = \mathbb{E}[X]\mathbb{E}[Y]$`；<br>③ **Jensen 不等式**：当 `$f$` 为**凸函数**时，`$\mathbb{E}[f(X)] \ge f(\mathbb{E}[X])$`（凹函数反向）。 |
| **方差** `$\operatorname{Var}(X)$` | `$\mathbb{E}\bigl[(X - \mathbb{E}[X])^2\bigr] = \mathbb{E}[X^2] - (\mathbb{E}[X])^2$` | ① 常数方差为 `$0$`；**不满足线性性质**：`$\operatorname{Var}(aX + c) = a^2 \operatorname{Var}(X)$`；<br>② 若 `$X \perp Y$`，则 `$\operatorname{Var}(aX + bY) = a^2\operatorname{Var}(X) + b^2\operatorname{Var}(Y)$`（减号平方后也是**加**！）。 |
| **协方差** `$\operatorname{Cov}(X, Y)$` | `$\mathbb{E}\bigl[(X - \mathbb{E}[X])(Y - \mathbb{E}[Y])\bigr] = \mathbb{E}[XY] - \mathbb{E}[X]\mathbb{E}[Y]$` | ① `$X=Y$` 时退化为方差 `$\operatorname{Cov}(X,X)=\operatorname{Var}(X)$`；<br>② 双线性性：`$\operatorname{Cov}(a+bX, c+dY) = bd\operatorname{Cov}(X,Y)$`，`$\operatorname{Cov}(\sum_i a_i X_i, \sum_j b_j Y_j) = \sum_i \sum_j a_i b_j \operatorname{Cov}(X_i, Y_j)$`；<br>③ **独立必有 `$\operatorname{Cov}(X,Y)=0$`**，但反之不成立！ |
| **相关系数** `$\operatorname{Corr}(X, Y)$` | `$\dfrac{\operatorname{Cov}(X, Y)}{\sqrt{\operatorname{Var}(X)\operatorname{Var}(Y)}}$`（`$\operatorname{Var}(X),\operatorname{Var}(Y)>0$`） | ① **无量纲有界性**：取值严格落在 `$[-1, 1]$`；<br>② 越接近 `$+1$` 正线性相关越强，越接近 `$-1$` 负线性相关越强，等于 `$0$` 表示**无线性相关性**。 |

{% note warning %}

**两大必考陷阱：Jensen 不等式的凸性前提 & 「不相关 `$\neq$` 相互独立」**

1. **Jensen 不等式不能漏掉“凸函数”前提**：只有当 `$f$` 是凸函数（如 `$f(x) = x^2$` 或 `$f(x) = -\ln x$`）时，才有“函数的期望 `$\ge$` 期望的函数” `$\mathbb{E}[f(X)] \ge f(\mathbb{E}[X])$`；若 `$f$` 是凹函数（如 `$\ln x$`），不等号方向相反。
2. **协方差/相关系数为 `$0$` 只排除“线性相关”，不代表独立**：令 `$X$` 在 `$\{-1, 0, 1\}$` 上等概率取值（各 `$1/3$`），并令 `$Y = X^2$`。易算 `$\mathbb{E}[X] = 0$` 且 `$\mathbb{E}[XY] = \mathbb{E}[X^3] = 0$`，故 `$\operatorname{Cov}(X, Y) = 0$`、相关系数也为 `$0$`；然而 `$Y$` 完全由 `$X$` 决定（例如 `$P(X=0, Y=0) = 1/3 \neq P(X=0)P(Y=0) = 1/9$`），两者存在强烈的非线性依赖！

{% endnote %}

**本章综合练习**　设矩阵 `$\boldsymbol{A} = \begin{bmatrix} 3 & 0 \\ 0 & -4 \end{bmatrix}$`：① 它是正定矩阵吗？它的特征值与奇异值分别是多少？② 它的谱范数 `$\lVert \boldsymbol{A} \rVert_2$`、`$F$` 范数 `$\lVert \boldsymbol{A} \rVert_F$` 与核范数 `$\lVert \boldsymbol{A} \rVert_*$` 各是多少？

{% hideToggle 查看答案 · 负特征值与奇异值的区别 %}

1. **不是正定矩阵**（实对称不定矩阵）：一阶顺序主子式 `$D_1 = 3 > 0$`，但二阶顺序主子式 `$D_2 = -12 < 0$`；两个特征值分别为 `$\lambda_1 = 3$` 和 `$\lambda_2 = -4$`（含负特征值）。而 `$\boldsymbol{A}^\top \boldsymbol{A} = \operatorname{diag}(9, 16)$`，非负特征值开平方并从大到小排列，得奇异值 **`$\sigma_1 = 4,\ \sigma_2 = 3$`**（奇异值永远非负，不等于带符号的特征值！）。
2. **三大范数**：谱范数 `$\lVert \boldsymbol{A} \rVert_2 = \sigma_1 = \mathbf{4}$`；Frobenius 范数 `$\lVert \boldsymbol{A} \rVert_F = \sqrt{3^2 + (-4)^2} = \mathbf{5}$`；核范数 `$\lVert \boldsymbol{A} \rVert_* = \sigma_1 + \sigma_2 = 4 + 3 = \mathbf{7}$`。

{% endhideToggle %}

---

<a class="dl-anchor" id="dl01"></a>

## 机器学习基础：建模范式、优化评估与经典算法

手写数字识别表面上只有一个目标：把图片里的数字读出来。可放到真实录入系统里，除了知道程序首选了哪个数字，我们还需要知道它有多大把握、哪些样本值得人工复核，以及当数据量有限或特征维度很高时，线性模型、核方法、树模型与概率模型各自适合解决什么问题。

<div class="dl-graphic" tabindex="0"><img class="dl-figure" src="deep-learning-500-interactive/digits.svg" alt="左边是程序看到的 MNIST 测试集手写数字（真实标签为 3），右边是模型给出的前三个候选概率"></div>

这张测试图的真实标签是 **3**，模型却把 **8** 排在第一位。细看右侧概率：8 占 `40.47%`，3 占 `39.48%`，两者仅差 `0.99` 个百分点。如果只返回整数 `8`，就会丢掉“模型其实高度犹豫”这条关键线索。本章从机器学习的基本范式与工程闭环出发，依次拆解广义线性模型与损失函数、梯度下降优化、全面评估体系（偏差方差、交叉验证、ROC/PR 与代价敏感决策），再深入特征降维（PCA/KPCA 与 LDA）、支持向量机、决策树与树集成（随机森林与 GBDT）、贝叶斯与 EM 算法以及无监督聚类。

### 学习范式、建模闭环与特征编码

#### 机器学习的本质、大数据与算法版图

**机器学习（Machine Learning）**的本质，是针对给定的**任务**与**性能度量标准**，设计算法自动从历史数据（经验）中提取统计规律，并用学到的模型对**未见过的新样本**做出可靠预测。在工程语境中，它常与另外三个概念并排出现：

- **人工智能、机器学习与深度学习**：人工智能是让计算机具备识别、推理与决策能力的总领域（早期手工编写“数几个封闭圆圈区分 3 和 8”的规则也属人工智能）；机器学习改由样本驱动参数更新；**深度学习**则是机器学习中依靠多层网络逐级自动组合特征表示并实施**端到端（End-to-End）**优化的分支。
- **数据挖掘与大数据**：**数据挖掘**侧重于将机器学习与统计算法作为工具，从海量业务数据中发掘潜在有价值模式的应用过程（例如发现某批次扫描件底色偏暗导致错判率飙升）；**大数据**通常指超出常规单机工具捕获与处理能力的数据集。深度学习在大数据时代大放异彩，离不开计算框架与大规模多样化样本的协同——但若新增十万张图只是同一人重复书写，收益往往还不如补充几百张不同书写者的真实样本。

从建模方式看，常见机器学习算法可按核心机制归纳为下表中的十大家族：

| 算法家族 | 核心建模思想 | 代表性方法 |
| --- | --- | --- |
| **回归算法** | 拟合输入特征与连续数值（或计数/概率）之间的定量映射 | 线性回归、逻辑回归、泊松回归、岭回归 |
| **基于实例 / 近邻** | 存储训练样本，推理时按特征空间距离查找最近邻居投票或平均 | K 近邻（KNN）、局部加权回归 |
| **正则化方法** | 在经验误差上施加参数范数惩罚，限制复杂度以换取泛化稳定性 | Ridge（`$L_2$`）、Lasso（`$L_1$`）、Elastic Net |
| **决策树学习** | 按特征阈值自顶向下递归切分空间，生成可读的树状判断规则 | ID3、C4.5、CART 分类与回归树 |
| **贝叶斯方法** | 基于先验分布与类条件似然，利用贝叶斯定理推导后验概率决策 | 朴素贝叶斯、半朴素贝叶斯（ODE）、贝叶斯网络 |
| **基于核的算法** | 借核函数隐式将数据映射至高维特征空间，把非线性转化为线性内积 | 支持向量机（SVM）、核主成分分析（KPCA） |
| **聚类算法** | 在无标签数据中按相似度把样本划分为内紧外松的簇 | K-Means、凝聚层次聚类、DBSCAN、SOM、FCM |
| **关联规则学习** | 在事务数据中挖掘频繁共现项集与因果/伴随规则 | Apriori、FP-Growth |
| **降维算法** | 去除冗余与共线性，在低维子空间保留主要方差或类别判别结构 | PCA、LDA、SVD、Isomap、LLE |
| **人工神经网络与集成** | 多层非线性神经元组合表示，或把多个弱学习器组合为强学习器 | MLP、CNN/RNN；随机森林（Bagging）、AdaBoost、GBDT |

#### 学习方式划分与多实例学习

根据训练阶段手里掌握的标注信息形态，机器学习任务主要划分为五类：

| 学习范式 | 数据与标签形态 | 典型场景与代表算法 |
| --- | --- | --- |
| **监督学习** | 每个样本都有明确对应的目标标签 `$(\boldsymbol{x}_i, y_i)$` | 分类（离散标签）与回归（连续数值）：LR、SVM、决策树、CNN |
| **无监督学习** | 只有输入样本 `$\boldsymbol{x}_i$`，没有任何人工标签 | 推断内在分布结构：聚类（K-Means）、关联规则（Apriori）、PCA |
| **半监督学习** | 少量样本有标签，大量同分布样本无标签 | 利用高置信伪标签、图论推理（Graph Inference）或拉普拉斯 SVM |
| **自监督学习** | 无人工标签，从数据自身构造监督信号 | 遮挡图像块猜缺失像素、大语言模型根据前文预测下一词 |
| **弱监督学习** | 标签不精确（噪声）、不充分或**粗粒度（弱标签推强标签）** | 如仅给整张图片“含气球”的分类弱标签，学习气球位置与像素分割轮廓 |

弱监督中有一类在视频与医学影像中极常见的设定叫**多实例学习（Multiple Instance Learning, MIL）**：训练数据以**数据包（Bag）**为单位给出标签，包内包含成百上千个未逐一打标的**实例（Instance）**。例如判断一段 `10000` 帧的监控视频里“有没有出现过气球”——逐帧标注成本太高，人工只给整段视频打一个包标签：

- **正包假设**：只要 `10000` 帧里**至少有一帧**出现气球，整段视频就是正包（`$Y_{\text{bag}} = 1$`）；
- **负包假设**：**只有全部 `10000` 帧都没有气球**，整段视频才是负包（`$Y_{\text{bag}} = 0$`）。

训练时若简单粗暴地把正包里的每一帧都当成正例喂给分类器，大量不含气球的背景帧就会严重污染监督信号；多实例学习专门通过包级聚合（如最大化或注意力池化实例得分）解决这种粒度错位。

#### 监督学习七步工程闭环与神经网络初识

把一个监督学习想法落地为可用系统，通常遵循固定的七步闭环：

1. **数据集创建与独立划分**：采集样本并制定无歧义标注规范，先按业务隔离原则（如按不同书写者分组）切分为**训练集**（更新参数）、**验证集**（选超参数、早停轮次与复核阈值）和**测试集**（仅在方案锁定后做一次独立终评）。
2. **数据增强（Data Augmentation）**：针对采集未覆盖的合理扰动扩充训练集（如图像的轻微平移、裁剪、色彩抖动、仿射变换；注意大幅旋转可能把 `6` 变成 `9`，须符合任务不变性）。
3. **特征工程（Feature Engineering）**：传统视觉/表格任务依赖**特征提取**（如手工设计的尺度不变特征 SIFT、方向梯度直方图 HOG）与**特征选择**（剔除冗余冲突特征）；进入深度学习后，网络架构、归一化与正则化本身承担了端到端自动特征提取器的角色。
4. **构建预测模型与损失函数**：选定模型假设空间。以最基础的**全连接神经网络（Fully Connected Network）**为例，其连接规则由四点定义：① 包含**输入层**（接收特征）、**隐藏层**（逐层加工特征）与**输出层**（给出判断）；② **同一层神经元之间无连接**；③ 第 `$N$` 层每个神经元与第 `$N-1$` 层**所有**神经元全连接，前层输出即后层输入；④ 每条连接带有一个可学习权值。随后选定衡量预测与真实标签差距的损失函数。
5. **参数初始化与迭代训练**：设定超参数与初始权重，将特征送入模型，利用梯度下降及其变体不断减小训练损失直至满足停止条件。
6. **验证集评估与模型选择**：在验证集上检验泛化表现，诊断欠拟合或过拟合，针对性调整网络层数、宽度、正则化或特征处理（切忌偷看测试集调参）。
7. **独立测试与部署应用**：在封存的测试集上确认最终泛化指标，将达标模型封装为推理服务或 API 接口投入线上预测。

<a class="dl-anchor" id="dl02"></a>

#### 离散特征独热编码与数值特征缩放

真实业务数据往往混杂着离散类别属性与跨度悬殊的连续数值，直接喂给线性或距离模型前必须完成两项基础编码：

1. **独热编码（One-Hot Encoding，一位有效编码）**：
   假设样本含有性别 `["male", "female"]`、地区 `["Europe", "US", "Asia"]`、浏览器 `["Firefox", "Chrome", "Safari", "IE"]` 三个离散属性。若直接用整数编码成 `[0, 1, 3]`，绝大多数分类器会误以为这些编号是**连续且有序的**（例如默认 `IE(3)` 与 `Safari(2)` 的距离比与 `Firefox(0)` 更近，或认为 `3 > 0` 代表程度更高）。
   独热编码借鉴数字电路中的 **`$N$` 位状态寄存器**：有 `$m$` 个互斥取值就展开为 `$m$` 个二元指示特征，任意时刻**只有对应状态那一位取 `1`，其余全为 `0`**（如三档等级编为 `100, 010, 001`）。这样既消除了人为强加的虚假顺序和距离，又相当于在特征空间做了非线性扩维，让线性模型也能为每个类别分配独立权重；代价是类别基数很大时特征向量会变得高维且高度稀疏（后续深层网络常进一步将其投影为稠密 Embedding 向量）。
2. **数值归一化与标准化**：
   不同连续特征量纲差异悬殊时（如年龄 `0~100` 与年收入 `0~1000000`），最常用**最小-最大归一化** `$x' = \frac{x - x_{\min}}{x_{\max} - x_{\min}}$`（缩放到 `$[0,1]$`，但易受极端异常值挤压）或 **Z-score 标准化** `$x' = \frac{x - \mu}{\sigma}$`（变换后均值为 `$0$`、标准差为 `$1$`）。**铁律是 `$\mu, \sigma, x_{\min}, x_{\max}$` 只能从训练集统计**，再原封不动用于转换验证集、测试集与线上新样本，严防测试信息泄漏。

下面用 `NumPy` 串联一次批量图像展平、线性层广播打分 `$\boldsymbol{Z} = \boldsymbol{X}\boldsymbol{W} + \boldsymbol{b}$`、独热标签构造与数值稳定版 `Softmax` 概率转换（后续章节将直接复用这里的 `softmax` 函数）：

```python
import numpy as np

rng = np.random.default_rng(7)
pictures = rng.random((4, 1, 28, 28))        # 模拟 4 张 28×28 单通道灰度图
flat = pictures.reshape(4, -1)               # 展平为 (4, 784) 二维样本矩阵
weights = rng.normal(0, 0.01, (784, 10))     # 10 个类别的权重列矩阵
bias = np.arange(10) * 0.01                  # 长度为 10 的偏置，沿样本行自动广播
scores = flat @ weights + bias               # 原始线性得分 logits: (4, 10)

target_onehot = np.eye(10, dtype=int)[3]     # 标签 3 的独热编码: [0 0 0 1 0 0 0 0 0 0]

def softmax(z):
    # 先减去每行最大值防止 exp(1000) 浮点上溢，分子分母同乘常数不改变概率结果
    e = np.exp(z - z.max(axis=-1, keepdims=True))
    return e / e.sum(axis=-1, keepdims=True)

probs = softmax(scores)
assert scores.shape == (4, 10) and np.allclose(probs.sum(axis=1), 1.0)
print("单样本独热标签:", target_onehot, "| 首张图十类概率和:", round(float(probs[0].sum()), 4))
```

---

<a class="dl-anchor" id="dl03"></a>

### 广义线性模型、损失函数与梯度下降

#### 广义线性模型划分：线性回归与逻辑回归

同样以线性组合 `$z = \boldsymbol{\theta}^\top \boldsymbol{x} + b$` 为骨架，面对不同分布形态的因变量 `$y$`，广义线性模型（GLM）家族演化出四类常用分支：

- **多重线性回归**：因变量 `$y \in (-\infty, +\infty)$` 为连续实数（如预测房屋面积对应的成交价、笔画实际毫米长度）；
- **逻辑回归（Logistic Regression）**：因变量为二值分类（服从伯努利/二项分布，也可经 Softmax 推广到多分类，但二分类在医疗风控归因中最常用、最易解释）；
- **泊松回归（Poisson Regression）**：因变量为非负整数计数（如预测单位时间内路口通行车辆数、每页扫描错字数）；
- **负二项回归（Negative Binomial Regression）**：同样面向非负计数，但专门处理**过离散**情形（即给定特征后计数的条件方差显著大于条件均值）。

很多初学者看到“逻辑回归”名字里带“回归”，容易与线性回归混淆。两者的核心差异对比如下：

| 对比维度 | 线性回归（Linear Regression） | 逻辑回归（Logistic Regression） |
| --- | --- | --- |
| **任务与目标取值** | **回归预测**：真实标签 `$y \in (-\infty, +\infty)$` 连续取值 | **分类与概率预测**：真实标签 `$y \in \{0, 1\}$` 离散二值 |
| **模型输出函数** | 直接输出线性拟合值 `$\hat y = \boldsymbol{\theta}^\top \boldsymbol{x}$` | 经 Sigmoid 压缩为正类概率 `$P(y=1\mid\boldsymbol{x};\boldsymbol{\theta}) = \sigma(\boldsymbol{\theta}^\top\boldsymbol{x}) = \dfrac{1}{1+e^{-\boldsymbol{\theta}^\top\boldsymbol{x}}}$` |
| **线性项 `$\boldsymbol{\theta}^\top\boldsymbol{x}$` 的角色** | 本身就是预测值的拟合超平面 | 等于**对数几率** `$\ln\dfrac{p}{1-p} = \boldsymbol{\theta}^\top\boldsymbol{x}$`；令 `$\boldsymbol{\theta}^\top\boldsymbol{x} = 0$`（对应 `$p=0.5$`）即为两类**线性决策边界** |
| **参数估计准则** | **最小二乘法**（等价于高斯等方差噪声下的极大似然，最小化平方误差） | **极大似然估计**（伯努利分布假设下最大化对数似然，最小化对数/交叉熵损失） |
| **适用条件与边界** | 输入与输出近似线性关系，对极端异常值敏感 | 可用于**概率排序、给定阈值分类、寻找危险因素**；**不要求各特征条件独立**，但假设特征与对数几率呈线性关系（强非线性场景需人工构造交叉/分箱特征） |

#### 损失函数、代价函数与极大似然推导

有了预测函数后，优化需要一把标尺来指引参数更新方向：

- **损失函数（Loss Function）** `$L(y, f(\boldsymbol{x}))$`：衡量**单个样本**预测值与真实值的不一致程度；
- **代价函数（Cost Function / 经验风险）** `$J(\boldsymbol{\theta}) = \frac{1}{m}\sum_{i=1}^m L(y^{(i)}, f(\boldsymbol{x}^{(i)}))$`：衡量模型在**整个训练集**上的平均损失；若在后面加上限制模型复杂度的正则项 `$\lambda \Omega(\boldsymbol{\theta})$`，则称为**结构风险（Structural Risk）**。
- **为什么代价函数通常设计为非负？** 优化算法的核心目标是沿着使 `$J(\boldsymbol{\theta})$` 不断减小的方向迭代。根据数学分析中的**单调有界定理**，只要目标函数存在有限下界（取 `$\ge 0$` 是最直观的下界约定，令 `$0$` 代表零误差理想状态）且每步单调不增，函数值序列就必然收敛。若给代价函数整体减去常数 `$10$`，最小值数值会变，但取得最小值的最优参数 `$\boldsymbol{\theta}^*$` 完全不变。

**为什么回归常用均方误差（MSE），而逻辑回归必须用对数损失（交叉熵）而不是平方损失？** 这可以从**极大似然估计（MLE）**与**梯度饱和性**两方面彻底讲透。

首先看**极大似然估计**的直觉：假设有两个外形相同的箱子，1 号箱装 `99 白 1 黑`，2 号箱装 `1 白 99 黑`。随机摸出一颗球发现是**黑球**，你会毫不犹豫猜它来自 2 号箱——因为“模型已定、参数未知”时，**哪组参数让当前已经观测到的样本结果出现的概率（似然）最大，就反推哪组参数最合理**。对 `$m$` 个独立同分布观测样本，联合似然为 `$l(\boldsymbol{\theta}) = \prod_{i=1}^m p(\boldsymbol{x}^{(i)} \mid \boldsymbol{\theta})$`，取自然对数化连乘为求和：

1. **高斯噪声似然 `$\implies$` 均方误差（MSE）**：设观测值服从 `$p(x_i; \mu, \sigma) = \frac{1}{\sigma\sqrt{2\pi}}\exp\!\left(-\frac{(x_i - \mu)^2}{2\sigma^2}\right)$`，独立样本对数似然为
   $$
   \ln P(x_1,\dots,x_n; \mu, \sigma) = -n\ln\sigma - \frac{n}{2}\ln(2\pi) - \frac{1}{2\sigma^2}\sum_{i=1}^n (x_i - \mu)^2.
   $$
   最大化对数似然等价于最小化最后一项平方误差和；对 `$\mu$` 求偏导令其为 `$0$`（`$\frac{1}{\sigma^2}\sum_{i=1}^n (x_i - \mu) = 0$`），立即解得极大似然估计 `$\hat\mu = \frac{1}{n}\sum_{i=1}^n x_i$`（同理对 `$\sigma$` 求导可得 `$\hat\sigma^2 = \frac{1}{n}\sum_{i=1}^n (x_i-\hat\mu)^2$`）。
2. **伯努利似然 `$\implies$` 对数损失（交叉熵）**：逻辑回归中 `$P(y_i \mid \boldsymbol{x}_i; \boldsymbol{\theta}) = a_i^{y_i}(1 - a_i)^{1 - y_i}$`（其中 `$a_i = \sigma(z_i)$`）。取对数并加负号取平均，即得二元交叉熵代价函数：
   $$
   J_{\text{CE}}(\boldsymbol{\theta}) = -\frac{1}{m}\sum_{i=1}^m \bigl[y_i \ln a_i + (1 - y_i)\ln(1 - a_i)\bigr].
   $$
   以真实正例 `$y=1$` 为例：模型给出 `$a=0.90$` 时单样本损失仅 `$0.105$`；拿不准给 `$0.50$` 时升至 `$0.693$`；若**自信地猜错**只给正类 `$0.01$`，损失飙升至 **`$4.605$`**，对高置信错判施加严厉惩罚。

{% note warning %}

**核心推导：为什么 Sigmoid 输出层用交叉熵代替二次代价函数？**

假设单个神经元输出 `$a = \sigma(z)$`（其中 `$z = wx + b$`，且 Sigmoid 导数满足 `$\sigma'(z) = a(1 - a)$`），对比两种代价对权重 `$w$` 的偏导数：
- **若误用二次代价** `$J_{\text{quad}} = \frac{1}{2}(y - a)^2$`：链式求导得
  $$
  \frac{\partial J_{\text{quad}}}{\partial w} = (a - y)\,\sigma'(z)\,x = (a - y)\,a(1 - a)\,x.
  $$
  设真实标签 `$y = 0$`：若初始预测 `$a = 0.88$`，因子 `$(a-y)\sigma'(z) \approx 0.093$`；若初始预测错得更离谱达到 **`$a = 0.98$`**，虽然离目标 `$0$` 更远，但 Sigmoid 进入平坦饱和区使 `$\sigma'(z) \approx 0.0196$`，梯度因子反而跌到 **`$0.019$`**——**错得越严重，学习反而越慢**！（况且在逻辑回归中，Sigmoid 套进平方损失还会使目标函数变成非凸函数。）
- **改用交叉熵代价** `$J_{\text{CE}} = -[y\ln a + (1-y)\ln(1-a)]$`：求导时分母 `$a(1-a)$` 与 `$\sigma'(z) = a(1-a)$` **精确约分抵消**：
  $$
  \frac{\partial J_{\text{CE}}}{\partial w} = \left(-\frac{y}{a} + \frac{1 - y}{1 - a}\right)\sigma'(z)\,x = \bigl(\sigma(z) - y\bigr)x.
  $$
  梯度正比于预测误差 `$\sigma(z) - y$`：**误差越大，梯度越大，参数修正越快**，彻底避开了激活导数饱和拖慢初期收敛的病灶！（在 PyTorch 工程实现中，二分类与多分类分别直接调用接收原始分数 `z` 的 `nn.BCEWithLogitsLoss()` 与 `nn.CrossEntropyLoss()`，兼顾数值稳定与简洁梯度。）

{% endnote %}

机器学习中六类常见损失函数的公式与适用边界归纳如下：

| 损失函数名称 | 单样本公式（真值 `$y$`，预测 `$f(\boldsymbol{x})$`） | 核心特性与代表算法 |
| --- | --- | --- |
| **0–1 损失** | `$\mathbb{I}(y \neq f(\boldsymbol{x}))$`（或容差版 `$\mathbb{I}(\lvert y - f(\boldsymbol{x})\rvert \ge T)$`） | 直接对应分类错误个数，但分段常数、非凸不可导，无法直接梯度优化 |
| **绝对值损失（`$L_1$` / MAE）** | `$\lvert y - f(\boldsymbol{x}) \rvert$` | 对应 Laplace 噪声似然；导数幅值恒定，**对离群异常值稳健**，零点处不可导 |
| **平方损失（`$L_2$` / MSE）** | `$(y - f(\boldsymbol{x}))^2$`（常乘 `$\frac{1}{2}$` 简化求导） | 对应高斯噪声与最小二乘；处处光滑可导，但平方项会放大异常值影响 |
| **对数 / 交叉熵损失** | `$-\ln P(y \mid \boldsymbol{x})$` | 对应伯努利/范畴分布极大似然；重罚高置信度错判，逻辑回归与深度分类标配 |
| **Hinge（合页）损失** | `$\max\bigl(0,\ 1 - y f(\boldsymbol{x})\bigr)$`（约定 `$y \in \{-1, +1\}$`） | **线性 SVM** 核心损失（配 `$\lambda\lVert\boldsymbol{w}\rVert_2^2$` 即软间隔 SVM）：分对且函数间隔 `$\ge 1$` 后损失归零 |
| **指数损失** | `$\exp\bigl(-y f(\boldsymbol{x})\bigr)$`（约定 `$y \in \{-1, +1\}$`） | **AdaBoost** 提升算法优化的替代损失；可导易推权重更新，但对异常噪声极度敏感 |

<a class="dl-anchor" id="dl04"></a>

#### 梯度下降族、局部与全局最优及计算图求导

无约束参数求解中，除线性回归小规模问题可直接用最小二乘正规方程求闭式解外，绝大多数模型都依赖**梯度下降法（Gradient Descent）**迭代寻优（若目标为求极大值，只需改成沿正梯度方向更新的**梯度上升法**，两者仅差一个符号）。

1. **标准梯度下降流程与调优要点**：
   给定损失 `$J(\boldsymbol{\theta})$`、初始参数 `$\boldsymbol{\theta}^{(0)}$`、学习率（步长）`$\alpha$` 与终止阈值 `$\zeta$`，每轮迭代执行：① 计算当前梯度 `$\boldsymbol{g} = \nabla_{\boldsymbol{\theta}} J(\boldsymbol{\theta})$`（梯度方向是最大方向导数方向，负梯度即为局部最陡下坡方向）；② 计算更新步幅 `$\Delta \theta_i = \alpha \frac{\partial J}{\partial \theta_i}$`；③ 若所有参数步幅（或梯度范数）均小于 `$\zeta$` 则停止，否则同步更新 `$\theta_i \leftarrow \theta_i - \alpha \frac{\partial J}{\partial \theta_i}$`。
   **固有局限与三大调优手段**：标准梯度下降在**接近极小点时梯度变小导致收敛变慢**，且遇到不同特征尺度悬殊的狭长山谷时会产生严重的**“之字形”来回震荡**（见下图）；在非凸曲面上还可能停在**局部最优解**（仅小于邻域点，但高于远处更低谷底）或**鞍点**，只有当目标函数为**凸函数**时，局部最优才必定是**全局最优**。工程调优主要靠三点：**① 合理选择与衰减步长 `$\alpha$`；② 特征标准化消除病态曲率；③ 非凸问题尝试多组随机初值对比验证损失**。

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/loss-contours.svg" alt="同一学习率下的梯度下降路径：左图横向曲率更陡呈之字形摆动，右图特征标准化后径直收敛"></div>

以单参数平方损失 `$L(w) = \frac{1}{2}(w - 3)^2$`（导数 `$L'(w) = w - 3$`，每步误差按 `$w_{\text{新}} - 3 = (1 - \eta)(w - 3)$` 缩放，需 `$\lvert 1 - \eta \rvert < 1 \iff 0 < \eta < 2$` 收敛）为例，在下方实验中依次尝试 `$\eta = 0.6$`（单侧平滑收敛）、`$1.5$`（跨过目标交替衰减）、`$2.0$`（等幅震荡）与 `$2.2$`（发散爆炸）：

<div class="dl-lab" id="lab-descent" data-title="学习率与梯度下降收敛"><iframe title="学习率与梯度下降收敛" loading="lazy" src="lab.html?demo=descent" height="420"></iframe></div>

2. **四大梯度下降变体性能比较**：
   按每次更新参数时使用的样本粒度与数据流形态，梯度下降分为四种模式：

   | 方法 | 训练集形态 | 单步计算样本数 | 单步开销 | 收敛轨迹稳定性 | 核心适用场景与优劣 |
   | --- | --- | --- | --- | --- | --- |
   | **批量梯度下降（BGD）** | 固定离线集 | **全部 `$m$` 个样本** | 极高 | 非常平稳，直指极小 | 小数据集精确求解；海量数据下每走一步都要扫全表，迭代太慢 |
   | **随机梯度下降（SGD）** | 固定离线集 | **单个样本（`$1$` 个）** | 极低 | 梯度噪声大，剧烈抖动 | 单步极快且随机扰动有助于跳出浅局部极小，但无法吃满矩阵并行且终点附近来回晃 |
   | **小批量（Mini-Batch GD）** | 固定离线集 | **`$B$` 个子样本（`$1 < B < m$`）** | 适中 | 较平稳，兼顾效率与方差 | **深度学习绝对主流**（如 `$B=32 \sim 256$`），兼顾 GPU 张量并行吞吐与梯度估计稳定性 |
   | **在线梯度下降（Online GD）** | **实时数据流** | 实时到达的单条/微批样本 | 极低 | 随实时分布动态迁移 | **用完即弃、不存全量历史**；广泛用于搜索广告点击率（CTR）预估等用户兴趣实时漂移的在线系统 |

3. **计算图上的复合导数（反向传播雏形）**：
   复杂模型本质上是由基本算子拼接而成的有向无环**计算图**。计算图求导依赖微积分**多路径链式法则**：若 `$z = f(u, v)$` 而中间节点 `$u(t), v(t)$` 均依赖底层变量 `$t$`，则 `$t$` 的总导数等于沿所有通路传回的局部导数乘积之和：
   $$
   \frac{\mathrm dz}{\mathrm dt} = \frac{\partial z}{\partial u}\frac{\mathrm du}{\mathrm dt} + \frac{\partial z}{\partial v}\frac{\mathrm dv}{\mathrm dt}.
   $$
   例如单通路复合函数 `$f(u) = u^2,\ u = g(x) = 2x + 1$`，直接将内层输出代入外层导数再乘内层导数：`$\bigl(f(g(x))\bigr)' = 2g(x)\cdot g'(x) = 2(2x+1)\times 2 = 8x + 4$`。下一章的神经网络反向传播正是把这一规则高效复用到成百上千层矩阵节点上。

---

<a class="dl-anchor" id="dl05"></a>

### 模型评估、偏差方差分解与类别不平衡

单一数字无法脱离业务代价评判好坏。完善的评估体系需要回答三个问题：**泛化误差由哪几部分构成？样本有限时如何稳健估计泛化能力？正负样本极不均衡或错判代价不对称时该看什么指标？**

#### 经验误差、泛化误差与偏差—方差分解

模型在训练集上的误差称为**经验误差（训练误差）**，在未见新样本集上的期望误差称为**泛化误差**。对回归平方损失而言，学习器在测试点上的期望泛化误差可精确分解为三项之和：

$$
\text{Error} = \text{Bias}^2 + \text{Variance} + \text{Noise}.
$$

- **偏差（Bias）**：模型在不同训练集上平均预测值与真实值之间的偏离，刻画学习算法本身的**拟合能力（精准度）**。偏差过大对应**欠拟合（Underfitting）**。
- **方差（Variance）**：每次换一份同分布训练集重新训练时，模型预测结果围绕其期望值的波动离散度，刻画模型的**稳定性**。方差过大说明模型把训练集特有噪声也死记硬背了下来，对应**过拟合（Overfitting）**。
- **噪声（Noise）**：数据生成过程与标注本身固有的不可约随机误差，决定了**当前任务上任何学习算法所能达到的泛化误差理论下界**。

{% tabs 欠拟合与过拟合的三维观察图景及对策 %}
<!-- tab 三种横轴下的误差曲线 -->
观察训练误差与测试（验证）误差随不同超参轴的变化，要注意方向差异：
1. **横轴为训练样本数量**：欠拟合时两条曲线最终都停在高位；过拟合时训练误差很低、测试误差高悬，随着样本量持续增加，两条曲线逐渐靠拢。
2. **横轴为模型复杂度（如多项式阶数、网络层宽）**：左侧复杂度过低处两者皆高（**欠拟合 / 高偏差**）；右侧复杂度过高处训练误差趋近 `$0$` 而测试误差U型反弹飙升（**过拟合 / 高方差**）；中间测试误差最低谷才是理想容量。
3. **横轴为正则化系数 `$\lambda$`**（**与复杂度轴恰好左右镜像！**）：左侧 `$\lambda \to 0$` 缺乏约束易**过拟合**；右侧 `$\lambda$` 过大把有效权重也压死，反而造成**欠拟合**！
<!-- endtab -->
<!-- tab 欠拟合与过拟合系统药方 -->
- **如何解决欠拟合（降低偏差）**：
  ① **扩充有效特征**：挖掘上下文、统计聚合特征，或构造**多项式/交叉特征**（如推荐系统中的 FM / FFM 模型在一次线性项基础上显式引入二阶特征交叉）；② **提高模型容量**：加深加宽网络、换用非线性核或集成提升树（GBDT）；③ **减小正则化惩罚系数 `$\lambda$`**；④ 检查学习率是否过小或训练轮数不足。
- **如何解决过拟合（降低方差）**：
  ① **清洗脏数据与错误标签**，增加多样化真实样本或实施合理**数据增强**；② **降低模型复杂度**或剔除冗余噪声特征；③ **增大正则化系数**（`$L_1/L_2$` 权重衰减）；④ 神经网络中使用 **Dropout**、**早停（Early Stopping，按验证集最低点截断迭代）**；⑤ 决策树中执行**预剪枝或后剪枝**。
<!-- endtab -->
{% endtabs %}

#### 交叉验证、标准差度量与模型比较检验

当数据总量不大、单次随机切分验证集偶然波动较大时，工程上采用**交叉验证（Cross-Validation）**来稳健估计泛化误差：

- **`$K$` 折交叉验证（`$K$-Fold CV`）**：将 `$N$` 个样本均匀（分类任务常做**分层抽样**以保持每折类别比例一致）切分为 `$K$` 份（最常用 **`$K = 10$`** 或 `$K = 5$`，保证每次训练集至少占总样本 `$50\%$` 以上）。轮流拿其中 `$1$` 份作验证集、其余 `$K-1$` 份作训练集，重复训练评估 `$K$` 次，最后取 `$K$` 次验证误差的**均值 `$\pm$` 标准差**作为最终泛化评估。极端情形 `$K = N$`（每次只留 `$1$` 个样本验证）称为**留一交叉验证（LOOCV）**，无随机划分偏差但需要训练 `$N$` 次模型，计算开销极大。
- **为什么汇报波动时优先用标准差（`$S$`）而不是方差（`$S^2$`）？**（注：总体标准差除以 `$N$`，无偏样本标准差定义为 `$S = \sqrt{\frac{1}{N-1}\sum_{i=1}^N (x_i - \bar x)^2}$`）：
  ① **同数量级**，便于对离散幅度建立直观体感；② **同物理量纲（单位一致）**，可直接与均值写成 `$\bar x \pm S$` 做加减区间运算；③ 数据近似正态分布时，可直接套用 `$\pm 1S, \pm 2S, \pm 3S$` 覆盖约 `$68.3\%, 95.5\%, 99.73\%$` 样本的经验法则。
- **多模型比较检验的四个维度**：正式选型除了比均值，还需综合审视**正确性**（稳定性、鲁棒性、收敛趋势）、**有效性**（误差分布、参数敏感性、配对 `$t$` 检验或 McNemar 统计显著性检验）、**有用性**（关键业务拐点表现）与**高效性**（训练及线上推理的时空复杂度）。

#### 分类与回归指标、ROC/AUC、PR 曲线与代价敏感分析

在二分类任务中，按真实标签（正例 `$P$` / 负例 `$N$`）与预测结果组合出四格**混淆矩阵**：真正例 `TP`、假正例（误报）`FP`、假负例（漏报）`FN`、真负例 `TN`。由此派生出一整套互补指标：

| 指标名称 | 计算公式 | 核心视角与适用说明 |
| --- | --- | --- |
| **准确率（Accuracy）与错误率** | `$\mathrm{Acc} = \dfrac{TP + TN}{P + N}$，`$\mathrm{Err} = 1 - \mathrm{Acc}$` | 全局判对/判错占比；**极度不平衡时完全失真**（如地震预测天天猜“不地震”准确率 `99.9%`，却漏掉唯一真地震） |
| **查准率 / 精确率（Precision）** | `$P_{\text{prec}} = \dfrac{TP}{TP + FP}$` | 报出的阳性名单里有多少真阳性（控制误报骚扰与人工复核浪费） |
| **查全率 / 召回率 / 灵敏度** | `$R_{\text{rec}} = \mathrm{Sensitivity} = \mathrm{TPR} = \dfrac{TP}{TP + FN}$` | 所有真实正例找回了多少（重疾筛查、地震/欺诈预警的核心底线） |
| **特异性（Specificity）** | `$\mathrm{Specificity} = \dfrac{TN}{FP + TN} = 1 - \mathrm{FPR}$` | 所有真实负例中被正确排除的比例；与灵敏度成对刻画医学诊断性能 |
| **`$F_1$-Score** | `$\dfrac{2 P_{\text{prec}} R_{\text{rec}}}{P_{\text{prec}} + R_{\text{rec}}} = \dfrac{2TP}{2TP + FP + FN}$` | 查准率与查全率的调和平均，任一端过低都会拉低 `$F_1$` |
| **宏平均 Macro-`$F_1$` vs 微平均 Micro-`$F_1$`** | Macro：`$\frac{1}{K}\sum_{k=1}^K F_{1,k}$`；Micro：先累加全局 `$\sum TP_k$` 等再算 `$F_1$` | 多分类全局评测：**Macro-`$F_1$` 平等对待每个类别（受稀有小类表现主导）**；**Micro-`$F_1$` 平等对待每个样本（受高频大类主导）** |
| **回归核心指标** | `$\mathrm{MSE}, \mathrm{RMSE} = \sqrt{\mathrm{MSE}}, \mathrm{MAE}$`、相对绝对误差 `$\mathrm{RAE}$`、决定系数 `$R^2$` | `RMSE/MAE` 与目标同单位（`RMSE` 更重罚大误差）；`$R^2 = 1 - \frac{\sum (y_i - \hat y_i)^2}{\sum (y_i - \bar y)^2}$` 衡量相对“恒猜均值基准”提升的比例 |

**什么样的分类器才是最好的？** 不存在所有指标同时最优的万能分类器（除了理想零误差情形）。例如 1000 次地震监测中只有 1 次真地震，模型 A 全猜不地震（准确率 `99.9%`，召回率 `0%`），模型 B 报了 5 次警其中命中那 1 次真地震、误报 4 次（准确率略降至 `99.6%`，召回率升至 `100%`）——在灾害预警里显然模型 B 远优于 A。工程选型必须先定业务底线（在可容忍误报预算内最大化召回，或反之），并综合推理耗时、缺失/异常值鲁棒性、可扩展性与可解释性做权衡。

**ROC 曲线、AUC 与 PR 曲线**：将所有测试样本按模型输出的正类得分从高到低排序，依次把每个得分作为分类阈值，在横轴 **`$\mathrm{FPR} = \frac{FP}{FP+TN}$`**（`$1 -$ 特异性`）、纵轴 **`$\mathrm{TPR} = \frac{TP}{TP+FN}$`**（灵敏度/召回率）平面上描点连线，即得 **ROC 曲线**：

- **四个特殊端点**：左上角 **`$(0, 1)$`** 为零误报零漏报的完美分类器；右下角 `$(1, 0)$` 为全判反的最差分类器；左下角 `$(0, 0)$` 为阈值无穷高、全部判负；右上角 `$(1, 1)$` 为全部判正；对角线 `$y = x$` 对应随机猜测（`$\mathrm{AUC} = 0.5$`）。
- **AUC 的几何计算与概率本质**：按横坐标排序相邻点，累加梯形面积 `$\sum \Delta \mathrm{FPR}_i \cdot \frac{\mathrm{TPR}_i + \mathrm{TPR}_{i+1}}{2}$` 即得曲线下面积 **AUC**。它严格等于**随机抽取一个正样本和一个负样本时，分类器给正样本打分高于负样本的概率**（同分计 `$0.5$`）。例如 `$5$` 正 `$5$` 负按分从高到低排成 `[1, 1, 1, 1, 0, 1, 0, 0, 0, 0]`，只有第 5 个负例排在了最后 1 个正例前面（`$25$` 对正负配对中赢了 `$24$` 对），故 `$\mathrm{AUC} = 24/25 = 0.96$`（左上角缺失的小方格面积 `$0.2 \times 0.2 = 0.04$` 恰好是负例排在正例前面的概率）。
- **ROC 的分布不变性 vs PR 曲线（平均精度 AP）**：因为 `TPR` 只在正例内部统计、`FPR` 只在负例内部统计，**当测试集正负样本比例发生改变（只要各类内部特征分布不变）时，ROC 曲线与 AUC 保持不变**！但正例极稀少时，哪怕很小的 `FPR` 乘上庞大的负例基数也会产生大量误报 `FP`，拉低查准率。此时应同时查看以 Recall 为横轴、Precision 为纵轴的 **PR 曲线**（其曲线下面积即目标检测常用的 **AP，Average Precision**）。

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/roc-pr-five.svg" alt="同一组五样本分数在四个阈值下的 ROC 与 PR 曲线对比（PR 图仅连接有预测正例的观测点）"></div>

在下方交互面板中，先拖动阈值观察同条 ROC 曲线上工作点的移动，再把数据场景从「均衡（50% 正例）」切到「极度不平衡（5% 正例）」，直观验证 **ROC 曲线纹丝不动，而查准率与 `$F_1$` 大幅下跌**：

<div class="dl-lab" id="lab-roc" data-title="分类阈值与 ROC 曲线"><iframe title="分类阈值与 ROC 曲线" loading="lazy" src="lab.html?demo=roc" height="420"></iframe></div>

{% hideToggle 深入 · 代价敏感错误率、代价曲线与类别不平衡八大解法 %}

1. **代价敏感错误率与代价曲线（Cost Curve）**：
   当“把正例漏判为负例”的代价 `$c_{01}$` 与“把负例误报为正例”的代价 `$c_{10}$` 不相等时，代价敏感错误率为 `$E(f; D; c) = \frac{1}{m}\bigl(\sum_{\boldsymbol{x}_i \in D^+} \mathbb{I}(f(\boldsymbol{x}_i)\neq 1)c_{01} + \sum_{\boldsymbol{x}_i \in D^-} \mathbb{I}(f(\boldsymbol{x}_i)\neq 0)c_{10}\bigr)$`。
   为了在任意先验正例比例 `$p$` 与代价配比下直观读出期望总体代价，定义横轴为**正例概率代价** `$P(+)\mathrm{cost} = \dfrac{p\,c_{01}}{p\,c_{01} + (1-p)c_{10}} \in [0, 1]$`，纵轴为**归一化代价** `$\mathrm{Cost}_{\text{norm}} = \dfrac{\mathrm{FNR}\cdot p\,c_{01} + \mathrm{FPR}\cdot (1-p)c_{10}}{p\,c_{01} + (1-p)c_{10}} \in [0, 1]$`（其中假阴率 `$\mathrm{FNR} = 1 - \mathrm{TPR}$`）。此时 **ROC 平面上的每一个点 `$(\mathrm{FPR}, \mathrm{TPR})$`，都对偶映射为代价平面上连接 `$(0, \mathrm{FPR})$` 与 `$(1, \mathrm{FNR})$` 的一条直线段**；所有阈值线段围成的**下包络线下方总面积**，即为所有条件下该学习器的期望总体代价！
2. **类别不平衡的八类常见工程对策**：
   - **扩充数据集**：优先补采更具代表性的少数类样本；
   - **多数类欠采样**：缩减大类规模，为防随机丢弃丢失关键分布信息，可用 **EasyEnsemble** 将多数类切分为多个子集分别与少数类训练集成学习器；
   - **少数类过采样**：避免简单复制造成过拟合，常用 **SMOTE**（在少数类样本 `$\boldsymbol{a}$` 与其近邻 `$\boldsymbol{b}$` 连线上随机插值合成新样本）或 **ADASYN**（对周围多数类密集的“难学”少数类样本赋予更高权重，自适应合成更多边界样本）；*注意必须先切分训练/验证集，仅对训练集做重采样！*
   - **代价敏感/损失加权**：提高少数类样本错判损失权重（如 Focal Loss 或 `class_weight`），同步检查概率校准；
   - **更换评价指标**：弃用准确率，改看 PR-AUC（AP）、约定查准率下的召回率或指定阈值区间的 ROC；
   - **尝试不同归纳偏置的算法**（如树集成对比线性模型）；
   - **转换建模视角**：当正例极端罕见（如百万人中几例故障）时，转化为**异常检测（Anomaly Detection）**或**变化趋势检测**；
   - **问题细化拆分**：将笼统的大类或复杂长尾场景按业务子来源拆成若干分布更均衡的子任务分别建模。

{% endhideToggle %}

---

### 维数灾难与特征降维：PCA、KPCA 与 LDA

#### 为什么会产生“维数灾难”及如何避免

初看之下，给样本增加更多特征似乎总能提供更多信息：例如 10 个包含三角形与圆的样本在 1 维直线上交错不可分，升到 3 维后很容易找到一个平面把它们彻底切开。然而把这架 3 维分类器投回真实测试分布时，泛化表现往往惨不忍睹——这就是**维数灾难（Curse of Dimensionality）**，其背后有三重严酷的几何机制：

1. **样本密度随维数指数级稀释**：设每个特征取值跨度为 `$5$`，10 个训练样本在 1 维线段上的密度为 `$10 / 5 = 2$`；升到 2 维正方形面积 `$25$`，密度跌至 `$10 / 25 = 0.4$`；升到 3 维立方体体积 `$125$`，密度仅剩 `$10 / 125 = 0.08$`。高维空间极度空旷，训练样本看似轻松线性可分，实则只是分类器死记了稀疏孤立点的特例，造成严重过拟合。
2. **覆盖固定比例局部体积所需的单维跨度急剧膨胀**：在 `$[0,1]^d$` 单位超立方体中，若想捕获 `$20\%$` 的分布体积，1 维只需取长度 `$0.20$` 的区间；2 维需要边长 `$0.2^{1/2} \approx 0.45$`；3 维需要边长 `$0.2^{1/3} \approx 0.58$`。维数一高，“局部邻域”在每一维上几乎要跨满整个值域，不再具有局部性（所需样本量随维数呈指数增长）。
3. **高维质量向超立方体“角落”集中**：`$d$` 维超立方体的内切超球体积与超立方体体积之比随 `$d \to \infty$` 迅速趋于 `$0$`。绝大多数样本不再聚集在中心球体内，而是散落在远离中心的各个角落，欧氏距离最大与最小之比趋近于 `$1$`，基于距离的分类与检索随之退化。

**降维的必要性与避免维数灾难的途径**：通过**特征选择**（如 Lasso `$L_1$` 稀疏筛选剔除无关变量）或**子空间投影降维**（PCA、LDA、SVD、核降维 KPCA 及流形学习 Isomap/LLE、小波变换），可以消除特征间的**多重共线性**（避免参数解空间不稳定）、滤除低能量噪声、将高维数据压缩到 2D/3D 直观可视化，并大幅削减后续模型的存储与算力开销。

#### 主成分分析（PCA）推导与核主成分分析（KPCA）

**主成分分析（Principal Component Analysis, PCA）**是最经典的**无监督线性降维**方法：将中心化后的 `$n$` 维样本 `$\{\boldsymbol{x}^{(1)}, \dots, \boldsymbol{x}^{(m)}\}$`（已满足 `$\sum_{i=1}^m \boldsymbol{x}^{(i)} = \boldsymbol{0}$`）通过标准正交基矩阵 `$\boldsymbol{W} = [\boldsymbol{w}_1, \dots, \boldsymbol{w}_{d'}] \in \mathbb{R}^{n \times d'}$`（满足 `$\boldsymbol{W}^\top \boldsymbol{W} = \boldsymbol{I}_{d'}$`，`$d' < n$`）投影为低维正交主元 `$\boldsymbol{z}^{(i)} = \boldsymbol{W}^\top \boldsymbol{x}^{(i)}$`。评价“哪组投影方向最能代表原数据”有两个完全等价的几何准则：

- **最近重构性**：样本点到投影超平面的欧氏距离平方和最小；
- **最大可分性（最大方差）**：样本点在超平面上的投影尽可能散开（保留最大方差能量，正交对角化协方差矩阵使新特征间协方差为 `$0$`，去冗余、去低特征值噪声）。

用**最小重构距离**即可三步推出 PCA 的特征方程：用低维坐标重构原样本得 `$\hat{\boldsymbol{x}}^{(i)} = \boldsymbol{W}\boldsymbol{z}^{(i)} = \boldsymbol{W}\boldsymbol{W}^\top \boldsymbol{x}^{(i)}$`，利用 `$\boldsymbol{W}^\top \boldsymbol{W} = \boldsymbol{I}_{d'}$` 展开总重构误差：

$$
\sum_{i=1}^m \bigl\lVert \boldsymbol{W}\boldsymbol{z}^{(i)} - \boldsymbol{x}^{(i)} \bigr\rVert_2^2
= \sum_{i=1}^m \Bigl[(\boldsymbol{z}^{(i)})^\top \boldsymbol{z}^{(i)} - 2(\boldsymbol{z}^{(i)})^\top \boldsymbol{W}^\top \boldsymbol{x}^{(i)} + (\boldsymbol{x}^{(i)})^\top \boldsymbol{x}^{(i)}\Bigr]
= -\operatorname{tr}\!\left(\boldsymbol{W}^\top \Bigl(\sum_{i=1}^m \boldsymbol{x}^{(i)}(\boldsymbol{x}^{(i)})^\top\Bigr)\boldsymbol{W}\right) + \text{const}.
$$

记样本散度（未除 `$m$` 的协方差）矩阵为 `$\boldsymbol{S} = \boldsymbol{X}\boldsymbol{X}^\top = \sum_{i=1}^m \boldsymbol{x}^{(i)}(\boldsymbol{x}^{(i)})^\top$`（注意它度量的是**特征维度与维度之间**的协方差，而非样本间关系）。最小化重构误差等价于在 `$\boldsymbol{W}^\top\boldsymbol{W}=\boldsymbol{I}_{d'}$` 约束下最大化 `$\operatorname{tr}(\boldsymbol{W}^\top \boldsymbol{S}\boldsymbol{W})$`。构造拉格朗日函数 `$L(\boldsymbol{W}) = -\operatorname{tr}(\boldsymbol{W}^\top \boldsymbol{S}\boldsymbol{W}) + \operatorname{tr}\bigl(\boldsymbol{\Lambda}(\boldsymbol{W}^\top\boldsymbol{W} - \boldsymbol{I}_{d'})\bigr)$`，对 `$\boldsymbol{W}$` 求导令为零，即得：

$$
\boldsymbol{S}\boldsymbol{W} = \boldsymbol{W}\boldsymbol{\Lambda} \quad \Longleftrightarrow \quad \boldsymbol{S}\boldsymbol{w}_j = \lambda_j \boldsymbol{w}_j.
$$

由此水落石出：**PCA 的完整流程**就是 ① 所有样本减去均值中心化；② 计算协方差矩阵；③ 对协方差矩阵做特征值分解（或直接对中心化数据矩阵做 SVD）；④ 取**前 `$d'$` 个最大特征值** `$\lambda_1 \ge \dots \ge \lambda_{d'}$`（若未直接指定 `$d'$`，可给定累计方差贡献率阈值 `$\tau \in (0, 1]$`，如 `$\tau = 95\%$`，取满足 `$\frac{\sum_{i=1}^{d'}\lambda_i}{\sum_{i=1}^n \lambda_i} \ge \tau$` 的最小 `$d'$`）对应的单位特征向量排成 `$\boldsymbol{W}$`；⑤ 投影输出 `$\boldsymbol{z}^{(i)} = \boldsymbol{W}^\top \boldsymbol{x}^{(i)}$`。

- **PCA 的优缺点**：优点是完全无超参、各主成分两两正交消除共线性、仅靠特征分解易于实现；缺点是新主成分是全部原始特征的线性混合，**物理可解释性变模糊**，且因为完全不看类别标签，**方差很小的非主成分方向可能恰恰承载着区分不同类别的关键判别信息**，盲目丢弃会损害下游分类！
- **KPCA（核主成分分析）与 PCA 的区别**：标准 PCA 假设数据嵌在线性超平面附近；若数据分布呈瑞士卷或同心圆等非线性流形，**KPCA** 先借非线性映射 `$\phi: \mathbb{R}^n \to \mathbb{R}^N$`（`$N \gg n$`）将数据隐式投到高维特征空间，再通过核矩阵 `$K_{ij} = \kappa(\boldsymbol{x}^{(i)}, \boldsymbol{x}^{(j)}) = \phi(\boldsymbol{x}^{(i)})^\top\phi(\boldsymbol{x}^{(j)})$`（中心化后）求解高维协方差特征分解。它能提取非线性主成分，代价是需要存储和分解 `$m \times m$` 核矩阵，样本量大时计算开销远高于线性 PCA。

#### 线性判别分析（LDA）及与 PCA 的全方位对比

既然无监督 PCA 可能丢掉判别方向，手头**有类别标签**时，就应当请出有监督降维代表——**线性判别分析（Linear Discriminant Analysis, LDA）**。它的核心思想可以用十个字概括：**“投影后类内方差最小，类间方差最大”**（同类投影点尽可能抱团紧凑，异类投影中心尽可能远离）。

<img class="dl-figure" src="deep-learning-500-interactive/pca-lda-svm.svg" alt="左图对比无监督 PCA 最大方差轴（两类投影重叠）与有监督 LDA 最优判别轴；右图展示 SVM 最大间隔与支持向量">

以二分类 `$y \in \{0, 1\}$` 为例：设第 `$j$` 类样本集 `$\mathcal{X}_j$` 的均值为 `$\boldsymbol{\mu}_j = \frac{1}{N_j}\sum_{\boldsymbol{x}\in\mathcal{X}_j}\boldsymbol{x}$`，类内散度矩阵为 `$\boldsymbol{\Sigma}_j = \sum_{\boldsymbol{x}\in\mathcal{X}_j}(\boldsymbol{x} - \boldsymbol{\mu}_j)(\boldsymbol{x} - \boldsymbol{\mu}_j)^\top$`。将样本投影到直线方向 `$\boldsymbol{w}$` 上，两类中心投影距离平方为 `$(\boldsymbol{w}^\top\boldsymbol{\mu}_0 - \boldsymbol{w}^\top\boldsymbol{\mu}_1)^2 = \boldsymbol{w}^\top (\boldsymbol{\mu}_0 - \boldsymbol{\mu}_1)(\boldsymbol{\mu}_0 - \boldsymbol{\mu}_1)^\top \boldsymbol{w} = \boldsymbol{w}^\top \boldsymbol{S}_b \boldsymbol{w}$`，两类投影后的类内散度之和为 `$\boldsymbol{w}^\top (\boldsymbol{\Sigma}_0 + \boldsymbol{\Sigma}_1)\boldsymbol{w} = \boldsymbol{w}^\top \boldsymbol{S}_w \boldsymbol{w}$`。同时拉大分子、压小分母，即最大化 **Fisher 广义瑞利商**：

$$
\max_{\boldsymbol{w}} J(\boldsymbol{w}) = \frac{\boldsymbol{w}^\top \boldsymbol{S}_b \boldsymbol{w}}{\boldsymbol{w}^\top \boldsymbol{S}_w \boldsymbol{w}},
\qquad
\boldsymbol{S}_w = \boldsymbol{\Sigma}_0 + \boldsymbol{\Sigma}_1,\quad
\boldsymbol{S}_b = (\boldsymbol{\mu}_0 - \boldsymbol{\mu}_1)(\boldsymbol{\mu}_0 - \boldsymbol{\mu}_1)^\top.
$$

当 `$\boldsymbol{S}_w$` 可逆时，根据广义瑞利商极值性质，最大化 `$J(\boldsymbol{w})$` 等价于求解 `$\boldsymbol{S}_w^{-1}\boldsymbol{S}_b \boldsymbol{w} = \lambda \boldsymbol{w}$` 的最大特征值对应特征向量（二分类中因 `$\boldsymbol{S}_b \boldsymbol{w}$` 方向恒平行于 `$\boldsymbol{\mu}_0 - \boldsymbol{\mu}_1$`，可直接解出 `$\boldsymbol{w} \propto \boldsymbol{S}_w^{-1}(\boldsymbol{\mu}_0 - \boldsymbol{\mu}_1)$`）。推广到 `$k$` 类多分类时，`$\boldsymbol{S}_w = \sum_{c=1}^k \sum_{\boldsymbol{x}\in\mathcal{X}_c}(\boldsymbol{x}-\boldsymbol{\mu}_c)(\boldsymbol{x}-\boldsymbol{\mu}_c)^\top$`，`$\boldsymbol{S}_b = \sum_{c=1}^k N_c(\boldsymbol{\mu}_c - \boldsymbol{\mu})(\boldsymbol{\mu}_c - \boldsymbol{\mu})^\top$`，取 **`$\boldsymbol{S}_w^{-1}\boldsymbol{S}_b$` 前 `$d$` 个最大特征值对应的特征向量**组成投影矩阵 `$\boldsymbol{W}$`，即可既做有监督降维，又直接按投影位置分类。

| 对比维度 | 线性判别分析（LDA） | 主成分分析（PCA） |
| --- | --- | --- |
| **相同点** | 均为经典线性投影降维方法；核心求解均借助矩阵特征分解思想；在类条件/整体服从高斯分布假设下性质最优 | 同左 |
| **是否使用标签** | **有监督降维**（依赖每个样本的类别标签 `$y_i$`） | **无监督降维**（完全不看类别标签） |
| **投影优化目标** | 最大化类间散度与类内散度之比（挑选**分类判别性能最好**的方向） | 最大化整体投影方差 / 最小化正交重构误差（保留**全局最大能量**方向） |
| **降维目标维数上限** | **最多只能降到 `$k - 1$` 维**（`$k$` 个类中心与全局均值满足 `$\sum N_c(\boldsymbol{\mu}_c-\boldsymbol{\mu})=\boldsymbol{0}$`，故 `$\operatorname{rank}(\boldsymbol{S}_b) \le k - 1$`！） | **无类别数上限**（`$1 \le d' \le n$` 均可） |
| **优缺点与失效场景** | 目的明确、善用类别先验；但**不适合非高斯多峰分布**、**当类别区分靠方差差异而非均值差异（如同心圆）时失效**，且小样本高维下 `$\boldsymbol{S}_w$` 易奇异过拟合 | 不受标签噪声干扰、正交去相关；但主成分语义模糊，且可能把小方差高判别力的关键分类方向当作噪声丢掉 |

在下方交互实验中，蓝、红两团平行细长点云的**最大总方差方向（约 `$30^\circ$`）恰好沿着点云长轴**，而**区分两类的方向（约 `$125^\circ$`）垂直于长轴**。亲手切换上方两个预设按钮或拖动角度滑块，一眼看穿 PCA 与 LDA 的本质差异：

<div class="dl-lab" id="lab-pca" data-title="无监督 PCA 与有监督 LDA 投影对比"><iframe title="无监督 PCA 与有监督 LDA 投影对比" loading="lazy" src="lab.html?demo=pca" height="430"></iframe></div>

---

### 支持向量机（SVM）：最大间隔、对偶推导与核函数

给定线性可分的二分类样本 `$(\boldsymbol{x}_i, y_i)$`（约定 `$y_i \in \{-1, +1\}$`），感知机或逻辑回归可能找出无数条能分开两类的超平面 `$\boldsymbol{w}^\top \boldsymbol{x} + b = 0$`。**支持向量机（Support Vector Machine, SVM）**追问的是：**哪一条分割超平面泛化最稳健？** 答案是到两侧最近样本点几何距离最大的**最大间隔超平面**（回顾前图右侧面板）：

- 当样本严格线性可分时，通过**硬间隔（Hard Margin）**最大化学习线性可分 SVM；
- 当存在少量越界噪声、近似线性可分时，引入松弛变量 `$\xi_i \ge 0$` 与惩罚系数 `$C$`，通过**软间隔（Soft Margin）**最大化学习线性 SVM；
- 当原始空间严重线性不可分时，结合**核技巧（Kernel Trick）**与软间隔学习非线性 SVM。

#### 为什么引入拉格朗日对偶问题及推导理解

缩放 `$\boldsymbol{w}, b$` 使两侧距离超平面最近的点满足函数间隔 `$y_i(\boldsymbol{w}^\top \boldsymbol{x}_i + b) = 1$`，此时两条平行间隔边界之间的几何总宽度为 `$\dfrac{2}{\lVert \boldsymbol{w} \rVert_2}$`。最大化间隔等价于凸二次规划原问题：

$$
\min_{\boldsymbol{w},\,b}\ \frac{1}{2}\lVert \boldsymbol{w} \rVert_2^2 \qquad \text{s.t.}\quad 1 - y_i(\boldsymbol{w}^\top \boldsymbol{x}_i + b) \le 0,\quad i = 1, \dots, m.
$$

为每个不等式约束引入拉格朗日乘子 `$\alpha_i \ge 0$`，构造拉格朗日函数 `$\mathcal{L}(\boldsymbol{w}, b, \boldsymbol{\alpha}) = \frac{1}{2}\lVert \boldsymbol{w} \rVert_2^2 + \sum_{i=1}^m \alpha_i\bigl(1 - y_i(\boldsymbol{w}^\top \boldsymbol{x}_i + b)\bigr)$`。注意原问题等价于无约束极小极大问题 `$\min_{\boldsymbol{w}, b}\max_{\boldsymbol{\alpha} \ge 0} \mathcal{L}(\boldsymbol{w}, b, \boldsymbol{\alpha})$`（因为一旦某样本违反约束使括号 `$> 0$`，内层 `$\max_{\boldsymbol{\alpha}\ge 0}$` 就会把目标推向 `$+\infty$`；满足约束时内层最大值为 `$\frac{1}{2}\lVert\boldsymbol{w}\rVert_2^2$`）。交换 `$\min$` 与 `$\max$` 顺序即得到**拉格朗日对偶问题**：

$$
\max_{\boldsymbol{\alpha} \ge 0}\ \min_{\boldsymbol{w},\,b}\ \mathcal{L}(\boldsymbol{w}, b, \boldsymbol{\alpha}).
$$

对任意可行解 `$(\boldsymbol{w}^*, b^*)$` 与 `$\boldsymbol{\alpha} \ge 0$`，恒有弱对偶下界 `$p^* = \frac{1}{2}\lVert\boldsymbol{w}^*\rVert_2^2 \ge \mathcal{L}(\boldsymbol{w}^*, b^*, \boldsymbol{\alpha}) \ge \min_{\boldsymbol{w},b}\mathcal{L}(\boldsymbol{w}, b, \boldsymbol{\alpha})$`；而 SVM 原问题为满足 Slater 条件的凸二次规划，**强对偶成立（对偶最优值与原问题完全等价）**！先对内层 `$\boldsymbol{w}, b$` 求偏导令为零，得 `$\boldsymbol{w} = \sum_{i=1}^m \alpha_i y_i \boldsymbol{x}_i$` 及 `$\sum_{i=1}^m \alpha_i y_i = 0$`，回代即消去 `$\boldsymbol{w}, b$` 得到只含 `$\boldsymbol{\alpha}$` 的对偶二次规划：

$$
\max_{\boldsymbol{\alpha}}\ \sum_{i=1}^m \alpha_i - \frac{1}{2}\sum_{i=1}^m \sum_{j=1}^m \alpha_i \alpha_j y_i y_j \langle \boldsymbol{x}_i, \boldsymbol{x}_j \rangle \qquad \text{s.t.}\quad \alpha_i \ge 0,\ \sum_{i=1}^m \alpha_i y_i = 0.
$$

**SVM 引入对偶问题的三大核心收益**：
1. **约束大幅简化且恒为凸优化**：将原空间 `$m$` 个复杂不等式约束转化为简单的盒约束 `$\alpha_i \ge 0$`（软间隔为 `$0 \le \alpha_i \le C$`）加一条线性等式约束；
2. **自然导出支持向量稀疏性**：由 KKT 互补松弛条件 `$\alpha_i\bigl(1 - y_i(\boldsymbol{w}^\top\boldsymbol{x}_i + b)\bigr) = 0$`，所有远离间隔边界的内部样本必有 `$\alpha_i = 0$`！**最终决策超平面 `$f(\boldsymbol{x}) = \operatorname{sign}\!\left(\sum_{i \in \mathrm{SV}} \alpha_i y_i \langle \boldsymbol{x}_i, \boldsymbol{x}\rangle + b\right)$` 完全只由少数几个 `$\alpha_i > 0$` 的支持向量决定**——增删海量非支持向量对模型毫无影响，计算复杂度取决于支持向量数目而非特征空间维数！
3. **无缝接入核函数（Kernel Trick）**：对偶目标与预测式中样本特征仅以**成对内积 `$\langle \boldsymbol{x}_i, \boldsymbol{x}_j \rangle$`** 的形式出现！

#### 核函数的特点与常用核函数

当低维空间线性不可分时，直接显式构造非线性映射 `$\phi(\boldsymbol{x})$` 升到超高维甚至无穷维空间，会让内积计算遭遇维数灾难。**核函数** `$\kappa(\boldsymbol{x}, \boldsymbol{z}) = \langle \phi(\boldsymbol{x}), \phi(\boldsymbol{z}) \rangle$` 的妙处在于：**无需知道显式映射 `$\phi$` 的具体形式，直接在原低维输入空间算一个二元函数，就能等价获得高维特征空间的内积结果**，计算复杂度与高维映射维数无关！

| 核函数名称 | 数学表达式（`$\sigma > 0$`） | 参数含义与适用特点 |
| --- | --- | --- |
| **线性核（Linear）** | `$\kappa(\boldsymbol{x}, \boldsymbol{z}) = \boldsymbol{x}^\top \boldsymbol{z} + c$` | 不升维，参数最少速度最快；适合**特征维数已经很高**的场景（如海量词袋文本分类） |
| **多项式核（Polynomial）** | `$\kappa(\boldsymbol{x}, \boldsymbol{z}) = (a\,\boldsymbol{x}^\top \boldsymbol{z} + c)^d$`（`$d \ge 1$`） | 显式对应最高 `$d$` 阶特征交叉多项式；阶数 `$d$` 过大时核值易数值爆炸或过拟合 |
| **高斯核（Gaussian / RBF）** | `$\kappa(\boldsymbol{x}, \boldsymbol{z}) = \exp\!\left(-\dfrac{\lVert \boldsymbol{x} - \boldsymbol{z} \rVert_2^2}{2\sigma^2}\right)$` | 隐式映射至**无穷维空间**，局部拟合能力极强，非线性默认首选；带宽 `$\sigma$` 过小易过拟合、过大退化为线性 |
| **拉普拉斯核 / 指数核** | 拉普拉斯：`$\exp\!\left(-\dfrac{\lVert \boldsymbol{x} - \boldsymbol{z} \rVert}{\sigma}\right)$`；指数：`$\exp\!\left(-\dfrac{\lVert \boldsymbol{x} - \boldsymbol{z} \rVert}{2\sigma^2}\right)$` | 去掉欧氏距离平方，对局部突变与尖锐特征更敏感 |
| **ANOVA 核与 Sigmoid 核** | ANOVA：`$\sum_k \exp\bigl(-\sigma(x^k - z^k)^2\bigr)^d$`；Sigmoid：`$\tanh(a\,\boldsymbol{x}^\top\boldsymbol{z} + c)$` | ANOVA 适合多维回归分解；Sigmoid 核（`$a>0, c<0$`）类似单隐层网络，仅在特定参数下满足半正定 Mercer 条件 |

#### SVM 的优缺点与「逻辑回归 vs SVM」深度对比

- **SVM 核心优点**：小样本高维泛化极强（自带 `$\frac{1}{2}\lVert\boldsymbol{w}\rVert_2^2$` **结构风险最小化**，而非单纯经验风险最小化）；凸二次规划保证**全局最优解**（无神经网络局部极小困扰）；决策仅依赖少数支持向量，对非支持向量区域增删具有强鲁棒性。
- **SVM 主要缺点**：① **大规模样本难以实施**（二次规划涉及 `$m \times m$` 核矩阵存储与计算，样本上十万时内存与耗时剧增，因此海量垃圾邮件或广告点击率常选 LR 或朴素贝叶斯而非核 SVM）；② **原生仅支持二分类**（多分类需靠一对多 OvR、一对一 OvO 或 DAG 组合）；③ 对缺失数据、特征尺度及核函数/带宽超参数选择非常敏感，且不直接输出校准后的概率。

| 对比维度 | 逻辑回归（Logistic Regression） | 支持向量机（SVM） |
| --- | --- | --- |
| **共同点** | 均为有监督分类算法、均为**判别式模型**；不引入非线性核或交叉特征时，两者的分类决策面均为**线性超平面** | 同左 |
| **损失函数与建模哲学** | **对数损失（交叉熵）**；基于概率论伯努利极大似然估计，输出具有明确校准概率含义 | **Hinge 合页损失** `$\max(0, 1-yf(\boldsymbol{x}))$`；基于几何**最大间隔**原理，不依赖概率测度 |
| **样本参与度与异常敏感性** | **全局所有样本**都参与梯度计算，改变远处样本也会微调决策面，对极端离群点较敏感 | **仅边界附近的支持向量**决定超平面，间隔外侧远离边界的样本权重 `$\alpha_i = 0$`，局部鲁棒性强 |
| **结构风险与正则化** | 原生目标是经验风险最小化，**必须额外手动添加** `$L_1/L_2$` 正则项防过拟合 | 目标函数**原生自带** `$\frac{1}{2}\lVert\boldsymbol{w}\rVert_2^2$` 间隔项，天然属于结构风险最小化 |
| **非线性与海量数据取舍** | 非线性主要靠**人工特征交叉与离散分箱**（一般不用核函数，因全样本参算太慢）；**海量样本、超高维稀疏特征下训练极快** | 非线性直接靠对偶**核函数**（推理仅支持向量做核内积）；**小样本中低规模非线性任务优势明显**，数万以上大样本核矩阵开销过重 |

---

### 决策树与树集成：从信息增益到随机森林与 GBDT

#### 决策树三要素、信息熵与剪枝策略

**决策树（Decision Tree）**采用“分而治之”的自顶向下**递归划分（Recursive Partitioning）**思想：从根节点完整训练集出发，每次挑一个最具区分度的特征将当前集合切分为纯度更高的子集，直到样本全属同类、无特征可分或触发停止阈值为止。构建一棵决策树围绕**三大要素**展开：**① 特征选择、② 决策树递归生成、③ 剪枝处理**。

1. **熵、信息增益与信息增益率**：
   设样本集合 `$D$` 共含 `$K$` 个类别，第 `$k$` 类样本占比为 `$p_k = \frac{\lvert C_k \rvert}{\lvert D \rvert}$`，**香农信息熵（Entropy）**度量集合 `$D$` 的标签不确定性（纯度越高熵越小，单一类别时熵为 `$0$`，各类均等时熵最大）：
   $$
   H(D) = -\sum_{k=1}^K \frac{\lvert C_k \rvert}{\lvert D \rvert}\log_2 \frac{\lvert C_k \rvert}{\lvert D \rvert}.
   $$
   - **信息增益（ID3 算法）**：用特征 `$A$`（设将 `$D$` 切分为 `$V$` 个子集 `$D_1, \dots, D_V$`）划分前后集合信息熵的减少量：
     $$
     g(D, A) = H(D) - H(D \mid A) = H(D) - \sum_{v=1}^V \frac{\lvert D_v \rvert}{\lvert D \rvert} H(D_v).
     $$
     信息增益越大，说明按 `$A$` 切分带来的纯度提升越显著。但它的致命弱点是**偏向那些取值种类特别多的特征**（极端如拿“唯一身份证号”切分，每个分支只有 1 个人，条件熵瞬间为 `$0$`，信息增益最大却毫无泛化能力！）。
   - **信息增益率（C4.5 算法）**：在信息增益基础上乘以特征 `$A$` 自身取值分布熵 `$H_A(D) = -\sum_{v=1}^V \frac{\lvert D_v\rvert}{\lvert D\rvert}\log_2 \frac{\lvert D_v\rvert}{\lvert D\rvert}$` 的倒数作为惩罚因子：`$\mathrm{Gain\_Ratio}(D, A) = \dfrac{g(D, A)}{H_A(D)}$`（取值分支越多，`$H_A(D)$` 越大，惩罚越重；CART 树则改用计算更省的基尼指数 `$\mathrm{Gini}(D) = 1 - \sum_k p_k^2$`）。
2. **剪枝策略（防止分支过细死记噪声导致过拟合）**：
   - **预剪枝（Pre-pruning）**：在每次分裂节点前，先在验证集上对比“分裂前作为叶节点”与“分裂后”的泛化精度，若无提升则当场停止分裂。训练极快，但存在“当前一步看似不涨、后续两步组合大涨”的贪心短视（欠拟合）风险。
   - **后剪枝（Post-pruning）**：先让树充分生长到底，再**自底向上**逐一考察非叶节点，若将其子树替换为叶节点能提升（或不降低）验证集精度则剪掉该分支。通常保留分支更合理、泛化更优，代价是建树与回溯开销更大。

#### 随机森林（Random Forest）与 GBDT 的六维对比

单棵决策树虽然白盒可解释性强、无需归一化、兼顾数值与类别特征且推理只需树深 `$O(\log N)$` 次比较，但**极易过拟合且对微小样本变动不稳定（高方差）**。工业界表格数据霸主几乎都是多棵树组成的**集成学习（Ensemble Learning）**，其中最核心的两大流派——**随机森林（Bagging 代表）**与 **GBDT（梯度提升决策树，Boosting 代表）**——相同点是都由多棵树共同决定最终输出，但底层机制有六处本质不同：

| 对比维度 | 随机森林（Random Forest） | 梯度提升树（GBDT） |
| --- | --- | --- |
| **组成基学习器类型** | 可以是**分类树**，也可以是**回归树** | **只能由回归树（CART 回归树）组成**（即便做分类任务，每棵树拟合的也是对数几率的连续负梯度/残差！） |
| **树与树的生成顺序** | **并行独立生成**（Bootstrap 有放回采样 + 节点随机抽特征子集） | **严格串行生成**（后一棵树专门拟合前面所有树累加预测留下的残差/负梯度） |
| **最终预测聚合方式** | 所有树平权：**多数投票**（分类）或**简单算术平均**（回归） | 所有树输出按学习率缩并**加权累加**：`$F_M(\boldsymbol{x}) = \sum_{m=1}^M \eta\,h_m(\boldsymbol{x})$` |
| **偏差—方差优化重心** | 通过多棵低相关高方差强树取平均，核心在于**显著降低方差（Variance）** | 从浅层弱回归树起步逐轮纠偏，核心在于**显著降低偏差（Bias）** |
| **对训练集样本的对待** | 各轮 Bootstrap 抽样对所有样本**一视同仁** | **动态聚焦难样本**：前一轮预测误差/残差越大的样本，在下一轮回归树拟合中占据的目标权重越大 |
| **对异常值（Outlier）敏感度** | **不敏感、抗噪稳健**（有放回采样与平均稀释了孤立噪声） | **较为敏感**（尤其在平方或指数损失下，异常离群点会产生巨大残差迫使后续树反复去迎合噪声，常需换 Huber 损失或限树深） |

---

### 贝叶斯分类器与 EM 隐变量估计

#### 贝叶斯决策、朴素贝叶斯与半朴素贝叶斯

与直接画出分类边界的判别式模型不同，**贝叶斯分类器**从生成式视角出发：对拥有 `$N$` 个候选类别 `$\mathcal{Y} = \{c_1, \dots, c_N\}$` 的样本 `$\boldsymbol{x} = (x_1, \dots, x_d)$`，利用贝叶斯公式计算后验概率

$$
P(c_i \mid \boldsymbol{x}) = \frac{P(\boldsymbol{x} \mid c_i)\,P(c_i)}{P(\boldsymbol{x})}.
$$

在最小错误率准则下，由于分母证据因子 `$P(\boldsymbol{x})$` 对同一测试样本在所有类别下完全相同，只需挑选使分子 `$P(c_i)P(\boldsymbol{x}\mid c_i)$` 最大的类别。真正的难点在于类条件联合概率 `$P(x_1, \dots, x_d \mid c_i)$`：当属性有几十维时，组合状态数爆炸，有限训练集里绝大多数特征组合一次都没出现过，直接数频次全是 `$0$`！

1. **朴素贝叶斯（Naive Bayes）**：引入大胆的**属性条件独立性假设**——给定类别 `$c_i$` 后所有属性相互独立，联合似然立刻拆成单属性条件概率连乘：
   $$
   h_{\text{NB}}(\boldsymbol{x}) = \arg\max_{c_i \in \mathcal{Y}}\ P(c_i)\prod_{j=1}^d P(x_j \mid c_i).
   $$
   - 若第 `$j$` 个属性是**离散类别**，用类内频次比例 `$P(x_j \mid c_i) \approx \frac{\#(x_j, c_i)}{\#(c_i)}$` 估计（实操常加拉普拉斯平滑 `$\frac{\#(x_j, c_i)+1}{\#(c_i)+V_j}$` 防止单个未见属性值打出 `$0$` 把整串乘积清零）；
   - 若第 `$j$` 个属性是**连续数值**，通常假设类内服从一维高斯分布 `$\mathcal{N}(\mu_{c_i, j}, \sigma_{c_i, j}^2)$`，由该类样本算出均值和标准差后直接代入高斯密度公式 `$p(x_j \mid c_i)$` 参与连乘！
2. **半朴素贝叶斯（Semi-Naive Bayes）**：现实属性间往往存在局部强关联（比如“敲声沉闷”与“根蒂蜷缩”）。半朴素贝叶斯适度放宽完全独立假设，最常用的策略是**独依赖估计（One-Dependence Estimator, ODE）**——允许每个属性 `$x_j$` 在类别 `$c_i$` 之外**最多再依赖一个父属性 `$\mathrm{pa}_j$`**，即 `$P(\boldsymbol{x}\mid c_i) = \prod_{j=1}^d P(x_j \mid c_i, \mathrm{pa}_j)$`（其中 `$P(x_j\mid c_i, \mathrm{pa}_j) = \frac{P(x_j, c_i, \mathrm{pa}_j)}{P(c_i, \mathrm{pa}_j)}$`），在表达局部特征耦合与避免高阶组合爆炸之间取得平衡。
3. **逻辑回归 vs 朴素贝叶斯的本质区别**：① **判别式 vs 生成式**——LR 直接对条件后验 `$P(y\mid\boldsymbol{x})$` 建模，NB 先对类先验 `$P(y)$` 与类条件分布 `$P(\boldsymbol{x}\mid y)$`（即联合分布 `$P(\boldsymbol{x}, y)$`）建模再反推后验；② **假设不同**——NB 强依赖**属性条件独立假设**（特征高度共线时会重复计票产生偏差），LR 不要求特征独立但要求**特征与对数几率呈线性关系**；③ **小样本与缺失值表现**——NB 参数估计只需单维统计，极小样本下收敛极快且对缺失属性天然不敏感（直接跳过该维因子即可），大样本相关特征下 LR 的渐近分类误差通常更低。

{% hideToggle 实例手算 · 朴素贝叶斯混合离散计数与连续高斯密度判别西瓜好坏 %}

给定 17 个西瓜训练样本（其中 `好瓜=是` 共 8 个，`好瓜=否` 共 9 个），对测试样本 **测 1** `（色泽=青绿, 根蒂=蜷缩, 敲声=浊响, 纹理=清晰, 脐部=凹陷, 触感=硬滑, 密度=0.697, 含糖率=0.460）` 进行判别：
- **类先验概率**：`$P(\text{好瓜}=\text{是}) = 8/17 \approx 0.471$`，`$P(\text{好瓜}=\text{否}) = 9/17 \approx 0.529$`。
- **6 个离散属性类条件概率**：
  - 好瓜组（分母 8）：`$P_{\text{青绿}\mid\text{是}}=3/8=0.375$`，`$P_{\text{蜷缩}\mid\text{是}}=5/8=0.625$`，`$P_{\text{浊响}\mid\text{是}}=6/8=0.750$`，`$P_{\text{清晰}\mid\text{是}}=7/8=0.875$`，`$P_{\text{凹陷}\mid\text{是}}=6/8=0.750$`，`$P_{\text{硬滑}\mid\text{是}}=6/8=0.750$`；
  - 坏瓜组（分母 9）：`$P_{\text{青绿}\mid\text{否}}=3/9\approx 0.333$`，`$P_{\text{蜷缩}\mid\text{否}}=3/9\approx 0.333$`，`$P_{\text{浊响}\mid\text{否}}=4/9\approx 0.444$`，`$P_{\text{清晰}\mid\text{否}}=2/9\approx 0.222$`，`$P_{\text{凹陷}\mid\text{否}}=2/9\approx 0.222$`，`$P_{\text{硬滑}\mid\text{否}}=6/9\approx 0.667$`。
- **2 个连续属性代入类内高斯密度** `$p(x\mid c) = \frac{1}{\sqrt{2\pi}\sigma_c}\exp\!\left(-\frac{(x-\mu_c)^2}{2\sigma_c^2}\right)$`：
  - 密度 `0.697`：好瓜组 `$(\mu=0.574, \sigma=0.129) \implies p \approx 1.959$`（注意连续密度 `$>1$` 完全正常！）；坏瓜组 `$(\mu=0.496, \sigma=0.195) \implies p \approx 1.203$`；
  - 含糖率 `0.460`：好瓜组 `$(\mu=0.279, \sigma=0.101) \implies p \approx 0.788$`；坏瓜组 `$(\mu=0.154, \sigma=0.108) \implies p \approx 0.066$`。
- **连乘比较后验分子**：
  - 好瓜得分：`$\frac{8}{17} \times 0.375 \times 0.625 \times 0.750 \times 0.875 \times 0.750 \times 0.750 \times 1.959 \times 0.788 \approx \mathbf{0.063}$`；
  - 坏瓜得分：`$\frac{9}{17} \times 0.333 \times 0.333 \times 0.444 \times 0.222 \times 0.222 \times 0.667 \times 1.203 \times 0.066 \approx \mathbf{6.80 \times 10^{-5}}$`。
  由于 `$0.063 \gg 6.80 \times 10^{-5}$`，朴素贝叶斯明确将该测试瓜判为**好瓜**。

{% endhideToggle %}

#### EM 算法（期望最大化）：隐变量模型的下界推导与流程

如果所有相关变量在训练集里都看得见，直接对对数似然求导就能做极大似然估计。可一旦模型含有**未观测到的隐变量 `$\boldsymbol{z}^{(i)}$`**（例如高斯混合模型里不知道每个样本究竟由哪一个高斯分量生成），观测数据的对数边缘似然就变成了**“对数里面套求和”**：

$$
\ell(\boldsymbol{\theta}) = \sum_{i=1}^m \ln P\bigl(\boldsymbol{x}^{(i)}; \boldsymbol{\theta}\bigr) = \sum_{i=1}^m \ln \sum_{\boldsymbol{z}^{(i)}} P\bigl(\boldsymbol{x}^{(i)}, \boldsymbol{z}^{(i)}; \boldsymbol{\theta}\bigr).
$$

对数套求和导致求偏导后各项耦合无法直接解出闭式参数。**EM（Expectation-Maximization）算法**的巧思是：**引入辅助隐变量分布 `$Q_i(\boldsymbol{z}^{(i)})$`（满足 `$\sum_{\boldsymbol{z}^{(i)}} Q_i(\boldsymbol{z}^{(i)}) = 1$`），利用凹函数 `$\ln(\cdot)$` 的 Jensen 不等式构造一个紧贴原目标的平滑下界函数，再交替抬高下界！**

$$
\ell(\boldsymbol{\theta})
= \sum_{i=1}^m \ln \sum_{\boldsymbol{z}^{(i)}} Q_i(\boldsymbol{z}^{(i)})\frac{P\bigl(\boldsymbol{x}^{(i)}, \boldsymbol{z}^{(i)}; \boldsymbol{\theta}\bigr)}{Q_i(\boldsymbol{z}^{(i)})}
\;\ge\;
\sum_{i=1}^m \sum_{\boldsymbol{z}^{(i)}} Q_i(\boldsymbol{z}^{(i)})\ln \frac{P\bigl(\boldsymbol{x}^{(i)}, \boldsymbol{z}^{(i)}; \boldsymbol{\theta}\bigr)}{Q_i(\boldsymbol{z}^{(i)})}.
$$

何时不等号在当前参数点 `$\boldsymbol{\theta}^{(t)}$` 处**取等号**（即让下界曲线 `$r(\boldsymbol{\theta})$` 在 `$\boldsymbol{\theta}^{(t)}$` 处与真实对数似然曲线精确相切）？根据 Jensen 不等式取等条件，对数内的随机变量必须退化为常数 `$\frac{P(\boldsymbol{x}^{(i)}, \boldsymbol{z}^{(i)}; \boldsymbol{\theta}^{(t)})}{Q_i(\boldsymbol{z}^{(i)})} = c$`，两边对 `$\boldsymbol{z}^{(i)}$` 求和归一化立得 **`$Q_i(\boldsymbol{z}^{(i)}) = P\bigl(\boldsymbol{z}^{(i)} \mid \boldsymbol{x}^{(i)}; \boldsymbol{\theta}^{(t)}\bigr)$`**！固定 `$Q_i$` 后去掉与 `$\boldsymbol{\theta}$` 无关的分母常数项，即得到 **EM 算法标准迭代流程**：

1. **初始化**：选定模型参数初值 `$\boldsymbol{\theta}^{(0)}$`；
2. **E 步（Expectation，求期望）**：在当前参数 `$\boldsymbol{\theta}^{(t)}$` 下计算隐变量的后验责任分布 `$Q_i(\boldsymbol{z}^{(i)}) = P\bigl(\boldsymbol{z}^{(i)} \mid \boldsymbol{x}^{(i)}; \boldsymbol{\theta}^{(t)}\bigr)$`，写出完整数据对数似然关于隐变量后验的条件期望：
   $$
   Q\bigl(\boldsymbol{\theta}, \boldsymbol{\theta}^{(t)}\bigr) = \sum_{i=1}^m \sum_{\boldsymbol{z}^{(i)}} P\bigl(\boldsymbol{z}^{(i)} \mid \boldsymbol{x}^{(i)}; \boldsymbol{\theta}^{(t)}\bigr)\ln P\bigl(\boldsymbol{x}^{(i)}, \boldsymbol{z}^{(i)}; \boldsymbol{\theta}\bigr);
   $$
3. **M 步（Maximization，求极大）**：最大化该下界期望（此时 `$\ln$` 直接作用在联合分布上，通常有简洁闭式解），更新参数 `$\boldsymbol{\theta}^{(t+1)} = \arg\max_{\boldsymbol{\theta}} Q\bigl(\boldsymbol{\theta}, \boldsymbol{\theta}^{(t)}\bigr)$`；
4. **交替收敛**：重复 E 步与 M 步直至参数或对数似然变化小于阈值（每一步都保证真实似然 `$\ell(\boldsymbol{\theta}^{(t+1)}) \ge \ell(\boldsymbol{\theta}^{(t)})$` 单调不减，收敛至局部最优或驻点）。后文生成模型章节中变分自编码器（VAE）的证据下界（ELBO），正是这一推导在连续潜变量深度网络上的直接延续。

---

### 无监督聚类与经典分类器选型总览

#### 聚类与分类、降维的异同及评价标准

当数据完全没有标签时，**聚类（Clustering）**按照样本间的相似度将数据集分割为若干个**簇（Cluster）**，追求“同簇内尽可能相似、不同簇间差异尽可能大”：

- **聚类 vs 分类**：分类是**有监督学习**，事先知道有哪些明确类别并从标注集学习边界；聚类是**无监督学习**，事先不知道组名，仅凭相似度规则发现内在群组（也可先对无标签用户聚类定出“用户群画像”，再以此为伪类别训练下游分类器）。
- **聚类 vs 降维**：两者都能对数据做约简并充当分类任务的预处理步骤，但**作用轴完全不同**——**聚类归并的是样本点（数据矩阵的行）**，**降维压缩的是特征属性（数据矩阵的列）**。
- **衡量聚类算法优劣的三大维度**：① **处理能力**（大规模数据集的可伸缩性与复杂度、抗异常噪声干扰能力、能否发现**非球形的任意嵌套/凹形簇**——例如基于密度的 `DBSCAN`、基于小波变换的 `WaveCluster`、代表点层次聚类 `CURE` 等能识别任意形状簇并抗噪，而 `K-Means` / `BIRCH` / `CLARANS` 偏向凸球形簇）；② **预设先验门槛**（是否必须预先指定簇个数 `$k$` 或密度半径参数）；③ **输入属性与稳定性**（结果是否受样本输入先后顺序影响、对高维稀疏或混合属性类型的适应力）。

#### 四种经典聚类算法原理与对比

围绕划分、层次、神经网络拓扑与模糊集合四条技术路线，最常对比的四种经典聚类算法如下：

| 聚类方法 | 核心目标函数 / 机制 | 标准迭代步骤 | 特性与 Iris 基准经验表现 |
| --- | --- | --- | --- |
| **K-Means（划分法）** | 最小化簇内平方误差和 `$E = \sum_{i=1}^k \sum_{\boldsymbol{p}\in C_i}\lVert \boldsymbol{p} - \boldsymbol{m}_i \rVert_2^2$` | ① 随机选 `$k$` 个初始簇中心；② 每个点硬分配给欧氏距离最近的中心；③ 重算各簇均值更新中心；④ 重复②③至中心不再变化 | **速度极快** `$O(nkt)$`、适合大规模球形簇；需预设 `$k$`，对初始中心与异常点敏感（在 150 样本 Iris 上运行极快、准确率约 `89%`） |
| **凝聚层次聚类（层次法）** | 自底向上（或自顶向下分裂）按簇间距离（如最小/平均距离）构建层次树状图 | ① 每个样本各自成一原子簇，算两两距离；② 合并距离最近的两个簇；③ 重算新簇与其余各簇距离；④ 重复至合并为指定簇数或单簇 | 无需预先锁死单层 `$k$`、层次可解释；但合并不可撤销、对桥接噪声敏感（单连接最小距离在 Iris 上易被边界点连片误合并，准确率约 `66%`） |
| **SOM 自组织映射（Kohonen 网络）** | 高维输入层连接二维网格输出层，竞争学习保持**输入拓扑邻域结构** | ① 随机初始化输出网格节点权重；② 抽输入归一化后找距离最小的**获胜神经元**；③ 更新获胜单元及其二维邻域权重向输入靠拢；④ 逐步收缩邻域半径与学习率直至收敛 | 兼具**无监督聚类与二维拓扑保序可视化**能力；但网络迭代训练耗时明显高于几何划分法（Iris 上约 `86%`） |
| **FCM 模糊 C 均值（模糊聚类）** | 引入模糊隶属度 `$u_{ij}\in[0,1]$`（`$\sum_{i=1}^c u_{ij}=1$`），最小化 `$J_m = \sum_{j=1}^n\sum_{i=1}^c u_{ij}^m \lVert\boldsymbol{x}_j-\boldsymbol{v}_i\rVert_2^2$`（`$m>1$`） | ① 数据标准化并初始化隶属度矩阵 `$\boldsymbol{U}$`；② 按隶属度加权更新簇中心 `$\boldsymbol{V}$`；③ 按到各中心距离反比更新每个点对各簇的隶属度；④ 收敛后取最大隶属度定类 | 克服“非此即彼”的硬边界武断性，**对簇间过渡交叠样本刻画更细腻**（Iris 三类花瓣存在交叠区，FCM 准确率可达约 `92%`） |

#### 七大常用分类算法优缺点与工程选型总表

本章收尾处，将前文所有主流分类器放在同一坐标系下横向对比，作为实际工程任务挑选基线模型（Baseline）的速查指南：

| 分类算法 | 核心优势 | 主要短板与注意事项 | 优先适用场景 |
| --- | --- | --- | --- |
| **朴素贝叶斯** | 需估计参数极少、训练推理飞快；对缺失值不敏感；小样本下表现稳健 | 强依赖**属性条件独立假设**（特征强相关或组合决定类别时效果差，如“单看喜欢番茄、喜欢鸡蛋不等于喜欢番茄炒蛋”） | 文本/垃圾邮件快速分类、极小样本或高缺失率基线 |
| **逻辑回归（LR）** | 计算极快、支持在线增量更新；直接给出校准概率便于动态调阈值；特征权重直观易解释 | 决策面线性，拟合复杂非线性需大量特征工程与归一化 | 海量稀疏数据（广告 CTR、风控评分卡）首选强基线 |
| **决策树** | 白盒规则无需领域参数假设；兼容数值与类别特征；预测只需树深次判断 | 极易过拟合、对样本微扰不稳定；信息增益偏向多取值特征；难表达斜向线性组合关系 | 需要强业务规则解释性的表格建模、作为集成基学习器 |
| **支持向量机（SVM）** | 小样本高维泛化强；核技巧优雅处理非线性；凸规划全局最优且仅依赖支持向量 | 大样本 `$O(m^2\sim m^3)$` 核矩阵内存与耗时过重；对缺失值与核超参敏感；原生二分类 | 小中规模高维特征分类（基因表达、中小文本集、精密工业判别） |
| **K 近邻（KNN）** | 零模型假设、原理极简；天然支持多分类与非线性边界 | **懒惰学习**：推理需算全量样本距离，内存与计算开销大；对维数灾难与样本不平衡极敏感；无解释性 | 低维特征空间、类别均衡的快速原型检索与局部判别 |
| **AdaBoost / GBDT** | 表格数据精度极高；灵活组合弱学习器，无需繁琐特征缩放与筛选 | 串行训练；对**极端异常噪声样本（Outliers）非常敏感** | 结构化表格竞赛与工业预测（销量、信贷违约、排序）主力模型 |
| **人工神经网络** | 非线性表达能力极强、大规模并行分布式表示学习、端到端免手工特征 | 参数与拓扑超参繁多、训练耗时长、需要充足数据量，内部决策呈“黑盒”难解释 | 图像、语音、自然语言及大规模多模态复杂模式学习 |

**本章综合练习**　在一个 `4` 分类图像特征数据集（原始特征维数 `d = 128`）上：① 若分别使用 PCA 和 LDA 进行降维，各自最多能保留多少个有效维度？② 若其中两类样本的均值完全重合（都在原点），但一类集中在半径 `1` 的内圈、另一类分布在半径 `5` 的外环，线性 LDA 和带高斯 RBF 核的 SVM 分别能把它们分开吗？

{% hideToggle 查看答案 · 降维上限与同心圆判别 %}

1. **降维维数上限**：无监督 **PCA** 不受类别数限制，最多可保留全部 `$128$` 维（只要样本数充足使协方差满秩）；有监督 **LDA** 受类间散度矩阵秩 `$\operatorname{rank}(\boldsymbol{S}_b) \le k - 1$` 限制，`4` 个类别**最多只能降到 `$4 - 1 = 3$` 维**！
2. **同心圆分布表现**：**线性 LDA 会完全失效**，因为两类均值重合导致 `$\boldsymbol{\mu}_0 - \boldsymbol{\mu}_1 = \boldsymbol{0} \implies \boldsymbol{S}_b = \boldsymbol{0}$`（LDA 只能捕捉均值差异，抓不住纯方差/半径差异）；而**带高斯 RBF 核的 SVM（或先做 KPCA）可以轻松分开**，因为径向基核 `$\exp(-\lVert\boldsymbol{x}-\boldsymbol{z}\rVert_2^2 / 2\sigma^2)$` 直接度量径向距离，在隐式高维空间中把内外圆环映射到了线性可分的不同高度上。

{% endhideToggle %}

---

<a class="dl-anchor" id="dl06"></a>

## 多层网络与非线性表达

### 异或问题与线性层的合成局限

先把图片搁在一边。想象有两个开关，只开其中一个时灯亮，两个都开或都关时灯灭。这就是异或 XOR。

| x | y | 灯 | x − y | y − x |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |
| 1 | 0 | 1 | 1 | −1 |
| 0 | 1 | 1 | −1 | 1 |
| 1 | 1 | 0 | 0 | 0 |

把四行画在正方形的四个角，亮灯的两个角恰好在对角线上。没有一条直线能把它们同时隔到一侧。那就连用两次矩阵乘法试试。

$$
(XW_1+b_1)W_2+b_2=X(W_1W_2)+(b_1W_2+b_2).
$$

括号里的两项可以提前算好。两层合起来还是一次仿射变换，分类边界仍然是直线。缺少的那一步是非线性。

把负数变成 0，正数原样保留，这就是 ReLU。对表格最后两列各做一次 ReLU 再求和，恰好得到 0、1、1、0。两个隐藏单元各负责一个方向，输出层只需要把结果相加。

<div class="dl-lab" id="lab-xor" data-title="异或与非线性分类边界"><iframe title="异或与非线性分类边界" loading="lazy" src="lab.html?demo=xor" height="420"></iframe></div>

把隐藏单元从 1 调成 2，看右下角和左上角是否都被覆盖。然后关闭 ReLU，两项变成互为相反数，和恒为零。这里的权重是手工挑选的，实验只说明这种结构**能表达**正确答案。下一步才是让程序自己找到参数。

### 从手工规则换到随机权重

用四个隐藏单元留出一点余量。激活函数换成平滑的 tanh，方便下一章手算导数。输出只有一个分数 z，经 Sigmoid 变成亮灯的概率。下面的所有矩阵都以样本为行。

```python
X = np.array([[0., 0.], [1., 0.], [0., 1.], [1., 1.]])
Y = np.array([[0.], [1.], [1.], [0.]])
rng = np.random.default_rng(42)
params = [rng.normal(size=(2, 4)), np.zeros(4),
          rng.normal(size=(4, 1)), np.zeros(1)]

def forward():
    W1, b1, W2, b2 = params
    h = np.tanh(X @ W1 + b1)
    z = h @ W2 + b2
    p = 1 / (1 + np.exp(-z))
    loss = np.mean(np.logaddexp(0, z) - Y * z)
    return h, z, p, loss

print(forward()[2].round(3))
```

这里用 `log(1 + exp(z)) − yz` 计算二元交叉熵。把 Sigmoid 的 p 代进去就能得到它。NumPy 的 `logaddexp` 避免直接算很大的指数。保留 h 和 p，是因为反传马上要用到它们。

{% hideToggle 本章自测 · 给线性网络加十个带偏置的线性层会怎样 %}

**给线性网络加十个带偏置的线性层会怎样？**

若中间没有非线性，仍能合成一次仿射变换。

**隐藏单元越多，训练就一定成功吗？**

表达能力和优化是两个问题。参数起点、数据和更新步长都影响能否找到合适的解。

{% endhideToggle %}

<a class="dl-anchor" id="dl07"></a>

## 计算图与反向传播

### 先沿一条路径倒着走

把网络缩成一个神经元。输入 2，权重 w = 0.5，目标为 1。为了能看清每个乘数，这一小节暂时用平方损失。

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/chain.svg" alt="前向计算得到损失，反向计算沿原路径乘上局部导数"></div>

前向走三步。`z = 2w = 1`，`a = tanh(z) ≈ 0.7616`，损失 `$L = (a - 1)^2 / 2 \approx 0.0284$`。现在问，如果给 w 加一点点，损失会朝哪边动？

$$
\frac{\partial L}{\partial w}
=\underbrace{(a-1)}_{\partial L/\partial a}
\underbrace{(1-a^2)}_{\partial a/\partial z}
\underbrace{2}_{\partial z/\partial w}
\approx -0.20025.
$$

这个负号告诉我们，稍微增大 w 可以减小损失。链式法则把一个难回答的问题拆成三个局部问题。若一个节点的结果被两条支路使用，反传回来的贡献要相加。

<div class="dl-lab" id="lab-backward" data-title="计算图逐节点反向传播"><iframe title="计算图逐节点反向传播" loading="lazy" src="lab.html?demo=backward" height="420"></iframe></div>

把进度停在第二步，先算出还差哪个因子，再拉到最后。接着把 w 调到 −1，观察输出离目标更远时，梯度是否也一定更大。tanh 进入饱和区后，局部导数会压低上游信号。

### 回到四个开关样本

重新用二元交叉熵。对一个样本，损失对 p 的导数是 `$-y/p + (1-y)/(1-p)$`，再乘 Sigmoid 的导数 `$p(1-p)$`，得到 **`p − y`**。对整批损失取平均，还要除以样本数 B。

设输出分数的梯度为 D。一个输出权重会被所有样本使用，每个样本贡献「隐藏激活 × 对应的误差信号」。把这些乘积相加就是矩阵乘法。

$$
D=(P-Y)/B,\quad \nabla_{W_2}L=H^\top D,\quad
D_1=(DW_2^\top)\odot(1-H^2).
$$

最后一项的平方与乘法都是逐元素操作。H 的形状为 4 × 4，D 为 4 × 1，所以第二层权重的梯度是 4 × 1，与权重本身完全相同。

```python
def gradients():
    h, z, p, loss = forward()
    dz = (p - Y) / len(X)
    dh = (dz @ params[2].T) * (1 - h**2)
    return [X.T @ dh, dh.sum(axis=0), h.T @ dz, dz.sum(axis=0)]

# 在当前参数两边各走一小步，用割线斜率检查一个偏导
initial = [v.copy() for v in params]
initial_grads = gradients()
eps = 1e-5
def shifted(delta):
    params[0][0, 0] = initial[0][0, 0] + delta
    return forward()[-1]

numeric = (shifted(eps) - shifted(-eps)) / (2 * eps)
shifted(0)
print(numeric, initial_grads[0][0, 0])
assert np.isclose(numeric, initial_grads[0][0, 0], atol=1e-7)

for step in range(2000):
    for value, grad in zip(params, gradients()):
        value -= 0.3 * grad

pred = forward()[2]
print(pred.ravel().round(3))
assert np.array_equal(pred > 0.5, Y)
```

运行后四个概率约为 0.001、0.996、0.994、0.006，与异或表逐行对应。抽查的偏导约为 0.00004357，两种算法相差约 `$5.5 \times 10^{-12}$`。

有限差分要为每个待检查的参数多做两次前向计算，适合抽查。反向传播共享中间结果，一次反传就能拿到全部参数的梯度。真正改变参数的是最后的减法。分清这两件事，后文 PyTorch 中的 `backward` 和 `step` 就很好理解了。

{% hideToggle 本章自测 · 偏置梯度为什么沿样本轴求和 %}

**偏置梯度为什么沿样本轴求和？**

同一个偏置被每个样本使用，广播的反向操作会把各行贡献加回来。批均值的除法已含在 dz 中。

**为什么先算完全部梯度再更新？**

一轮梯度应对应同一个参数点。若先改输出权重，再拿新权重算隐藏层梯度，前后就不一致了。

{% endhideToggle %}

<a class="dl-anchor" id="dl08"></a>

## 深层网络的激活、初始化与正则化

### 梯度也会在路上损耗

想象连续十道门，每道门只放行四分之一。穿过最后一道门，原信号只剩约百万分之一。Sigmoid 的导数最大就是 0.25。真实网络中还会乘权重矩阵，多条路径也会合并，因此这个比喻只隔离了激活函数的影响。

<div class="dl-lab" id="lab-activation" data-title="激活函数曲线与连乘梯度"><iframe title="激活函数曲线与连乘梯度" loading="lazy" src="lab.html?demo=activation" height="420"></iframe></div>

把输入调为 0，深度设为 10，比较 Sigmoid 和 tanh。再移到负半轴试 ReLU。某次输入的梯度为零很常见；若一个单元对几乎所有输入都长期输出零，才需要检查它是否失去了更新机会。

| 观察 | 先检查什么 | 可以做的对照 |
| --- | --- | --- |
| 越靠近输入，梯度越小 | 各层激活是否集中在饱和区 | 调整初始化或激活函数 |
| 梯度范数突然飙升 | 学习率、异常样本和输入尺度 | 减小步长，记录裁剪前后的范数 |
| 训练误差很小，验证误差持续增大 | 数据划分、样本量和模型容量 | 加强合适的数据增强，尝试提前停止 |

### 每一层都需要什么样的起点

若一层里的所有神经元以相同权重、相同偏置开始，下游连接也完全对称，训练很难打破这种对称性。随机初始化让单元有机会学不同的特征，随机数的尺度又决定了信号能否传远。

假定输入和权重相互独立、均值为零。n 项独立乘积相加，输出方差约为 n 乘以输入方差与权重方差。于是输入数翻倍时，权重的方差应相应缩小。Xavier 常把方差取作 `2 / (输入数 + 输出数)`，同时照顾两个方向。ReLU 会截去负半轴，在对称分布近似下保留一半二阶矩，常用的 Kaiming 初始化取方差 `2 / 输入数`。

### 归一化是在跟谁比较

对一组数先减均值，再除以标准差，最后允许网络自己学习缩放和平移。不同归一化方法最容易混淆的地方是「这一组」怎样划分。

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/norm-comparison.svg" alt="对照批次、通道与空间三个方向理解不同归一化方法"></div>

卷积中的 BatchNorm 对同一通道汇总批次与空间位置，默认推理时使用运行统计量。LayerNorm 在指定的末尾维度上统计，例如对每个词元的特征向量单独计算。InstanceNorm 通常对单张图的单个通道计算，GroupNorm 则把同一张图的多个通道分为若干组。批次很小时，可尝试不依赖其他样本的统计方法。

### 什么时候该让模型少记一点

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/bias-variance.svg" alt="换不同训练集反复拟合，比较预测的系统偏离和波动"></div>

同一道题，每换一份训练数据就得到很不一样的预测，说明估计的方差大。Dropout 在训练时随机丢弃部分激活，常用实现把保留的激活除以保留概率，推理时直接使用完整网络。数据增强则从输入端入手。轻微平移通常仍是原来的数字，大幅旋转却可能让 6 和 9 互换身份。

{% hideToggle 本章自测 · 梯度裁剪能把消失的梯度放大吗 %}

**梯度裁剪能把消失的梯度放大吗？**

常见范数裁剪只缩小超过上限的梯度，无法补回已经衰减的信号。

**为什么验证时要切换到评估模式？**

让 Dropout 停止随机丢弃，并让默认的 BatchNorm 使用训练期积累的统计量。关闭梯度记录还需要单独处理。

{% endhideToggle %}

---

<a class="dl-anchor" id="dl09"></a>

## 卷积神经网络：局部特征与参数计算

### 一次只看九个像素

把一张 3 平移两个像素，它依然是 3。可展平后，同一段笔画落到了另一组权重上。与其在每个位置都重学一次「这里有一条竖线」，不如把同一个检测器从左到右、从上到下用一遍。

用一个 3 × 3 的窗口，左列乘 −1，中列乘 0，右列乘 1，然后相加。右边比左边亮，结果为正；两边一样亮，结果就为零。这个检测器对特定方向的明暗变化敏感。训练卷积网络时，核里的九个数也可以从数据中学习。

<div class="dl-lab" id="lab-windowLab" data-title="滑动卷积核边缘检测"><iframe title="滑动卷积核边缘检测" loading="lazy" src="lab.html?demo=windowLab" height="420"></iframe></div>

先看输入最左上角。右列有三个 1，左列全是 0，输出就是 3。把窗口移到最右侧，两列同样亮，响应消失。再往下移一行，观察最后一行背景如何改变求和结果。

```python
image = np.array([[0, 0, 1, 1, 1]] * 4 + [[0] * 5])
kernel = np.array([[-1, 0, 1]] * 3)
patches = np.lib.stride_tricks.sliding_window_view(image, (3, 3))
print((patches * kernel).sum(axis=(-2, -1)))
# [[3 3 0]
#  [3 3 0]
#  [2 2 0]]
```

这里没有翻转卷积核，严格地说是互相关，深度学习里的常规卷积层沿用这种计算。滑窗限制了每次能看到的区域，权重共享让同一检测器能在不同位置复用。最大池化则在小区域里保留最强响应，不需要学习这九个数。下采样省计算，也会丢掉位置细节。

### 输出尺寸与参数量计算

输入边长 I，两边各补 P 个像素，核边长 K，步长 S，空洞率为 1。窗口左上角最远可以走到 `I + 2P − K`，从零开始，每次走 S 格。因此只要核放得下，就有

$$
O=\left\lfloor\frac{I+2P-K}{S}\right\rfloor+1.
$$

输入 28，核 3，填充 1，步长 1，输出仍为 28。步长改为 2，输出就是 14。若有 3 个输入通道、16 个输出通道，每个输出通道都要看全部 3 个输入通道，因此普通卷积有 `3 × 3 × 3 × 16 = 432` 个权重。若启用偏置，再加 16 个。把图像放大一倍，权重数量不变，计算位置却更多了。

<div class="dl-lab" id="lab-conv" data-title="卷积尺寸、通道与权重计算器"><iframe title="卷积尺寸、通道与权重计算器" loading="lazy" src="lab.html?demo=conv" height="420"></iframe></div>

### 两个小卷积核一定比大核更省吗

先固定所有层步长和空洞率为 1，比较大卷积核与连续堆叠小卷积核的区别。第一层看 3 × 3，第二层再看相邻的 3 × 3 个结果，合起来覆盖原图 5 × 5 的区域。这就是理论感受野。覆盖范围相同，并不意味着函数相同，尤其是中间还可以放非线性激活。

在计算器中把 K 设为 5，输入、输出通道都设为 64。先不计偏置，比较两层间传递的通道数 M。

| 结构 | 计算 | 权重数 |
| --- | --- | ---: |
| 一个 5 × 5 | 25 × 64 × 64 | 102400 |
| 两个 3 × 3，M = 64 | 9 × 64 × 64 × 2 | 73728 |
| 两个 3 × 3，M = 128 | 9 × 64 × 128 × 2 | 147456 |

第一次少了 28%，第二次反而多了 44%。一般情况下，输入输出通道同为 C 时，比较的是 `18CM` 和 `$25C^2$`。**把中间层加宽到超过 25C/18，省下的权重就被抵消了。**

还可以把空间处理和通道混合拆开。深度可分离卷积先对每个输入通道各做一次空间卷积，再用 1 × 1 混合通道。每个输入通道只用一个空间核时，权重数为 `$K^2 \times \text{输入通道数} + \text{输入通道数} \times \text{输出通道数}$`。参数减少多少、设备实际快多少，需要分别测量。

{% hideToggle 本章自测 · 1×1 卷积只看一个位置有什么用 %}

**1 × 1 卷积只看一个位置，有什么用？**

它能在同一位置混合不同通道，也能改变通道数。

**步长为 2 时还能直接把两个 3 × 3 当作一个 5 × 5 吗？**

要看步长放在哪里。若第一层步长为 2，下一层相邻点在原图间隔 2，感受野边长变成 `3 + 2 × 2 = 7`。

{% endhideToggle %}

<a class="dl-anchor" id="dl10"></a>

## 经典卷积网络演进与残差连接

读网络结构图时，先沿着一张图片追踪高度、宽度和通道数，再看作者把计算花在哪里。

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/cnn-evolution.svg" alt="从局部特征、加深网络到并行多尺度分支"></div>

| 网络 | 设计选择 | 读图时值得追问 |
| --- | --- | --- |
| LeNet-5 | 卷积与下采样交替 | 局部笔画怎样汇合成数字？ |
| AlexNet | 更大规模训练、ReLU 和 Dropout | 哪些改变影响优化，哪些影响泛化？ |
| VGG | 连续使用小卷积核 | 每次减半空间尺寸时，通道数怎样改变？ |
| GoogLeNet | 多尺度分支并行，利用 1 × 1 降维 | 大核之前缩减通道能省多少权重？ |
| ResNet | 保留输入，再叠加学到的修正 | 新增层能否容易地保留已有表示？ |

假设某层已经提取了合适的笔画特征。再加两层时，希望它们至少能保留原结果。残差块把目标写成 `y = x + F(x)`。如果暂时不需要修正，令 F 接近零就能保留输入。反传时，恒等支路还会提供一个直接的梯度项，虽然这并不保证所有梯度都稳定。

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/residual.svg" alt="同尺寸张量相加保持通道数，沿通道拼接则增加通道数"></div>

例如两个 `[B, 32, 14, 14]` 分支，沿通道拼接得到 64 个通道，相加仍有 32 个。若主分支已变成 `[B, 64, 7, 7]`，可用步长 2 的 1 × 1 卷积把捷径分支投影到同样形状。

{% hideToggle 延伸阅读 · ZFNet 和 Network in Network %}

ZFNet 利用特征可视化检查哪些图案会激活网络，帮助审视早期层的核与步长。Network in Network 用逐位置的多层变换增强局部表达，并用全局平均池化把每张特征图汇总为一个数。两者分别提示我们检查中间表示和分类头的设计。

{% endhideToggle %}

{% hideToggle 本章自测 · 两条分支的空间尺寸不同能直接沿通道拼接吗 %}

**两条分支的空间尺寸不同，能直接沿通道拼接吗？**

不能。除拼接轴外，其他维度必须一致。

**残差块为什么要保留捷径？**

让输入可以绕过残差分支直接传递，残差分支只需学习必要的改动。

{% endhideToggle %}

<a class="dl-anchor" id="dl11"></a>

## 循环神经网络与门控记忆

把「我爱读书」改成「书爱读我」，词元相同，顺序改变了含义。要在读到「读」后预测下一个字，可以维护一个随时间更新的状态。每次读入一个新向量，就把它与上一步的状态混合。

$$
h_t=\tanh(x_tW_x+h_{t-1}W_h+b).
$$

沿用行向量约定。这里手工给每个字分配两个数，只为看清计算，实际模型通常会学习这些向量。

```python
tokens = np.array([[1., 0.], [0., 1.], [1., 1.], [2., 0.]])
state = np.zeros(2)
Wh = np.array([[0.5, 0.1], [0., 0.5]])
for token in tokens:
    state = np.tanh(token + state @ Wh)  # 输入矩阵为单位阵，偏置为零
    print(state.round(3))
```

把前两个字调换再看第三步。即使第三个输入没变，旧状态也会带来差异。标准单向 RNN 在每一步复用同一套权重，把整个计算按时间摊开，就得到一张很深的计算图。沿图向前面的时间步反传叫 BPTT。共享权重的梯度来自所有使用它的时间步。

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/rnn-lstm-gru.svg" alt="时间展开、LSTM 的记忆更新与 GRU 的门控"></div>

前文的梯度连乘问题在时间轴上又出现了。LSTM 给信息增加一条可调的加法路径。记忆更新可写成

$$
c_t=f_t\odot c_{t-1}+i_t\odot\tilde c_t.
$$

遗忘门 f 控制旧记忆保留多少，输入门 i 控制写入多少候选值，输出门决定暴露多少记忆。如果只看旧记忆直通路径，连续 100 步都保留 0.99，最后还能保留约 0.366；每步保留 0.5 则几乎归零。GRU 用更新门和重置门控制状态，不再单独维护一条细胞状态。

{% hideToggle 本章自测 · 句子长度翻倍标准 RNN 的参数量会翻倍吗 %}

**句子长度翻倍，标准 RNN 的参数量会翻倍吗？**

不会，时间步共享参数。但计算步骤和完整反传所需的中间状态会增加。

**LSTM 能保证记住任意久以前的信息吗？**

不能。门值取决于输入和学习结果，遗忘门仍可能持续衰减历史信息。

{% endhideToggle %}

<a class="dl-anchor" id="dl12"></a>

## 注意力机制与 Transformer

读长句时，遇到一个「它」，我们常会回头找指代对象。注意力允许当前位置直接从多个位置取信息。把它拆成三个问题：当前要找什么（Query），每个位置用什么特征参与匹配（Key），选中后取回什么内容（Value）。

### 用四个向量算一行注意力

沿用「我、爱、读、书」的四个向量。为了方便复算，暂时让 Q、K、V 都等于输入。第二个字「爱」的向量是 `[0, 1]`，与四行的点积依次为 `[0, 1, 1, 0]`。除以键维度的平方根，再做 Softmax，就得到四个非负且总和为 1 的权重。

$$
A=\operatorname{softmax}\left(\frac{QK^\top}{\sqrt{d_k}}+M\right),\qquad H=AV.
$$

当各维度近似独立、方差为 1 时，点积方差会随维度增长。除以平方根可以控制分数尺度。M 是遮罩，允许访问的位置加 0，禁止的位置加负无穷。

```python
logits = tokens @ tokens.T / np.sqrt(tokens.shape[1])
future = np.triu(np.ones_like(logits, dtype=bool), k=1)
A = softmax(np.where(future, -np.inf, logits))
print(A[1].round(3))              # [0.33 0.67 0.   0.  ]
print((A @ tokens)[1].round(3))   # [0.33 0.67]
```

<div class="dl-lab" id="lab-attention" data-title="注意力查询、遮罩与权重分配"><iframe title="注意力查询、遮罩与权重分配" loading="lazy" src="lab.html?demo=attention" height="420"></iframe></div>

保留位置 2，打开因果遮罩。此时「读」和「书」都还没出现，不能参与预测。再切换到位置 4，开关遮罩结果相同，因为已经没有未来位置。这里用的是演示向量，不能把权重当作真实的语义解释。

### 从一行权重到 Transformer

真实网络用不同的可学习矩阵把输入投影成 Q、K、V。多个头并行做这件事，再把输出拼接并投影回模型维度。位置编码或位置相关的变换补充顺序信息。注意力负责跨位置交换信息，前馈网络负责在每个位置处理特征，两者周围配上残差连接与归一化。

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/transformer.svg" alt="一个先归一化的 Transformer 块，两次残差相加"></div>

相比必须依次更新状态的 RNN，训练时可以并行计算很多位置。不过，显式存储一张长度为 T 的完整注意力矩阵需要 `$T^2$` 个元素。长度翻倍，矩阵元素变成四倍。自回归生成时，下一个词仍依赖刚生成的词。

{% hideToggle 本章自测 · 先做 Softmax 再把未来权重设为零可以吗 %}

**先做 Softmax 再把未来权重设为零可以吗？**

直接清零通常使权重和小于 1。要重新归一化，或直接在 Softmax 之前遮罩。

**多头注意力里的各个头一定有固定语法分工吗？**

没有这种保证。各头学习不同投影，是否出现某种分工需要另行分析。

{% endhideToggle %}

---

<a class="dl-anchor" id="dl13"></a>

## 生成模型：从识别到创造

分类器回答「这张图是 3 吗」。现在我们希望它画出一张训练集中没出现过、又像人写的 3。要指定生成 3，还需要给生成过程提供类别条件，或者只用该类样本训练。

### 编码一张图与凭空采样一张图

自编码器把图片压缩成向量，再还原图片。如果只优化重建误差，编码器可以在空间里留下许多空洞。随手取一个向量送给解码器，可能只得到一团灰。

变分自编码器（VAE）让编码器输出分布参数，例如均值 `$\mu$` 和标准差 `$\sigma$`。训练时取标准正态噪声 `$\epsilon$`，用 `$\mu + \sigma \odot \epsilon$` 得到潜变量。这样既能采样，也能把梯度传回分布参数。除了重建项，还用 KL 散度约束编码分布与先验的差距。生成时可以从先验取样，再解码。

### GAN 的对抗训练与模式崩溃

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/gan-architecture.svg" alt="真实图像与生成图像进入同一个判别器"></div>

生成器 G 把噪声变成图片，判别器 D 尝试区分真实样本和生成样本。更新 D 时把生成图片当作固定输入，更新 G 时需要让梯度穿过 D 回到 G。冻结 D 的参数不等于切断整段计算图。

如果生成器只会画一种漂亮的 3，单看一张图没问题，铺开一百张才发现它一直在重复。这叫模式崩溃。比较模型时既要看样本质量也要看多样性。FID 用特征分布的均值和协方差进行比较，依赖特征提取器、样本量和预处理，尤其要检查所用特征对手写数字是否有意义。

### 扩散模型怎样从噪声开始

给干净图逐步加入噪声。用一个累计信号保留系数，就能直接抽取某一时刻的带噪图，无须真的从第一步开始加。

$$
x_t=\sqrt{\bar\alpha_t}\,x_0+\sqrt{1-\bar\alpha_t}\,\epsilon.
$$

```python
clean = image.astype(float) * 2 - 1
noise = np.random.default_rng(3).standard_normal(clean.shape)
for keep in (0.99, 0.5, 0.01):
    noisy = np.sqrt(keep)*clean + np.sqrt(1-keep)*noise
    print(keep, noisy[0].round(2))
```

这里固定同一份噪声，便于比较三个强度，并没有模拟一条连续的随机轨迹。常见的训练任务是把带噪图和时间步交给网络，让它预测加入的噪声。生成时从随机噪声出发，调用训练好的网络和采样规则逐步更新。上面的几行只能把图片弄花，无法独自画出数字。

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/generate.svg" alt="自编码、对抗训练和扩散采样的三种路径"></div>

{% hideToggle 本章自测 · 自编码器重建得好随机采样就一定好吗 %}

**自编码器重建得好，随机采样就一定好吗？**

不一定。重建只检验编码器实际到达的区域，随机向量可能落在其他位置。

**为什么只看一张 GAN 样本容易误判？**

单张图看不到覆盖范围。应固定评估流程，比较一批不同噪声对应的输出。

{% endhideToggle %}

---

<a class="dl-anchor" id="dl14"></a>

## 用 PyTorch 完成一次端到端训练

### 先让两套实现对答案

直接用[计算图与反向传播](#dl07)保存的初始参数。这里刻意用双精度，把框架实现和手算之间的浮点误差压小。比较的是同一个点上的全部四组梯度。

```python
import torch
from torch import nn
from torch.utils.data import DataLoader, random_split, Subset
from torchvision import datasets, transforms

torch.manual_seed(7)
torch.set_num_threads(2)
a, b, c, d = [torch.tensor(t, requires_grad=True) for t in initial]
out = torch.tanh(torch.tensor(X) @ a + b) @ c + d
loss = nn.functional.binary_cross_entropy_with_logits(out, torch.tensor(Y))
loss.backward()
for v, g in zip((a, b, c, d), initial_grads):
    np.testing.assert_allclose(v.grad.numpy(), g, atol=1e-10)
print("四组梯度一致")
```

这里没有手写导数。PyTorch 在前向计算时记录运算关系，`backward` 沿这些关系计算梯度，并累加到叶子张量的 `grad` 上。它还没有替你更新权重。

### 准备一场公平的小实验

第一轮用 6000 张图训练、1000 张图验证，方便在 CPU 上试跑。没有用到的训练数据留给后面的迁移实验。官方测试集先放到一边。`ToTensor` 会把灰度图片转换成 `[1, 28, 28]` 的浮点张量，像素从 0 到 1。

```python
to_tensor = transforms.ToTensor()
pool = datasets.MNIST("data", train=True, download=True, transform=to_tensor)
test_set = datasets.MNIST("data", train=False, download=True, transform=to_tensor)
small, valid, reserve = random_split(
    pool, [6000, 1000, 53000], generator=torch.Generator().manual_seed(7))
train_dl = DataLoader(small, batch_size=64, shuffle=True)
valid_dl = DataLoader(valid, batch_size=256)
test_dl = DataLoader(test_set, batch_size=256)
```

### 把纸上的尺寸对上程序

两次卷积都取 3 × 3，填充 1，步长 1。池化把边长从 28 缩到 14，再缩到 7。最后得到 32 张 7 × 7 的特征图，展平就是 1568 个数。分类头把它们映射成十个原始分数。

```python
def build():
    return nn.Sequential(
        nn.Conv2d(1, 16, 3, padding=1), nn.ReLU(), nn.MaxPool2d(2),
        nn.Conv2d(16, 32, 3, padding=1), nn.ReLU(), nn.MaxPool2d(2),
        nn.Flatten(), nn.Linear(32 * 7 * 7, 10))

model = build()
print(sum(p.numel() for p in model.parameters()))  # 20490
criterion = nn.CrossEntropyLoss()

def train_epoch(net, batches, opt):
    net.train()
    total = 0.
    for xb, yb in batches:
        opt.zero_grad(set_to_none=True)
        value = criterion(net(xb), yb)
        value.backward()
        opt.step()
        total += value.item() * len(yb)
    return total / len(batches.dataset)

@torch.no_grad()
def evaluate(net, batches):
    net.eval()
    correct, total = 0, 0.
    for xb, yb in batches:
        z = net(xb)
        correct += (z.argmax(1) == yb).sum().item()
        total += criterion(z, yb).item() * len(yb)
    n = len(batches.dataset)
    return total / n, correct / n
```

两层卷积含偏置分别有 160 和 4640 个参数，分类头有 15690 个。这个小网络的大部分参数居然在最后一层。遇到过拟合时，除了减卷积通道，也可以考虑缩小分类头。

`CrossEntropyLoss` 接受原始分数，内部已处理对数 Softmax。标签是类别编号，不能先对预测做 `argmax` 再求损失，否则无法沿着选取类别的过程求导。另一个容易忽略的细节是最后一批可能较小，计算整轮平均损失时要按实际样本数加权。

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/training.svg" alt="训练时更新权重，验证时挑选检查点，最终重载并测试"></div>

### 验证集挑选与错例复盘

```python
optimizer = torch.optim.AdamW(model.parameters(), lr=0.001)
best = float("inf")
for epoch in range(3):
    train_loss = train_epoch(model, train_dl, optimizer)
    val_loss, val_acc = evaluate(model, valid_dl)
    print(epoch + 1, round(train_loss, 4), round(val_loss, 4), round(val_acc, 4))
    if val_loss < best:
        best = val_loss
        torch.save(model.state_dict(), "digit-demo.pt")

saved = build()
saved.load_state_dict(torch.load("digit-demo.pt", map_location="cpu", weights_only=True))
saved.eval()
print("测试损失和准确率", evaluate(saved, test_dl))
sample, label = test_set[0]
with torch.no_grad():
    prob = saved(sample.unsqueeze(0)).softmax(dim=1)[0]
    print("预测、标签、最高概率", prob.argmax().item(), label, prob.max().item())
```

回到[机器学习基本概念](#dl01)开头那张错例图片。在模型固定之后，用下面几行查看这次错分。这里的索引从 0 开始。

```python
digit, target = test_set[6045]
with torch.no_grad():
    probs, ids = saved(digit[None]).softmax(1)[0].topk(3)
print(target, [(i, round(p, 4)) for i, p in zip(ids.tolist(), probs.tolist())])
```

这次得到的前三名是 8（40.47%）、3（39.48%）和 5（15.12%）。前两名的差距只有约 0.99 个百分点。只保留 `argmax` 就看不到这种犹豫了。如果用它辅助录入，可以考虑把分差很小的样本交给人复核。复核阈值应在验证集上结合人力预算确定，不能只凭这个特例设置。

单张图片少了批次轴，所以先用 `unsqueeze` 补回去。模型文件只保存了参数和持久缓冲区，重新加载时仍需要一致的网络结构和输入处理。若想中断后继续训练，还要保存优化器状态、轮数和可能使用的调度器状态。

**一次 CPU 实测**　Python 3.13、PyTorch 2.16.0、torchvision 0.29.2，按文中顺序运行。重载第 3 轮参数后，在 10000 张测试图上答对 9474 张。第一张图预测为 7，与标签一致。不同版本和硬件可能产生差异。

| 轮次 | 训练损失 | 验证损失 | 验证准确率 |
| --- | ---: | ---: | ---: |
| 1 | 1.0121 | 0.3400 | 89.0% |
| 2 | 0.2977 | 0.2266 | 92.9% |
| 3 | 0.2076 | 0.1962 | 94.1% |

第一轮的训练损失比验证损失大很多。训练均值包含模型刚开始乱猜时的批次，验证却是在整轮训练结束后才做的。要公平比较，得固定同一个检查点重新评估两份数据。

{% hideToggle 本章自测 · 忘记清空梯度会怎样 %}

**忘记清空梯度会怎样？**

默认会累加到上一批的梯度。除非有意做梯度累积，否则实际更新就变了。

**为什么保存的是验证损失最低的一轮？**

在事先选好的验证指标上挑检查点，避免用测试集反复做决定。若任务更关心召回率，也应提前定义选择标准。

{% endhideToggle %}

<a class="dl-anchor" id="dl15"></a>

## 迁移学习：标注样本很少时怎么办

假设我们现在只拿到 200 张新图片，目标也变了，改成判断数字的奇偶性。旧任务已经练过找边缘和笔画，这部分能力可能还用得上。先把原来输出十类的分类头拆掉，换成两个输出。

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/finetune-matrix.svg" alt="按目标数据规模和领域相似度选择迁移起点"></div>

下面从未参与上次训练的 `reserve` 中再切一份训练集和验证集。用同一批数据、相同的分类头初值和相同的批次顺序，比较随机初始化、冻结特征和微调整个网络。这里是在同一图像域中换任务，不能据此推断手写数字模型适合识别自然照片。

```python
def parity(start, end):
    return [(x, y % 2) for x, y in Subset(reserve, range(start, end))]

few = parity(0, 200)
check = DataLoader(parity(200, 1200), batch_size=200)
for mode in ("scratch", "frozen", "tune"):
    torch.manual_seed(19)
    net = build()
    if mode != "scratch":
        net.load_state_dict(saved.state_dict())
    if mode == "frozen":
        net.requires_grad_(False)
    net[-1] = nn.Linear(1568, 2)  # 新建的层默认可训练
    batches = DataLoader(few, batch_size=32, shuffle=True,
                         generator=torch.Generator().manual_seed(11))
    opt = torch.optim.AdamW([
        {"params": net[:-1].parameters(), "lr": 1e-4 if mode == "tune" else 1e-3},
        {"params": net[-1].parameters(), "lr": 1e-3}])
    for _ in range(4):
        train_epoch(net, batches, opt)
    print(mode, round(evaluate(net, check)[1], 3))
```

这次运行中，从头训练、冻结特征和微调整网的验证准确率分别为 **80.2%、85.4%、85.3%**。后两者只差 1000 张图中的一张。这个差距不足以断言冻结始终更好。

冻结时只训练新头，微调时旧层也能改变，但步长更小。三个方案的更新策略不同，这是一组可复现的策略比较。想进一步隔离预训练的贡献，可将 `scratch` 和 `tune` 的学习率也设成相同，换几个随机种子重复。

迁移效果变差时，先核对输入通道、尺寸、亮度范围和标准化，再看源任务与目标任务的差异。若输入分布变了，例如白纸黑字代替黑底白字，预处理就可能主导结果。若同一图像的标注规则也变了，只对齐亮度分布还不够。迁移后稳定地差于从头训练，叫作负迁移。

{% hideToggle 本章自测 · 冻结参数就能冻结 BatchNorm 的运行统计量吗 %}

**冻结参数就能冻结 BatchNorm 的运行统计量吗？**

不能。带运行统计的 BatchNorm 在训练模式仍会更新缓冲区。需要时在每次切回训练模式后单独设为评估模式。

**为什么要保留从头训练的基线？**

没有同一划分上的基线，无法判断迁移到底带来了收益还是损害。

{% endhideToggle %}

<a class="dl-anchor" id="dl16"></a>

## 训练诊断与学习率调度

### 先让模型记住一小批数据

遇到训练损失几乎不变，先固定十几张图片，关掉随机增强，用同一批样本反复更新。一个容量足够的网络如果连这批都拟合不了，先检查图片与标签是否对应、输出维度是否正确、梯度是否存在，以及优化器是否真的持有当前模型的参数。尤其是换分类头后，旧优化器并不会自动认识新层。

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/curves.svg" alt="训练与验证损失的三组示意曲线，横轴为轮数"></div>

| 看到的现象 | 下一次只做一个变化 | 看什么结果 |
| --- | --- | --- |
| 两条损失都高且几乎不动 | 尝试拟合固定小批次 | 排查实现或优化问题 |
| 训练持续改善，验证先降后升 | 回到验证最低点 | 检查过拟合，考虑提前停止 |
| 验证突然远好于训练 | 用评估模式重新测一小份训练集 | 排除增强或 Dropout 带来的口径差异 |
| 离线好，换手机照片就错 | 把上线图片经过同一预处理后画出来 | 核对颜色、裁切和输入分布 |

### 优化器与学习率调度器

SGD 按小批量梯度更新。动量把过去的方向也带进来，能减轻某些方向上来回摆动的问题。Adam 还估计梯度平方的移动平均，对不同坐标使用不同尺度。AdamW 把权重衰减从自适应梯度更新中分离出来。换优化器时，不能默认同一个学习率仍然合适。

<div class="dl-lab" id="lab-lr" data-title="学习率预热与退火调度对比"><iframe title="学习率预热与退火调度对比" loading="lazy" src="lab.html?demo=lr" height="420"></iframe></div>

先把进度拖到刚开始的位置，对照预热和直接从峰值启动的差别。再看同一进度下阶梯下降、余弦退火与重启的数值。图上哪条线低，只表示此刻的学习率更小。判断哪条策略更好，需要把它们带回同一数据划分上训练。

```python
trial = build()
opt = torch.optim.AdamW(trial.parameters(), lr=1e-3)
schedule = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=3)
for epoch in range(3):
    lr = opt.param_groups[0]["lr"]
    train_epoch(trial, train_dl, opt)
    print(epoch + 1, lr, evaluate(trial, valid_dl))
    schedule.step()
```

这里每轮结束才调用一次调度器，三轮实际使用的学习率依次约为 `0.001`、`0.00075`、`0.00025`。第三次调用后才到零。若改成每个批次调用，就要把总步数也换成批次数。这个片段展示调用顺序，不能拿它与上一章直接做因果比较，因为初始化和批次顺序可能已经变了。

**留一张实验记录**　固定数据划分、初始权重、样本顺序、批大小和训练预算。先记录固定学习率的验证损失，再只切换调度器。重复几次，记录不同种子下的波动。等到方案选定，再做一次独立测试。自动调参也需要同样的边界，否则试验次数越多，越容易把验证集的偶然性当规律。

{% hideToggle 本章自测 · 批次加倍每轮的更新次数会怎样 %}

**批次加倍，每轮的更新次数会怎样？**

在样本数固定时大致减半，最后一个不完整批次会影响取整。按步调度时要同步检查总步数。

**验证集和测试集能合并吗？**

调参阶段需要独立验证依据。若把最后评估用的数据也用于选择模型，就不能再把它当未见测试集。

{% endhideToggle %}

再回看那张模棱两可的 3。现在你可以先检查它进入网络前的像素与标准化尺度，再检查卷积响应、十个类别分数，以及验证集中相似字迹的错误率。即使模型把 8 排在第一位，你也有办法逐步查清：问题出在输入、训练过程，还是这两种写法本来就处于高不确定区域。

---

<a id="dlref"></a>

## 附录：公式速查与实验导航

### 核心符号与公式速查

| 符号或公式 | 含义与适用范围 |
| --- | --- |
| `$\lVert \boldsymbol{A} \rVert_2 = \sigma_1$`、`$\lVert \boldsymbol{A} \rVert_F = \sqrt{\sum \sigma_k^2}$`、`$\lVert \boldsymbol{A} \rVert_* = \sum \sigma_k$` | 矩阵谱范数（最大奇异值）、Frobenius 范数与核范数（奇异值之和） |
| `B、C、H、W` | 批次、通道、高、宽。代码中的图像按这四个轴排列 |
| `XW + b` | 行向量约定下的仿射层，偏置沿批次广播 |
| `(p − y) / B` | Sigmoid 配二元交叉熵，单输出、等权批均值对分数的梯度 |
| `$K^2 \times \text{输入通道} \times \text{输出通道}$` | 普通方形卷积的权重数，未计偏置，分组数为 1 |
| `TP / (TP + FN)` | 正例中的召回比例，分母为零时需约定处理方式 |
| `Q、K、V` | 查询、键、值。这里 K 表示键矩阵，与卷积核边长无关 |

**交互实验直达**　[矩阵变换与 SVD](#lab-matrix) · [概率分布与损失](#lab-prob) · [梯度下降](#lab-descent) · [ROC 与阈值](#lab-roc) · [PCA 与 LDA 投影](#lab-pca) · [异或边界](#lab-xor) · [计算图反传](#lab-backward) · [激活函数](#lab-activation) · [卷积滑窗](#lab-windowLab) · [卷积参数量](#lab-conv) · [注意力遮罩](#lab-attention) · [学习率调度](#lab-lr)

### 拓展资料与实现依据

- [Deep Residual Learning for Image Recognition](https://arxiv.org/abs/1512.03385) 与 [Attention Is All You Need](https://arxiv.org/abs/1706.03762) 分别介绍残差连接和 Transformer。本文示意图采用先归一化的变体。
- [Auto-Encoding Variational Bayes](https://arxiv.org/abs/1312.6114)、[Generative Adversarial Nets](https://arxiv.org/abs/1406.2661) 与 [Denoising Diffusion Probabilistic Models](https://arxiv.org/abs/2006.11239) 对应三种生成思路。
- [Decoupled Weight Decay Regularization](https://arxiv.org/abs/1711.05101) 解释 AdamW 的权重衰减。[PyTorch 入门教程](https://pytorch.org/tutorials/beginner/basics/intro.html) 和 [torchvision MNIST](https://docs.pytorch.org/vision/stable/generated/torchvision.datasets.MNIST.html) 可供复现时查阅。
