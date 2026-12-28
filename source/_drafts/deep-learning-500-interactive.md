---
title: 深度学习从入门到实战：原理、可视化与代码实现
date: 2026-12-17 16:46:24
tags:
  - 深度学习
  - 机器学习
  - 神经网络
  - PyTorch
  - NumPy
categories: 深度学习
description: 从手写数字识别出发，用 NumPy 实现反向传播、用 PyTorch 训练卷积网络。结合《深度学习500问》和九个交互实验，理解卷积、注意力、生成模型与训练诊断。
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
.dl-graphic img[alt^="MNIST"] { min-width:0; width:100%; max-width:600px; }
.dl-graphic p { font-size:.88em; text-align:center; }
</style>

下面这个数字，你会读成几？它的标签是 3，第 12 章训练的模型却把 8 排在第一位。两个分数只差不到一个百分点。

<!-- more -->

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/digits.svg" alt="MNIST 测试集第 6045 号样本，模型给 8 的概率略高于 3"><p>MNIST 测试集第 6045 号样本，模型给 8 的概率略高于 3</p></div>

如果让你写一个函数判断它是几，你会数封闭的圈吗？只要笔画断开一个像素，这条规则就可能失效。

换个做法。先给程序看一批已经标好答案的图片。每看一批，它都给十个数字打分，再根据打错的程度调整内部的数值。最后，把那张模棱两可的图片交给它，看看它学到了什么。

这篇文章参考《深度学习500问》，把分散的问答串成一次从像素到预测的练习。假设你能读懂 Python 的函数、循环和数组。初读时可以沿着 **01–07 → 12** 跑通第一个模型，之后再看其他架构与训练技巧。小屏幕上可以横向滑动宽图和公式。浏览器里的九个实验可以直接操作，Python 示例需要在本地运行。

| 阅读路线 | 读完可以做什么 |
| --- | --- |
| [01–03 基础](#dl01) | 把图像变成分数，判断模型错在哪里 |
| [04–06 原理](#dl04) | 手写一个会学习的小网络，检查它的梯度 |
| [07–10 架构](#dl07) | 解释卷积怎样找笔画，序列模型怎样利用上下文 |
| [11 生成](#dl11) | 分清重建、对抗训练和逐步去噪 |
| [12–14 实战](#dl12) | 训练、保存、迁移和诊断一个模型 |
| [附录](#dlref) | 回查公式、互动实验和原题出处 |

**运行约定**　准备 Python、NumPy、PyTorch 和 torchvision。下面的代码按出现顺序放进同一个脚本或笔记本运行。第 4、5、12 章共享一组权重；第 12 章首次运行会把 MNIST 下载到当前目录的 data 文件夹，并写入示例模型 digit-demo.pt。用 CPU 即可。

# 基础篇 · 从像素到误差

<a class="dl-anchor" id="dl01"></a>

## 01 模型从样本里学到了什么？

把一张灰度图放大，笔画就变成一格格明暗不同的像素。MNIST 的每张图片有 28 行、28 列。先把黑色背景记为 0，白色笔画记为 1，中间的灰色按亮度取小数。我们希望某个函数接收这 784 个数，输出十个分数。

训练时有两条信息流。一条从图片出发，算出预测；另一条从人工标注的答案出发，告诉我们预测偏了多少。**标签只参与评分**。如果把答案拼到输入里，模型很可能只学会抄答案。部署后没有这列数据，漂亮的训练成绩就没了意义。

把能调整的数统称为参数，记为 θ。模型结构决定它能表达哪些函数，训练负责从这些可能性里找一组适用的参数。预测时固定参数，给它一张新图。新图上的表现才是我们关心的**泛化能力**。

人工智能是更大的研究领域。用样本调整规则属于机器学习，利用多层网络逐级学习表示则是深度学习的一条典型路线。这次有人给出正确数字，属于监督学习。若只有图片，我们也可以遮住一块，让模型猜缺失的像素，监督信号就来自图片本身，这叫自监督学习。

{% hideToggle 第 01 章自测 · 如果训练集全答对，能直接上线吗？ %}

**如果训练集全答对，能直接上线吗？**

不能。模型可能记住了训练样本，还需要在未参与训练和调参的样本上检验。

**如果图片文件名里带有答案呢？**

只要程序读取了文件名中的答案，就发生了标签泄漏。先审查输入，再看分数。

{% endhideToggle %}

<a class="dl-anchor" id="dl02"></a>

## 02 一批图片怎样变成一组分数？

### 先算一个数字的分数

假设只看三个像素，亮度是 [1, 0.5, 0]。给它们配上权重 [2, −1, 3]，再加偏置 −0.2，得到 2 × 1 − 1 × 0.5 + 3 × 0 − 0.2 = **1.3**。第三个权重最大，但对应位置是黑的，这次贡献恰好为零。

一个数是标量，一排数是向量，把多张图的向量摞起来就得到矩阵。保留批次、通道、高、宽四个轴时，数据是四维张量。这里说的维数指轴数，各轴的长度才是形状。

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/shape.svg" alt="从一批灰度图到每张图十个类别分数的矩阵形状"><p>从一批灰度图到每张图十个类别分数的矩阵形状</p></div>

每个候选数字都需要一套权重，按列排进 W。设 B 是批次大小，X 每行放一张图，b 是长度为 10 的偏置向量。一次矩阵乘法就能算完所有图片的所有分数。

$$
Z=XW+b,\qquad z_{ij}=\sum_{k=1}^{784}x_{ik}w_{kj}+b_j.
$$

```python
import numpy as np
rng = np.random.default_rng(7)
pictures = rng.random((4, 1, 28, 28))  # 先用随机数检查形状
flat = pictures.reshape(4, -1)
weights = rng.normal(0, 0.01, (784, 10))
scores = flat @ weights + np.zeros(10)
assert scores.shape == (4, 10)
print(np.allclose(scores[0, 3], flat[0] @ weights[:, 3]))
```

偏置只有十个数，NumPy 会在每行重复使用它们，这叫广播。分数可以为负，也不要求总和为 1。此时直接说「有 1.3 的概率是 3」显然不合理。

### 改一个数，会发生什么？

回到三个像素的例子。把第二个权重从 −1 改成 −0.99，分数就从 1.3 变成 1.305。输出变化除以输入变化是 0.005 / 0.01 = 0.5，恰好等于第二个像素的亮度。

把其余权重固定，只考察这一个数，在改变量趋近于零时得到的变化率就是偏导数。把损失对每个参数的偏导按原形状放好，就得到梯度。后面要根据它决定该怎么修改权重。

{% hideToggle 第 02 章自测 · 把批次从 4 改成 32，权重数如何变化？ %}

**把批次从 4 改成 32，权重数如何变化？**

不变。每张图共用同一套 784 × 10 个权重和 10 个偏置。

**展平后还能知道像素在哪吗？**

知道原始形状和展开顺序就能还原位置，但普通全连接层没有显式利用相邻像素的局部关系。

{% endhideToggle %}

<a class="dl-anchor" id="dl03"></a>

## 03 怎样判断模型学得好不好？

### 先让一个参数学会靠近目标

从最小的回归问题开始。直线的预测为 wx，手里只有一个样本 x = 1，目标 y = 3。预测 2 和预测 4 都差 1。为了不让正负误差抵消，我们把误差平方，乘以一半让求导更方便。

$$
L(w)=\tfrac12(w-3)^2,\quad L'(w)=w-3,\quad w_{\rm new}=w-\eta(w-3).
$$

η 叫学习率。起点 w = 0 时斜率为 −3，减去一个负数会把 w 往右推。

```python
w, eta = 0.0, 0.6
w -= eta * (w - 3)
print(round(w, 2))  # 1.8
```

<div class="dl-lab" id="lab-descent" data-title="01 学习率与收敛"><iframe title="01 学习率与收敛" loading="lazy" src="lab.html?demo=descent" height="420"></iframe></div>

**先猜再试**　如果第一步跨过 3，训练就失败了吗？依次试 0.6、1.5、2 和 2.2。把更新式两边都减去 3，就得到新误差等于旧误差乘以 1 − η。取 1.5 时误差交替变号，绝对值每步减半。取 2 时它一直在 0 和 6 之间来回走。这个界限只适用于眼前的二次函数，换一个曲率就会变。

### 把分数变成概率

先问一个二选一的问题，「这是 3 吗？」令 y = 1 表示是。逻辑回归把线性分数 z 送入 Sigmoid，得到模型对正类的概率估计 p。二元交叉熵衡量它给真实答案分配的概率有多小。

$$
p=\frac{1}{1+e^{-z}},\qquad
L=-y\log p-(1-y)\log(1-p).
$$

真的是 3 时，只剩下 −log p。用自然对数算，给 0.9 的损失约 0.105，给 0.01 的损失约 4.605。自信地猜错一次，代价就很大。

十个互斥类别用 Softmax。每个分数先取指数，再除以所有指数之和。为了避免大数溢出，可以先给同一行的分数都减去最大值，分子和分母的公共因子会抵消。

```python
def softmax(z):
    e = np.exp(z - z.max(axis=-1, keepdims=True))
    return e / e.sum(axis=-1, keepdims=True)

print(softmax(np.array([1., 2., 3.])).round(3))  # [0.090 0.245 0.665]
```

### 当准确率掩盖了漏报

假设 100 张图片只有 5 张是 3。永远回答「不是」也有 95% 的准确率，但一个 3 都找不到。先把问题拆开。

| 实际情况 | 预测为 3 | 预测为其他 |
| --- | --- | --- |
| 是 3 | TP 命中 | FN 漏报 |
| 是其他 | FP 误报 | TN 正确排除 |

查准率 TP / (TP + FP) 问的是「报出来的有几个真是 3」，查全率 TP / (TP + FN) 问的是「所有的 3 找回了多少」。两者的分母来自不同人群。把条件反过来，答案通常就变了。

<div class="dl-lab" id="lab-roc" data-title="02 分类阈值与 ROC"><iframe title="02 分类阈值与 ROC" loading="lazy" src="lab.html?demo=roc" height="420"></iframe></div>

先选均衡数据，把阈值从 0.5 降到 0.3，看看多找回多少正例、又多报错多少。再换成 5% 正例。实验用两组正态分数分布估计人数，显示值经过取整。前两个场景只改变正例比例，因此即使查准率变化很大，ROC 曲线也相同。

ROC 横轴是假阳性率 FP / (FP + TN)，纵轴是真阳性率，也就是查全率。阈值选中曲线上的一个点。AUC 可以理解为随机抽一个正例和一个负例，正例排在前面的概率，平分时计半分。它不能替你决定漏掉一个 3 和多检查一张图片各值多少成本。

**留好最后一次考试**　训练集用来更新参数，验证集用来挑模型、阈值和停止时机，测试集留到方案确定后再用。同一张图增强出来的多个版本应留在同一份数据里。如果目标是识别陌生人的字迹，手里又有书写者编号，优先按人分组划分。

{% hideToggle 第 03 章自测 · 损失下降时准确率一定升高吗？ %}

**损失下降时准确率一定升高吗？**

不一定。正确类别的概率从 0.6 升到 0.9，预测类别可以完全不变。

**提高阈值能提高同一批分数的 AUC 吗？**

不能。改变判定规则并不改变样本的分数排序。

{% endhideToggle %}

# 原理篇 · 自己写一个会学习的网络

<a class="dl-anchor" id="dl04"></a>

## 04 为什么多加一层还不够？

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

<div class="dl-lab" id="lab-xor" data-title="03 异或与分类边界"><iframe title="03 异或与分类边界" loading="lazy" src="lab.html?demo=xor" height="420"></iframe></div>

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

这里用 log(1 + exp(z)) − yz 计算二元交叉熵。把第 3 章的 p 代进去就能得到它。NumPy 的 logaddexp 避免直接算很大的指数。保留 h 和 p，是因为反传马上要用到它们。

{% hideToggle 第 04 章自测 · 给线性网络加十个带偏置的线性层会怎样？ %}

**给线性网络加十个带偏置的线性层会怎样？**

若中间没有非线性，仍能合成一次仿射变换。

**隐藏单元越多，训练就一定成功吗？**

表达能力和优化是两个问题。参数起点、数据和更新步长都影响能否找到合适的解。

{% endhideToggle %}

<a class="dl-anchor" id="dl05"></a>

## 05 每个权重该改多少？

### 先沿一条路径倒着走

把网络缩成一个神经元。输入 2，权重 w = 0.5，目标为 1。为了能看清每个乘数，这一小节暂时用平方损失。

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/chain.svg" alt="前向计算得到损失，反向计算沿原路径乘上局部导数"><p>前向计算得到损失，反向计算沿原路径乘上局部导数</p></div>

前向走三步。z = 2w = 1，a = tanh(z) ≈ 0.7616，损失 L = (a − 1)² / 2 ≈ 0.0284。现在问，如果给 w 加一点点，损失会朝哪边动？

$$
\frac{\partial L}{\partial w}
=\underbrace{(a-1)}_{\partial L/\partial a}
\underbrace{(1-a^2)}_{\partial a/\partial z}
\underbrace{2}_{\partial z/\partial w}
\approx -0.20025.
$$

这个负号告诉我们，稍微增大 w 可以减小损失。链式法则把一个难回答的问题拆成三个局部问题。若一个节点的结果被两条支路使用，反传回来的贡献要相加。

<div class="dl-lab" id="lab-backward" data-title="04 逐节点反传"><iframe title="04 逐节点反传" loading="lazy" src="lab.html?demo=backward" height="420"></iframe></div>

把进度停在第二步，先算出还差哪个因子，再拉到最后。接着把 w 调到 −1，观察输出离目标更远时，梯度是否也一定更大。tanh 进入饱和区后，局部导数会压低上游信号。

### 回到四个开关样本

重新用二元交叉熵。对一个样本，损失对 p 的导数是 −y/p + (1−y)/(1−p)，再乘 Sigmoid 的导数 p(1−p)，得到 **p − y**。对整批损失取平均，还要除以样本数 B。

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

运行后四个概率约为 0.001、0.996、0.994、0.006，与异或表逐行对应。抽查的偏导约为 0.00004357，两种算法相差约 5.5 × 10⁻¹²。

有限差分要为每个待检查的参数多做两次前向计算，适合抽查。反向传播共享中间结果，一次反传就能拿到全部参数的梯度。真正改变参数的是最后的减法。分清这两件事，第 12 章的 backward 和 step 就很好理解了。

{% hideToggle 第 05 章自测 · 偏置梯度为什么沿样本轴求和？ %}

**偏置梯度为什么沿样本轴求和？**

同一个偏置被每个样本使用，广播的反向操作会把各行贡献加回来。批均值的除法已含在 dz 中。

**为什么先算完全部梯度再更新？**

一轮梯度应对应同一个参数点。若先改输出权重，再拿新权重算隐藏层梯度，前后就不一致了。

{% endhideToggle %}

<a class="dl-anchor" id="dl06"></a>

## 06 网络加深后为什么难训练？

### 梯度也会在路上损耗

想象连续十道门，每道门只放行四分之一。穿过最后一道门，原信号只剩约百万分之一。Sigmoid 的导数最大就是 0.25。真实网络中还会乘权重矩阵，多条路径也会合并，因此这个比喻只隔离了激活函数的影响。

<div class="dl-lab" id="lab-activation" data-title="05 激活函数与梯度"><iframe title="05 激活函数与梯度" loading="lazy" src="lab.html?demo=activation" height="420"></iframe></div>

把输入调为 0，深度设为 10，比较 Sigmoid 和 tanh。再移到负半轴试 ReLU。某次输入的梯度为零很常见；若一个单元对几乎所有输入都长期输出零，才需要检查它是否失去了更新机会。

| 观察 | 先检查什么 | 可以做的对照 |
| --- | --- | --- |
| 越靠近输入，梯度越小 | 各层激活是否集中在饱和区 | 调整初始化或激活函数 |
| 梯度范数突然飙升 | 学习率、异常样本和输入尺度 | 减小步长，记录裁剪前后的范数 |
| 训练误差很小，验证误差持续增大 | 数据划分、样本量和模型容量 | 加强合适的数据增强，尝试提前停止 |

### 每一层都需要什么样的起点？

若一层里的所有神经元以相同权重、相同偏置开始，下游连接也完全对称，训练很难打破这种对称性。随机初始化让单元有机会学不同的特征，随机数的尺度又决定了信号能否传远。

假定输入和权重相互独立、均值为零。n 项独立乘积相加，输出方差约为 n 乘以输入方差与权重方差。于是输入数翻倍时，权重的方差应相应缩小。Xavier 常把方差取作 2 / (输入数 + 输出数)，同时照顾两个方向。ReLU 会截去负半轴，在对称分布近似下保留一半二阶矩，常用的 Kaiming 初始化取方差 2 / 输入数。

### 归一化是在跟谁比较？

对一组数先减均值，再除以标准差，最后允许网络自己学习缩放和平移。不同归一化方法最容易混淆的地方是「这一组」怎样划分。

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/norm-comparison.svg" alt="对照批次、通道与空间三个方向理解不同归一化方法"><p>对照批次、通道与空间三个方向理解不同归一化方法</p></div>

卷积中的 BatchNorm 对同一通道汇总批次与空间位置，默认推理时使用运行统计量。LayerNorm 在指定的末尾维度上统计，例如对每个词元的特征向量单独计算。InstanceNorm 通常对单张图的单个通道计算，GroupNorm 则把同一张图的多个通道分为若干组。批次很小时，可尝试不依赖其他样本的统计方法。

### 什么时候该让模型少记一点？

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/bias-variance.svg" alt="换不同训练集反复拟合，比较预测的系统偏离和波动"><p>换不同训练集反复拟合，比较预测的系统偏离和波动</p></div>

同一道题，每换一份训练数据就得到很不一样的预测，说明估计的方差大。Dropout 在训练时随机丢弃部分激活，常用实现把保留的激活除以保留概率，推理时直接使用完整网络。数据增强则从输入端入手。轻微平移通常仍是原来的数字，大幅旋转却可能让 6 和 9 互换身份。

{% hideToggle 第 06 章自测 · 梯度裁剪能把消失的梯度放大吗？ %}

**梯度裁剪能把消失的梯度放大吗？**

常见范数裁剪只缩小超过上限的梯度，无法补回已经衰减的信号。

**为什么验证时要切换到评估模式？**

让 Dropout 停止随机丢弃，并让默认的 BatchNorm 使用训练期积累的统计量。关闭梯度记录还需要单独处理。

{% endhideToggle %}

# 架构篇 · 让网络利用数据的结构

<a class="dl-anchor" id="dl07"></a>

## 07 卷积怎样找到笔画？

### 一次只看九个像素

把一张 3 平移两个像素，它依然是 3。可展平后，同一段笔画落到了另一组权重上。与其在每个位置都重学一次「这里有一条竖线」，不如把同一个检测器从左到右、从上到下用一遍。

用一个 3 × 3 的窗口，左列乘 −1，中列乘 0，右列乘 1，然后相加。右边比左边亮，结果为正；两边一样亮，结果就为零。这个检测器对特定方向的明暗变化敏感。训练卷积网络时，核里的九个数也可以从数据中学习。

<div class="dl-lab" id="lab-windowLab" data-title="06 滑动卷积核"><iframe title="06 滑动卷积核" loading="lazy" src="lab.html?demo=windowLab" height="420"></iframe></div>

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

### 输出有多大，需要学多少个数？

输入边长 I，两边各补 P 个像素，核边长 K，步长 S，空洞率为 1。窗口左上角最远可以走到 I + 2P − K，从零开始，每次走 S 格。因此只要核放得下，就有

$$
O=\left\lfloor\frac{I+2P-K}{S}\right\rfloor+1.
$$

输入 28，核 3，填充 1，步长 1，输出仍为 28。步长改为 2，输出就是 14。若有 3 个输入通道、16 个输出通道，每个输出通道都要看全部 3 个输入通道，因此普通卷积有 3 × 3 × 3 × 16 = 432 个权重。若启用偏置，再加 16 个。把图像放大一倍，权重数量不变，计算位置却更多了。

<div class="dl-lab" id="lab-conv" data-title="07 尺寸、通道与权重数"><iframe title="07 尺寸、通道与权重数" loading="lazy" src="lab.html?demo=conv" height="420"></iframe></div>

### 两个 3 × 3 一定比一个 5 × 5 省吗？

《深度学习500问》§5.10 讨论了卷积核大小。先固定所有层步长和空洞率为 1。第一层看 3 × 3，第二层再看相邻的 3 × 3 个结果，合起来覆盖原图 5 × 5 的区域。这就是理论感受野。覆盖范围相同，并不意味着函数相同，尤其是中间还可以放非线性激活。

在计算器中把 K 设为 5，输入、输出通道都设为 64。先不计偏置，比较两层间传递的通道数 M。

| 结构 | 计算 | 权重数 |
| --- | --- | ---: |
| 一个 5 × 5 | 25 × 64 × 64 | 102400 |
| 两个 3 × 3，M = 64 | 9 × 64 × 64 × 2 | 73728 |
| 两个 3 × 3，M = 128 | 9 × 64 × 128 × 2 | 147456 |

第一次少了 28%，第二次反而多了 44%。一般情况下，输入输出通道同为 C 时，比较的是 18CM 和 25C²。**把中间层加宽到超过 25C/18，省下的权重就被抵消了。**

还可以把空间处理和通道混合拆开。深度可分离卷积先对每个输入通道各做一次空间卷积，再用 1 × 1 混合通道。每个输入通道只用一个空间核时，权重数为 K² × 输入通道数 + 输入通道数 × 输出通道数。参数减少多少、设备实际快多少，需要分别测量。

{% hideToggle 第 07 章自测 · 1 × 1 卷积只看一个位置，有什么用？ %}

**1 × 1 卷积只看一个位置，有什么用？**

它能在同一位置混合不同通道，也能改变通道数。

**步长为 2 时还能直接把两个 3 × 3 当作一个 5 × 5 吗？**

要看步长放在哪里。若第一层步长为 2，下一层相邻点在原图间隔 2，感受野边长变成 3 + 2 × 2 = 7。

{% endhideToggle %}

<a class="dl-anchor" id="dl08"></a>

## 08 经典网络解决了哪些难题？

读网络结构图时，先沿着一张图片追踪高度、宽度和通道数，再看作者把计算花在哪里。

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/cnn-evolution.svg" alt="从局部特征、加深网络到并行多尺度分支"><p>从局部特征、加深网络到并行多尺度分支</p></div>

| 网络 | 设计选择 | 读图时值得追问 |
| --- | --- | --- |
| LeNet-5 | 卷积与下采样交替 | 局部笔画怎样汇合成数字？ |
| AlexNet | 更大规模训练、ReLU 和 Dropout | 哪些改变影响优化，哪些影响泛化？ |
| VGG | 连续使用小卷积核 | 每次减半空间尺寸时，通道数怎样改变？ |
| GoogLeNet | 多尺度分支并行，利用 1 × 1 降维 | 大核之前缩减通道能省多少权重？ |
| ResNet | 保留输入，再叠加学到的修正 | 新增层能否容易地保留已有表示？ |

假设某层已经提取了合适的笔画特征。再加两层时，希望它们至少能保留原结果。残差块把目标写成 y = x + F(x)。如果暂时不需要修正，令 F 接近零就能保留输入。反传时，恒等支路还会提供一个直接的梯度项，虽然这并不保证所有梯度都稳定。

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/residual.svg" alt="同尺寸张量相加保持通道数，沿通道拼接则增加通道数"><p>同尺寸张量相加保持通道数，沿通道拼接则增加通道数</p></div>

例如两个 [B, 32, 14, 14] 分支，沿通道拼接得到 64 个通道，相加仍有 32 个。若主分支已变成 [B, 64, 7, 7]，可用步长 2 的 1 × 1 卷积把捷径分支投影到同样形状。

{% hideToggle 延伸阅读：ZFNet 和 Network in Network %}

ZFNet 利用特征可视化检查哪些图案会激活网络，帮助审视早期层的核与步长。Network in Network 用逐位置的多层变换增强局部表达，并用全局平均池化把每张特征图汇总为一个数。两者分别提示我们检查中间表示和分类头的设计。

{% endhideToggle %}

{% hideToggle 第 08 章自测 · 两条分支的空间尺寸不同，能直接沿通道拼接吗？ %}

**两条分支的空间尺寸不同，能直接沿通道拼接吗？**

不能。除拼接轴外，其他维度必须一致。

**残差块为什么要保留捷径？**

让输入可以绕过残差分支直接传递，残差分支只需学习必要的改动。

{% endhideToggle %}

<a class="dl-anchor" id="dl09"></a>

## 09 模型怎样保留前文信息？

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

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/rnn-lstm-gru.svg" alt="时间展开、LSTM 的记忆更新与 GRU 的门控"><p>时间展开、LSTM 的记忆更新与 GRU 的门控</p></div>

第 6 章的梯度连乘问题在时间轴上又出现了。LSTM 给信息增加一条可调的加法路径。记忆更新可写成

$$
c_t=f_t\odot c_{t-1}+i_t\odot\tilde c_t.
$$

遗忘门 f 控制旧记忆保留多少，输入门 i 控制写入多少候选值，输出门决定暴露多少记忆。如果只看旧记忆直通路径，连续 100 步都保留 0.99，最后还能保留约 0.366；每步保留 0.5 则几乎归零。GRU 用更新门和重置门控制状态，不再单独维护一条细胞状态。

{% hideToggle 第 09 章自测 · 句子长度翻倍，标准 RNN 的参数量会翻倍吗？ %}

**句子长度翻倍，标准 RNN 的参数量会翻倍吗？**

不会，时间步共享参数。但计算步骤和完整反传所需的中间状态会增加。

**LSTM 能保证记住任意久以前的信息吗？**

不能。门值取决于输入和学习结果，遗忘门仍可能持续衰减历史信息。

{% endhideToggle %}

<a class="dl-anchor" id="dl10"></a>

## 10 一个词如何利用上下文？

读长句时，遇到一个「它」，我们常会回头找指代对象。注意力允许当前位置直接从多个位置取信息。把它拆成三个问题：当前要找什么（Query），每个位置用什么特征参与匹配（Key），选中后取回什么内容（Value）。

### 用四个向量算一行注意力

沿用「我、爱、读、书」的四个向量。为了方便复算，暂时让 Q、K、V 都等于输入。第二个字「爱」的向量是 [0, 1]，与四行的点积依次为 [0, 1, 1, 0]。除以键维度的平方根，再做 Softmax，就得到四个非负且总和为 1 的权重。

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

<div class="dl-lab" id="lab-attention" data-title="08 查询、遮罩与权重分配"><iframe title="08 查询、遮罩与权重分配" loading="lazy" src="lab.html?demo=attention" height="420"></iframe></div>

保留位置 2，打开因果遮罩。此时「读」和「书」都还没出现，不能参与预测。再切换到位置 4，开关遮罩结果相同，因为已经没有未来位置。这里用的是演示向量，不能把权重当作真实的语义解释。

### 从一行权重到 Transformer

真实网络用不同的可学习矩阵把输入投影成 Q、K、V。多个头并行做这件事，再把输出拼接并投影回模型维度。位置编码或位置相关的变换补充顺序信息。注意力负责跨位置交换信息，前馈网络负责在每个位置处理特征，两者周围配上残差连接与归一化。

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/transformer.svg" alt="一个先归一化的 Transformer 块，两次残差相加"><p>一个先归一化的 Transformer 块，两次残差相加</p></div>

相比必须依次更新状态的 RNN，训练时可以并行计算很多位置。不过，显式存储一张长度为 T 的完整注意力矩阵需要 T² 个元素。长度翻倍，矩阵元素变成四倍。自回归生成时，下一个词仍依赖刚生成的词。

{% hideToggle 第 10 章自测 · 先做 Softmax 再把未来权重设为零可以吗？ %}

**先做 Softmax 再把未来权重设为零可以吗？**

直接清零通常使权重和小于 1。要重新归一化，或直接在 Softmax 之前遮罩。

**多头注意力里的各个头一定有固定语法分工吗？**

没有这种保证。各头学习不同投影，是否出现某种分工需要另行分析。

{% endhideToggle %}

# 生成篇 · 从判断到创造

<a class="dl-anchor" id="dl11"></a>

## 11 从识别数字到生成数字

分类器回答「这张图是 3 吗」。现在我们希望它画出一张训练集中没出现过、又像人写的 3。要指定生成 3，还需要给生成过程提供类别条件，或者只用该类样本训练。

### 编码一张图，与凭空采样一张图

自编码器把图片压缩成向量，再还原图片。如果只优化重建误差，编码器可以在空间里留下许多空洞。随手取一个向量送给解码器，可能只得到一团灰。

变分自编码器（VAE）让编码器输出分布参数，例如均值 μ 和标准差 σ。训练时取标准正态噪声 ε，用 μ + σ ⊙ ε 得到潜变量。这样既能采样，也能把梯度传回分布参数。除了重建项，还用 KL 散度约束编码分布与先验的差距。生成时可以从先验取样，再解码。

### GAN 怎样学到「像手写的」？

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/gan-architecture.svg" alt="真实图像与生成图像进入同一个判别器"><p>真实图像与生成图像进入同一个判别器</p></div>

生成器 G 把噪声变成图片，判别器 D 尝试区分真实样本和生成样本。更新 D 时把生成图片当作固定输入，更新 G 时需要让梯度穿过 D 回到 G。冻结 D 的参数不等于切断整段计算图。

如果生成器只会画一种漂亮的 3，单看一张图没问题，铺开一百张才发现它一直在重复。这叫模式崩溃。比较模型时既要看样本质量也要看多样性。FID 用特征分布的均值和协方差进行比较，依赖特征提取器、样本量和预处理，尤其要检查所用特征对手写数字是否有意义。

### 扩散模型怎样从噪声开始？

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

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/generate.svg" alt="自编码、对抗训练和扩散采样的三种路径"><p>自编码、对抗训练和扩散采样的三种路径</p></div>

{% hideToggle 第 11 章自测 · 自编码器重建得好，随机采样就一定好吗？ %}

**自编码器重建得好，随机采样就一定好吗？**

不一定。重建只检验编码器实际到达的区域，随机向量可能落在其他位置。

**为什么只看一张 GAN 样本容易误判？**

单张图看不到覆盖范围。应固定评估流程，比较一批不同噪声对应的输出。

{% endhideToggle %}

# 实战篇 · 训练一个能带走的模型

<a class="dl-anchor" id="dl12"></a>

## 12 用 PyTorch 完成一次训练

### 先让两套实现对答案

直接用第 5 章保存的初始参数。这里刻意用双精度，把框架实现和手算之间的浮点误差压小。比较的是同一个点上的全部四组梯度。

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

这里没有手写导数。PyTorch 在前向计算时记录运算关系，backward 沿这些关系计算梯度，并累加到叶子张量的 grad 上。它还没有替你更新权重。

### 准备一场公平的小实验

第一轮用 6000 张图训练、1000 张图验证，方便在 CPU 上试跑。没有用到的训练数据留给后面的迁移实验。官方测试集先放到一边。ToTensor 会把灰度图片转换成 [1, 28, 28] 的浮点张量，像素从 0 到 1。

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

CrossEntropyLoss 接受原始分数，内部已处理对数 Softmax。标签是类别编号，不能先对预测做 argmax 再求损失，否则无法沿着选取类别的过程求导。另一个容易忽略的细节是最后一批可能较小，计算整轮平均损失时要按实际样本数加权。

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/training.svg" alt="训练时更新权重，验证时挑选检查点，最终重载并测试"><p>训练时更新权重，验证时挑选检查点，最终重载并测试</p></div>

### 哪一轮的模型值得留下？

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

回到开头那张图片。在模型固定之后，用下面几行查看这次错分。这里的索引从 0 开始。

```python
digit, target = test_set[6045]
with torch.no_grad():
    probs, ids = saved(digit[None]).softmax(1)[0].topk(3)
print(target, [(i, round(p, 4)) for i, p in zip(ids.tolist(), probs.tolist())])
```

这次得到的前三名是 8（40.47%）、3（39.48%）和 5（15.12%）。前两名的差距只有约 0.99 个百分点。只保留 argmax 就看不到这种犹豫了。如果用它辅助录入，可以考虑把分差很小的样本交给人复核。复核阈值应在验证集上结合人力预算确定，不能只凭这个特例设置。

单张图片少了批次轴，所以先用 unsqueeze 补回去。模型文件只保存了参数和持久缓冲区，重新加载时仍需要一致的网络结构和输入处理。若想中断后继续训练，还要保存优化器状态、轮数和可能使用的调度器状态。

**一次 CPU 实测**　Python 3.13、PyTorch 2.16.0、torchvision 0.29.2，按文中顺序运行。重载第 3 轮参数后，在 10000 张测试图上答对 9474 张。第一张图预测为 7，与标签一致。不同版本和硬件可能产生差异。

| 轮次 | 训练损失 | 验证损失 | 验证准确率 |
| --- | ---: | ---: | ---: |
| 1 | 1.0121 | 0.3400 | 89.0% |
| 2 | 0.2977 | 0.2266 | 92.9% |
| 3 | 0.2076 | 0.1962 | 94.1% |

第一轮的训练损失比验证损失大很多。训练均值包含模型刚开始乱猜时的批次，验证却是在整轮训练结束后才做的。要公平比较，得固定同一个检查点重新评估两份数据。

{% hideToggle 第 12 章自测 · 忘记清空梯度会怎样？ %}

**忘记清空梯度会怎样？**

默认会累加到上一批的梯度。除非有意做梯度累积，否则实际更新就变了。

**为什么保存的是验证损失最低的一轮？**

在事先选好的验证指标上挑检查点，避免用测试集反复做决定。若任务更关心召回率，也应提前定义选择标准。

{% endhideToggle %}

<a class="dl-anchor" id="dl13"></a>

## 13 标注样本很少时怎么办？

假设我们现在只拿到 200 张新图片，目标也变了，改成判断数字的奇偶性。旧任务已经练过找边缘和笔画，这部分能力可能还用得上。先把原来输出十类的分类头拆掉，换成两个输出。

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/finetune-matrix.svg" alt="按目标数据规模和领域相似度选择迁移起点"><p>按目标数据规模和领域相似度选择迁移起点</p></div>

下面从未参与上次训练的 reserve 中再切一份训练集和验证集。用同一批数据、相同的分类头初值和相同的批次顺序，比较随机初始化、冻结特征和微调整个网络。这里是在同一图像域中换任务，不能据此推断手写数字模型适合识别自然照片。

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

冻结时只训练新头，微调时旧层也能改变，但步长更小。三个方案的更新策略不同，这是一组可复现的策略比较。想进一步隔离预训练的贡献，可将 scratch 和 tune 的学习率也设成相同，换几个随机种子重复。

迁移效果变差时，先核对输入通道、尺寸、亮度范围和标准化，再看源任务与目标任务的差异。若输入分布变了，例如白纸黑字代替黑底白字，预处理就可能主导结果。若同一图像的标注规则也变了，只对齐亮度分布还不够。迁移后稳定地差于从头训练，叫作负迁移。

{% hideToggle 第 13 章自测 · 冻结参数就能冻结 BatchNorm 的运行统计量吗？ %}

**冻结参数就能冻结 BatchNorm 的运行统计量吗？**

不能。带运行统计的 BatchNorm 在训练模式仍会更新缓冲区。需要时在每次切回训练模式后单独设为评估模式。

**为什么要保留从头训练的基线？**

没有同一划分上的基线，无法判断迁移到底带来了收益还是损害。

{% endhideToggle %}

<a class="dl-anchor" id="dl14"></a>

## 14 训练效果不佳，先查哪里？

### 先让模型记住一小批数据

遇到训练损失几乎不变，先固定十几张图片，关掉随机增强，用同一批样本反复更新。一个容量足够的网络如果连这批都拟合不了，先检查图片与标签是否对应、输出维度是否正确、梯度是否存在，以及优化器是否真的持有当前模型的参数。尤其是换分类头后，旧优化器并不会自动认识新层。

<div class="dl-graphic" tabindex="0"><img loading="lazy" class="dl-figure" src="deep-learning-500-interactive/curves.svg" alt="训练与验证损失的三组示意曲线，横轴为轮数"><p>训练与验证损失的三组示意曲线，横轴为轮数</p></div>

| 看到的现象 | 下一次只做一个变化 | 看什么结果 |
| --- | --- | --- |
| 两条损失都高且几乎不动 | 尝试拟合固定小批次 | 排查实现或优化问题 |
| 训练持续改善，验证先降后升 | 回到验证最低点 | 检查过拟合，考虑提前停止 |
| 验证突然远好于训练 | 用评估模式重新测一小份训练集 | 排除增强或 Dropout 带来的口径差异 |
| 离线好，换手机照片就错 | 把上线图片经过同一预处理后画出来 | 核对颜色、裁切和输入分布 |

### 优化器决定怎样走，调度器决定步长怎样变

SGD 按小批量梯度更新。动量把过去的方向也带进来，能减轻某些方向上来回摆动的问题。Adam 还估计梯度平方的移动平均，对不同坐标使用不同尺度。AdamW 把权重衰减从自适应梯度更新中分离出来。换优化器时，不能默认同一个学习率仍然合适。

<div class="dl-lab" id="lab-lr" data-title="09 学习率随训练进度怎样变化"><iframe title="09 学习率随训练进度怎样变化" loading="lazy" src="lab.html?demo=lr" height="420"></iframe></div>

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

这里每轮结束才调用一次调度器，三轮实际使用的学习率依次约为 0.001、0.00075、0.00025。第三次调用后才到零。若改成每个批次调用，就要把总步数也换成批次数。这个片段展示调用顺序，不能拿它与第 12 章直接做因果比较，因为初始化和批次顺序可能已经变了。

**留一张实验记录**　固定数据划分、初始权重、样本顺序、批大小和训练预算。先记录固定学习率的验证损失，再只切换调度器。重复几次，记录不同种子下的波动。等到方案选定，再做一次独立测试。自动调参也需要同样的边界，否则试验次数越多，越容易把验证集的偶然性当规律。

{% hideToggle 第 14 章自测 · 批次加倍，每轮的更新次数会怎样？ %}

**批次加倍，每轮的更新次数会怎样？**

在样本数固定时大致减半，最后一个不完整批次会影响取整。按步调度时要同步检查总步数。

**验证集和测试集能合并吗？**

调参阶段需要独立验证依据。若把最后评估用的数据也用于选择模型，就不能再把它当未见测试集。

{% endhideToggle %}

再看开头那张模棱两可的 3。现在你可以先检查它进入网络前的像素，再检查卷积响应、十个类别分数，以及验证集中相似字迹的错误率。即使模型把 8 排在第一位，你也有办法逐步查清，问题出在输入、训练过程，还是这两种写法本来就很难分。

<a id="dlref"></a>

# 附录 · 公式和资料回查

| 符号或公式 | 含义与适用范围 |
| --- | --- |
| B、C、H、W | 批次、通道、高、宽。代码中的图像按这四个轴排列 |
| XW + b | 行向量约定下的仿射层，偏置沿批次广播 |
| (p − y) / B | Sigmoid 配二元交叉熵，单输出、等权批均值对分数的梯度 |
| K² × 输入通道 × 输出通道 | 普通方形卷积的权重数，未计偏置，分组数为 1 |
| TP / (TP + FN) | 正例中的召回比例，分母为零时需约定处理方式 |
| Q、K、V | 查询、键、值。这里 K 表示键矩阵，与卷积核边长无关 |

**实验直达**　[梯度下降](#lab-descent) · [ROC](#lab-roc) · [异或](#lab-xor) · [反传](#lab-backward) · [激活函数](#lab-activation) · [卷积滑窗](#lab-windowLab) · [参数量](#lab-conv) · [注意力](#lab-attention) · [学习率](#lab-lr)

### 《深度学习500问》原题对照

本文依据十份分章 PDF 选题并重新组织。表中编号沿用原资料，若同号出现多次，以题名区分。想补齐正文略过的经典方法，可以从右列回到原章。

| 原章 | 本文位置 | 原题与延伸阅读 |
| --- | --- | --- |
| 01 数学基础 | 02、03 | 1.1–1.4 张量与范数，1.6–1.7 偏导，1.8–1.9 特征值与奇异值，1.10–1.17 概率 |
| 02 机器学习基础 | 01–05 | 2.9–2.13 回归、损失与计算图，2.16 评估。另见 2.14–2.15 LDA/PCA、2.17–2.18 树与 SVM、2.22 集成学习 |
| 03 深度学习基础 | 04–06、13、14 | 3.2 网络计算，3.4 激活，3.6 归一化，3.7 微调，3.8 初始化，3.12–3.13 正则化与增强 |
| 04 经典网络 | 08 | 4.1–4.6 从 LeNet-5 到 GoogLeNet |
| 05 卷积神经网络 | 07 | 5.2 卷积的直观作用，5.10 卷积核大小，5.12 减少参数量，5.15 转置卷积 |
| 06 循环神经网络 | 09、10 | 6.8 前向输出，6.9 BPTT 推导与同号的梯度消失问题，6.11–6.12 LSTM 与 GRU |
| 07 生成对抗网络 | 11 | 7.1–7.2 基本概念与评价，7.3 其他生成模型及图像翻译，7.4 优化及文本生成 |
| 11 迁移学习 | 13 | 11.1–11.3 迁移基础、思路与常用方法 |
| 13 优化算法 | 03、06、14 | 13.5 初始化与同号的局部最优问题，13.8 梯度异常，13.11 数据集划分 |
| 14 超参数调整 | 13、14 | 14.3 训练策略，14.4 预训练，14.6 AutoML |

### 拓展资料与实现依据

- [Deep Residual Learning for Image Recognition](https://arxiv.org/abs/1512.03385) 与 [Attention Is All You Need](https://arxiv.org/abs/1706.03762) 分别介绍残差连接和 Transformer。本文示意图采用先归一化的变体。
- [Auto-Encoding Variational Bayes](https://arxiv.org/abs/1312.6114)、[Generative Adversarial Nets](https://arxiv.org/abs/1406.2661) 与 [Denoising Diffusion Probabilistic Models](https://arxiv.org/abs/2006.11239) 对应三种生成思路。
- [Decoupled Weight Decay Regularization](https://arxiv.org/abs/1711.05101) 解释 AdamW 的权重衰减。[PyTorch 入门教程](https://pytorch.org/tutorials/beginner/basics/intro.html) 和 [torchvision MNIST](https://docs.pytorch.org/vision/stable/generated/torchvision.datasets.MNIST.html) 可供复现时查阅。
