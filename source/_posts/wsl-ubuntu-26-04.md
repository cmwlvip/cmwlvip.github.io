---
title: Windows 下安装 WSL 与 Ubuntu 26.04
tags:
  - WSL
  - Ubuntu
  - Linux
  - PowerShell
categories: Linux
description: 在 Windows 下通过 wsl 使用 Linux 子系统（Ubuntu 26.04）
comments: false
toc_style_simple: false
top_img: /img/top_img004.jpg
date: 2026-11-14 14:07:22
updated: 2026-11-14 14:07:22
sticky:
cover:
---


本次安装的目标，是在 Windows 中准备一个可用的 Ubuntu 环境。

安装本身并不复杂，过程中更容易混淆的是几个问题：已经有了 WSL，为什么还提示没有发行版？Ubuntu 能不能一开始就装到 D 盘？迁移完成后，为什么 `pwd` 仍然指向 Windows 的桌面？

本文按照这次记录，整理从检查 WSL、安装 Ubuntu、创建用户，到迁移发行版和验证结果的过程。新安装时直接指定 D 盘的方法也一并补充，便于以后重新配置环境时参考。

<!-- more -->

## 安装环境与命令约定

以下版本来自本次安装截图，并不表示读者需要安装完全相同的版本。

| 项目 | 本次记录 |
| --- | --- |
| WSL 程序版本 | `3.0.5.0` |
| WSL Linux 内核 | `6.18.58.1-1` |
| 发行版注册名称 | `Ubuntu-26.04` |
| Ubuntu 系统版本 | `26.04.1 LTS`，代号 `resolute` |
| 发行版运行架构 | WSL 2 |
| Linux 用户 | `vai` |
| 最终存储目录 | `D:\WSL\Ubuntu-26.04` |

文中 `powershell` 代码块在 Windows PowerShell 或 PowerShell 7 中执行，`bash` 代码块在 Ubuntu 中执行。原始安装截图中的部分命令是在 CMD 中执行的；本文将 Windows 侧命令统一整理为 PowerShell 写法。

## WSL 环境检查与准备

WSL 是 Windows 提供的 Linux 运行环境，Ubuntu 是运行在这个环境中的 Linux 发行版。两者分开安装、分开管理：WSL 负责内核和运行支持，Ubuntu 提供自己的用户空间，包括 Shell、软件包管理器、用户及系统配置。

WSL 2 使用真实的 Linux 内核，运行在由 WSL 管理的轻量虚拟机中，因此也依赖硬件虚拟化支持。它不需要像普通虚拟机那样由用户手动创建和管理整套虚拟硬件。架构说明见 [Microsoft：比较 WSL 版本](https://learn.microsoft.com/en-us/windows/wsl/compare-versions)。

安装前，在 Windows 终端检查当前状态：

```powershell
wsl --status
wsl --version
wsl --list --verbose
```

这三个命令关注的内容不同：

| 命令 | 主要查看内容 |
| --- | --- |
| `wsl --status` | 默认运行架构、默认发行版等配置概况 |
| `wsl --version` | WSL 程序及内核等组件的版本 |
| `wsl --list --verbose` | 已安装发行版、运行状态，以及各自使用 WSL 1 还是 WSL 2 |

本次检查时，WSL 已经可用，默认运行架构为 `2`，但还没有安装发行版。

![安装前检查：WSL 程序已经安装，但尚无 Linux 发行版](wsl-ubuntu-26-04/2026-11-14-13-10-07.png)

这里的 `WSL 版本：3.0.5.0` 是程序版本，默认值 `2` 指的是 WSL 2 运行架构，两者不是同一套版本编号。后面 `wsl -l -v` 输出中的 `VERSION` 列，也表示运行架构。

如果电脑尚未安装 WSL，可以在管理员 PowerShell 中先安装运行环境：

```powershell
wsl --install --no-distribution
```

`--no-distribution` 表示这一步暂不安装 Linux 发行版，方便下一步明确选择版本和存储位置。按提示完成必要的重启；硬件虚拟化也需要处于启用状态。本文后续从“WSL 已可用”继续，初次安装条件可参考 [Microsoft：安装 WSL](https://learn.microsoft.com/en-us/windows/wsl/install) 和 [Ubuntu：在 WSL 2 上安装 Ubuntu](https://ubuntu.com/wsl/docs/stable/howto/install-ubuntu-wsl2/)。

## Ubuntu 26.04 安装

### 版本选择依据

本次是在 2026 年 11 月新建 WSL 开发环境，选择 Ubuntu 26.04 LTS，主要考虑维护周期和安装便利性：

- **最新的 LTS 版本**：截至本次安装，26.04 是 Ubuntu 最新的长期支持版本。对于准备持续使用的开发环境，选择 LTS 可以减少为跟随短期版本而频繁升级系统的需求。
- **已经发布首个维护版本**：26.04.1 于 2026 年 8 月发布，整合了此前的安全更新和重要缺陷修复，更新后的安装介质也减少了安装后需要补充下载的更新。具体内容见 [Ubuntu 26.04.1 发布公告](https://lists.ubuntu.com/archives/ubuntu-announce/2026-August/000326.html)。本次安装后检查到的系统版本正是 `26.04.1 LTS`。
- **标准维护周期较长**：按照 Ubuntu 官方的[版本生命周期](https://ubuntu.com/about/release-cycle)，26.04 LTS 的标准安全维护期至 2031 年 5 月，适合长期保留和维护的开发环境。
- **提供官方 WSL 镜像**：[Ubuntu 的 WSL 下载页](https://ubuntu.com/download/wsl)提供 26.04.1 LTS 的专用镜像，本次在线发行版列表也包含 `Ubuntu-26.04`，可以直接通过 WSL 命令安装，无须使用桌面版 ISO 搭建完整虚拟机。

这个选择针对全新环境。如果需要复现已有项目，仍应优先匹配项目要求的发行版和依赖版本。

### 发行版列表查询

在 PowerShell 中执行：

```powershell
wsl --list --online
```

![在线发行版列表：Ubuntu-26.04 对应 Ubuntu 26.04 LTS](wsl-ubuntu-26-04/2026-11-14-13-10-30.png)

安装时使用 `NAME` 列中的名称。本次选择的是 `Ubuntu-26.04`：

```powershell
wsl --install -d Ubuntu-26.04
```

该命令会下载、安装并启动发行版，随后进入用户初始化。在线列表会变化，实际安装时应以本机查询结果为准。`Ubuntu-26.04` 是 WSL 中用于选择该发行版的名称，系统内部具体的小版本可以在安装后检查。

安装过程中还出现了 WSL 欢迎页，集中介绍跨系统文件访问、GUI 应用、GPU 加速，以及与 Docker Desktop、VS Code 等工具的集成功能。可以从这里了解 WSL 的能力，Ubuntu 的用户初始化仍在终端中继续完成。

![WSL 欢迎页：介绍跨系统文件访问、GUI 应用及开发工具集成等功能](wsl-ubuntu-26-04/2026-11-14-13-21-47.png)

### 安装位置指定

本次实际操作是先按默认位置安装，再迁移到 D 盘。如果重新安装一个全新环境，可以在确认 `wsl --help` 包含 `--location` 后，直接执行下面的替代命令：

```powershell
New-Item -ItemType Directory -Force -Path 'D:\WSL'
wsl --install -d Ubuntu-26.04 --location 'D:\WSL\Ubuntu-26.04'
```

这里指定的是 Ubuntu 发行版的安装目录。`--location` 的含义见 [Microsoft：WSL 基本命令](https://learn.microsoft.com/en-us/windows/wsl/basic-commands)。

上面的命令用于首次安装；如果同名发行版已经安装，应使用后文的迁移方法。指定发行版目录也不意味着 WSL 的 Windows 组件、临时文件和所有相关数据都改为存放在 D 盘。

## 用户初始化与系统验证

首次启动时，Ubuntu 会要求创建默认 Linux 用户。本次使用的用户名是 `vai`。它和 Windows 用户名恰好相同，但仍是两套独立的用户账户。

```text
Create a default Unix user account: vai
New password:
Retype new password:
```

输入 Linux 密码时，终端不会显示字符或星号，这是正常行为。创建的普通用户可以通过 `sudo` 执行管理命令，日常操作继续使用普通用户即可。用户与密码的机制见 [Microsoft：设置 WSL 开发环境](https://learn.microsoft.com/en-us/windows/wsl/setup/environment)。

### 密码不一致的处理

本次第一次设置密码时，两次输入不一致，终端提示：

```text
Sorry, passwords do not match.
passwd: Authentication token manipulation error
passwd: password unchanged
```

随后安装程序给出了 `Try again? [y/N]`。输入 `y` 并重新输入两次相同密码后，出现了 `passwd: password updated successfully`，初始化得以继续。

![首次初始化：密码输入不一致后重试，最终设置成功](wsl-ubuntu-26-04/2026-11-14-13-21-31.png)

在这次记录中，前面的 `passwords do not match` 明确指出了原因。但 `Authentication token manipulation error` 本身并不只代表密码不一致；如果没有相同的上下文，应结合前后输出排查，不能仅凭这一行判断故障原因。

### 用户与系统版本检查

进入 Ubuntu 后执行：

```bash
whoami
lsb_release -a
pwd
```

本次 `whoami` 返回 `vai`，`lsb_release -a` 显示 `Ubuntu 26.04.1 LTS`。`No LSB modules are available.` 这一行也出现在截图中，后面仍正常列出了发行版信息，无须将其理解为安装失败。

![安装后检查：当前用户为 vai，系统为 Ubuntu 26.04.1 LTS](wsl-ubuntu-26-04/2026-11-14-13-37-26.png)

此时 `pwd` 返回 `/mnt/c/Users/vai`。先记住它只是当前所在目录，后面会说明它和安装位置的关系。

## 发行版存储结构与路径查询

WSL 2 通常把每个发行版的 Linux 文件系统保存在一个虚拟磁盘文件 `ext4.vhdx` 中。Ubuntu 内看到的 `/`、`/etc`、`/home` 等目录，属于这个 Linux 文件系统；Windows 侧则负责保存承载它的虚拟磁盘文件。

因此，迁移发行版时，Windows 侧虚拟磁盘的存储路径会改变，但 Linux 内部的 `/home/vai` 等路径可以保持原样。这个存储模型见 [Microsoft：管理 WSL 磁盘空间](https://learn.microsoft.com/en-us/windows/wsl/disk-space)。

为了确认当前发行版的位置，可以在 PowerShell 中只读查询 WSL 的注册信息：

```powershell
Get-ChildItem 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Lxss' |
ForEach-Object {
    $distro = Get-ItemProperty -LiteralPath $_.PSPath
    if ($distro.DistributionName -eq 'Ubuntu-26.04') {
        [PSCustomObject]@{
            Distribution = $distro.DistributionName
            BasePath     = $distro.BasePath
            VirtualDisk  = Join-Path $distro.BasePath 'ext4.vhdx'
        }
    }
}
```

这里按 `DistributionName` 找到目标发行版，`BasePath` 是它在 Windows 上的存储目录，`VirtualDisk` 则将该目录和虚拟磁盘文件名拼接起来。该查询仅展示路径，不修改注册表。

本次迁移前的位置如下：

![迁移前查询：Ubuntu 的虚拟磁盘位于 C 盘用户目录下](wsl-ubuntu-26-04/2026-11-14-13-52-02.png)

本机路径位于 `C:\Users\vai\AppData\Local\wsl\{GUID}` 下。不同安装方式可能使用不同位置，例如部分安装会位于 `AppData\Local\Packages` 中，不能直接照抄别人机器上的完整路径，应查询自己的 `BasePath`。

## 发行版迁移与验证

### 迁移参数检查

在 PowerShell 中查看帮助：

```powershell
wsl --help
```

本次 WSL `3.0.5.0` 的帮助包含以下选项：

```text
--manage <Distro> <Options...>
    更改发行版特定选项。

    --move <Location>
        将分发移到新位置。
```

`--manage --move` 已出现在 [WSL 2.3.11 的官方发布说明](https://github.com/microsoft/WSL/releases/tag/2.3.11) 中。实际使用时仍应先看本机帮助，避免将其他子命令的版本要求套用到 `--move` 上。

如果没有这个选项，可以先通过 `wsl --update` 更新，再查看帮助。旧环境还可以使用导出、导入方式迁移，但本次直接使用内置移动功能，不需要注销并重建发行版。`wsl --unregister` 会删除目标发行版的数据，不应把它当作移动前的常规步骤。

### 迁移操作

先退出 Ubuntu 中正在运行的任务，关闭连接该发行版的终端和编辑器会话。若已有重要数据，应先做好备份。目标盘需要留有足够空间，本次使用 D 盘上的新目录。

在 PowerShell 中执行：

```powershell
wsl --shutdown
New-Item -ItemType Directory -Force -Path 'D:\WSL'
wsl --manage Ubuntu-26.04 --move 'D:\WSL\Ubuntu-26.04'
```

`wsl --shutdown` 会停止所有正在运行的 WSL 发行版及 WSL 2 虚拟机，其他依赖 WSL 的任务也会受影响。这里提前创建父目录 `D:\WSL`，让迁移命令处理新的目标子目录；不要将目标指向已有其他数据的目录。

本次命令返回“操作成功完成。”：

![执行内置迁移命令，将 Ubuntu-26.04 移动到 D 盘](wsl-ubuntu-26-04/2026-11-14-13-59-31.png)

移动应交给 WSL 完成，不要在资源管理器中自行拖动正在使用的 `ext4.vhdx`，也不要用手动修改注册表代替迁移命令。

### 迁移结果验证

在 PowerShell 中检查发行版，并重新运行上一节查询 `BasePath` 的脚本：

```powershell
wsl -l -v
```

本次查询确认，发行版仍为 `Ubuntu-26.04`，运行架构为 `2`，`BasePath` 已变为：

```text
D:\WSL\Ubuntu-26.04
```

然后启动 Ubuntu：

```powershell
wsl -d Ubuntu-26.04
```

在 Ubuntu 内确认用户和 PID 1：

```bash
whoami
ps -p 1 -o comm=
```

本次分别返回 `vai` 和 `systemd`：

![迁移后验证：BasePath 已指向 D 盘，用户和 systemd 均保持可用](wsl-ubuntu-26-04/2026-11-14-14-00-55.png)

`systemd` 是 Linux 的初始化系统和服务管理器，作为 PID 1 运行。这个检查确认了本次环境已经以 systemd 启动，不代表所有服务都没有错误；如需排查具体服务，还要检查对应的服务状态。WSL 对 systemd 的支持及启用方法见 [Microsoft：使用 systemd 管理 Linux 服务](https://learn.microsoft.com/en-us/windows/wsl/systemd)。

## Windows 路径映射与工作目录

迁移后的截图中，PowerShell 当前目录是：

```text
C:\Users\vai\Desktop
```

从这里执行 `wsl -d Ubuntu-26.04`，Ubuntu 中的 `pwd` 返回：

```text
/mnt/c/Users/vai/Desktop
```

这是因为从 Windows 终端启动 WSL 时，在没有显式指定其他工作目录、且路径能够转换的情况下，WSL 会沿用调用方的当前目录。默认挂载配置下，Windows 的 C 盘通过 `/mnt/c` 访问，因此桌面路径会转换为上面的 Linux 路径。Windows 与 Linux 命令之间的工作目录行为可参考 [Microsoft：跨文件系统工作](https://learn.microsoft.com/en-us/windows/wsl/filesystems)。

`pwd` 回答的是“当前 Shell 在哪个目录”，`BasePath` 回答的是“发行版数据在 Windows 哪里保存”。二者可以同时指向不同的盘。

| 路径 | 含义 |
| --- | --- |
| `D:\WSL\Ubuntu-26.04\ext4.vhdx` | Windows 侧保存 Ubuntu Linux 文件系统的虚拟磁盘 |
| `/home/vai` | Linux 用户的根目录，属于 Ubuntu 的文件系统 |
| `/mnt/c/Users/vai/Desktop` | 通过挂载访问的 Windows 桌面 |
| `/mnt/d` | 默认配置下，在 Linux 中访问 Windows D 盘的入口 |

特别是，`/home/vai` 不会因为虚拟磁盘移到 D 盘就改名为 `/mnt/d/home/vai`。前者是虚拟磁盘内部的 Linux 路径，`/mnt/d` 则是另一条访问 Windows 文件系统的路径。

### 根目录切换

已经进入 Ubuntu 时，执行：

```bash
cd ~
pwd
```

`~` 表示当前 Linux 用户的根目录，本次为 `/home/vai`。

![在 Ubuntu 中执行 cd ~，从 Windows 挂载目录回到 Linux 根目录](wsl-ubuntu-26-04/2026-11-14-13-41-18.png)

如果希望从 PowerShell 启动时就进入根目录，可以显式指定：

```powershell
wsl -d Ubuntu-26.04 --cd ~
```

这样启动位置就不再取决于当前 PowerShell 所在的目录。

### 项目存储位置选择

如果项目主要由 Ubuntu 内的 Git、编译器或其他 Linux 工具处理，可以在根目录中建立工作目录：

```bash
mkdir -p ~/projects
cd ~/projects
```

这样项目文件位于 Linux 文件系统中；在本次迁移后的布局下，它们由 D 盘上的虚拟磁盘承载。主要使用 Windows 工具处理的项目，则可以继续放在 Windows 文件系统中。微软的[文件存储与性能建议](https://learn.microsoft.com/en-us/windows/wsl/filesystems#file-storage-and-performance-across-file-systems)是让文件尽量靠近实际使用它们的工具，以减少跨文件系统访问的开销。

需要从 Windows 查看这些 Linux 文件时，可以在资源管理器地址栏输入：

```text
\\wsl$\Ubuntu-26.04\home\vai
```

这个入口由 WSL 提供文件访问，不需要直接操作虚拟磁盘文件。

## 软件更新与常用命令

完成安装和迁移后，可以在 Ubuntu 中按需更新软件包。下面是后续维护建议，不是本次截图中已经执行的步骤：

```bash
sudo apt update
sudo apt upgrade
```

`apt update` 刷新软件包索引，`apt upgrade` 根据索引升级已安装软件包，执行前可以查看它给出的变更列表。Windows 侧的 `wsl --update` 更新的是 WSL 本身，不能替代 Ubuntu 内的软件包更新。

| 执行环境 | 命令 | 用途 |
| --- | --- | --- |
| PowerShell | `wsl -l -v` | 查看已安装发行版及运行架构 |
| PowerShell | `wsl -d Ubuntu-26.04 --cd ~` | 启动指定发行版并进入根目录 |
| PowerShell | `wsl --set-default Ubuntu-26.04` | 将其设为默认发行版，按需执行 |
| PowerShell | `wsl --terminate Ubuntu-26.04` | 停止指定发行版 |
| PowerShell | `wsl --shutdown` | 停止全部 WSL 发行版及 WSL 2 虚拟机 |
| Ubuntu | `exit` | 退出当前 Shell，会话退出不等于整个发行版立即停止 |

本次安装最终确认了三个独立的结果：Ubuntu 运行在 WSL 2 上，发行版的存储目录已迁移到 D 盘，Linux 用户 `vai` 和 systemd 仍可正常启动。以后判断文件“在哪里”时，分别查看 Windows 侧的 `BasePath` 与 Linux 内的当前路径，就能避免把存储位置、盘符挂载和工作目录混在一起。
