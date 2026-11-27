---
title: WSL 2 下 Ubuntu 26.04 安装 Docker Engine 与权限配置
tags:
  - docker
  - WSL
  - Ubuntu
  - Linux
categories: docker
description: 在 WSL 2 的 Ubuntu 26.04 中通过官方 APT 仓库安装 Docker Engine。
comments: false
toc_style_simple: false
top_img: /img/top_img003.jpg
date: 2026-11-16 23:06:23
updated: 2026-11-21 14:26:57
sticky:
cover:
---


Ubuntu 的 WSL 环境准备好以后，接下来安装 Docker。这次采用的方式是在 Ubuntu 内直接安装 Docker Engine，通过 Linux 命令行管理容器，不依赖 Docker Desktop。

<!-- more -->

## 安装环境与方案



| 项目 | 本次环境或截图结果 |
| --- | --- |
| Linux 运行环境 | WSL 2 |
| WSL 发行版名称 | `Ubuntu-26.04` |
| Ubuntu | `26.04.1 LTS`，代号 `resolute`，沿用此前的安装环境 |
| 服务管理器 | systemd |
| Docker CLI 与 Engine | 均为 `29.10.0` |
| Docker Compose | `v5.7.1` |
| Docker 客户端与服务端架构 | `linux/amd64` |
| 当前 Linux 用户 | `vai` |

文中的 `powershell` 代码块在 Windows PowerShell 中执行，`bash` 代码块在 Ubuntu 中执行。安装命令面向已经可用的 Ubuntu WSL 2 环境，不包括首次安装 WSL 的过程。

### Docker Engine 与 Docker Desktop 的关系

Docker 使用客户端与服务端分离的架构。终端里的 `docker` 是客户端，负责发送请求；后台的 `dockerd` 是守护进程，负责管理镜像、容器、网络和数据卷。能运行 `docker --version`，只说明客户端存在，还不能证明后台服务可用。架构说明见 [Docker 概览](https://docs.docker.com/get-started/docker-overview/)。

Docker Desktop 把引擎、客户端和桌面管理功能等整合在一起，也能向 WSL 发行版提供 Docker 访问能力。本次则由 Ubuntu 自己安装并运行引擎，服务启停、升级和故障排查都在 Ubuntu 内完成。

如果该发行版已经启用了 Docker Desktop 的 WSL 集成，应先明确要使用哪套环境。直接安装的 Engine 与 Desktop 提供的环境可能发生冲突，不宜把两套安装步骤混用；相关说明见 [Docker Desktop 的 WSL 2 后端文档](https://docs.docker.com/desktop/features/wsl/)。

本文后续针对 Ubuntu 内的本地引擎，其默认通信路径可以表示为：

{% mermaid %}
flowchart TD
    A[Ubuntu 终端中的 docker 客户端] -->|发送 API 请求| B[Unix Socket：/var/run/docker.sock]
    B --> C[dockerd 守护进程]
    C --> D[通过容器运行时创建和运行容器]
    E[systemd] -->|管理服务启停| C
{% endmermaid %}

这条路径也给出了后面排查的方向：客户端是否存在、服务是否运行、用户是否有权访问 Socket，是三个不同的问题。

## 检查 WSL 2 与 systemd

在 Windows PowerShell 中查看发行版：

```powershell
wsl --list --verbose
wsl -d Ubuntu-26.04 --cd ~
```

确认目标发行版的 `VERSION` 列为 `2`。这里的 `Ubuntu-26.04` 是本机注册名称，其他环境应替换成列表中的实际名称。

进入 Ubuntu 后查看系统信息和 PID 1：

```bash
cat /etc/os-release
ps -p 1 -o comm=
```

后续使用 `systemctl` 管理 Docker，因此应确认第二条命令返回 `systemd`。本次环境已在此前安装 Ubuntu 时确认启用，无须重复配置。

如果没有启用，在支持 systemd 的 WSL 版本中编辑 Ubuntu 内的 `/etc/wsl.conf`，将下面的配置合并到文件中；已有 `[boot]` 段时直接修改对应字段，不要覆盖其他配置：

```ini
[boot]
systemd=true
```

保存后，先结束 WSL 中正在运行的任务，再在 PowerShell 中执行：

```powershell
wsl --shutdown
wsl -d Ubuntu-26.04 --cd ~
```

`wsl --shutdown` 会停止所有正在运行的 WSL 发行版及 WSL 2 虚拟机。重新进入 Ubuntu 后，再检查 PID 1。WSL 版本与依赖要求见 [Microsoft：在 WSL 中使用 systemd](https://learn.microsoft.com/en-us/windows/wsl/systemd)。

## 配置 Docker 官方 APT 仓库

### 检查已有的 Docker 相关组件

正式安装前，先查看 Ubuntu 中是否已经安装 Docker 或相关容器组件，避免重复安装，或混用不同来源的软件包。

本次实际执行的命令是：

```bash
dpkg -l | grep -E 'docker|containerd|runc|podman' || true
```

`dpkg -l` 列出软件包数据库中的记录，`|` 将输出交给 `grep`，再由 `grep -E` 筛选包含 `docker`、`containerd`、`runc` 或 `podman` 关键词的行。整条命令只查询，不会安装或卸载软件。

`grep` 没有找到匹配行时会返回非零退出状态，末尾的 `|| true` 让整条命令仍以成功状态结束。因此，是否存在相关组件要看实际输出，不能只看命令是否执行结束。

本次安装前执行后没有任何匹配输出，终端直接回到了命令提示符，说明当时没有查到这些关键词对应的软件包记录，因此继续配置官方软件源并安装。

如果查询有输出，需要结合包名和行首状态判断：`ii` 表示已经安装，`rc` 表示软件包已经卸载但仍有配置文件残留。有匹配记录不等于一定存在冲突；例如安装本文的官方版本后，再执行同一条命令，就应能看到 `docker-ce`、`docker-ce-cli`、`containerd.io` 及相关插件的记录，这是正常结果。

如果安装前已查到 `docker.io`、单独安装的 `containerd`、`runc` 等组件，应先确认它们是否正在使用，再按照 [Docker 官方文档](https://docs.docker.com/engine/install/ubuntu/#uninstall-old-versions)处理冲突；如果已经使用官方 Docker，则先确认现有安装状态，不必重新执行整套安装流程。

### 准备密钥与仓库配置

下面补齐官方 APT 仓库的配置步骤。适用于尚未添加该仓库的环境；已有配置时先检查 `/etc/apt/sources.list.d/`，避免同时保留指向同一仓库的重复条目。

```bash
sudo apt update
sudo apt install ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
  -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
```

接着创建 Deb822 格式的软件源文件：

```bash
sudo tee /etc/apt/sources.list.d/docker.sources > /dev/null <<EOF
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF

sudo apt update
```

`Suites` 从系统信息中读取发行版代号，本次对应 `resolute`；`Architectures` 自动读取 Debian 软件包架构，本次为 `amd64`。`Signed-By` 将该源的签名校验限定到指定密钥文件。密钥用于验证软件源元数据的可信性，并不是登录 Docker Hub 的凭据。

截至本次整理，官方安装文档已列出 Ubuntu 26.04 LTS。换用其他版本时，应重新确认支持范围，不要为绕过仓库错误而随意填写其他 Ubuntu 版本的代号。

### 确认候选版本与来源

```bash
apt-cache policy docker-ce
```

本次安装前的输出中包含：

```text
Installed: (none)
Candidate: 5:29.10.0-1~ubuntu.26.04~resolute
```

![安装前查询 docker-ce：候选版本为 29.10.0，软件来源为 Docker 官方的 resolute 仓库](wsl-ubuntu-26-04-docker/2026-11-16-22-10-50.png)

`Installed: (none)` 表示尚未安装这个包；`Candidate` 表示 APT 当前选出的候选版本。截图下方列出了 `download.docker.com`、`resolute/stable` 和 `amd64`，可以同时确认仓库、发行版与架构是否符合预期。

候选版本出现，只证明 APT 已经找到了可安装的软件包，服务是否可用仍要在安装后验证。如果显示 `Candidate: (none)`，应先检查前一次 `apt update` 的错误、仓库地址和发行版代号。

## 安装 Engine、Buildx 与 Compose

在 Ubuntu 中执行：

```bash
sudo apt install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```

这条命令安装的组件各有职责：

| 软件包 | 作用 |
| --- | --- |
| `docker-ce` | Docker Engine 的服务端组件 |
| `docker-ce-cli` | `docker` 命令行客户端 |
| `containerd.io` | 提供 containerd、runc 等容器运行时组件 |
| `docker-buildx-plugin` | 提供 `docker buildx` 镜像构建能力 |
| `docker-compose-plugin` | 提供 `docker compose` 多容器应用管理能力 |

APT 下载时会显示百分比、包名和下载大小，终端也可能用颜色突出显示进度。判断安装是否成功应看实际错误与最终结果，不能仅凭黄色文字，或“已经回到命令提示符”就作结论。安装结束后还要继续检查服务和容器运行情况。

本文不固定安装版本，实际版本由当时的仓库索引决定。需要严格复现版本时，应另行列出可用版本并明确选择，而不是把截图里的版本号当成永久有效的安装目标。

## 启动 Docker 并运行 hello-world

### 启动服务

```bash
sudo systemctl enable --now docker
systemctl is-active docker
```

`enable` 设置服务随 Ubuntu 内的 systemd 启动，`--now` 同时立即启动服务。本次第二条命令返回：

```text
active
```

这里的自动启动以 WSL 发行版启动为前提，不等于 Windows 开机后会自动启动这个发行版。systemd 服务也不能作为让 WSL 永久运行的保证，生命周期说明见 [Microsoft 的 systemd 文档](https://learn.microsoft.com/en-us/windows/wsl/systemd)。

### 先使用 sudo 验证基础功能

```bash
sudo docker run hello-world
```

本次首次运行时，本地还没有测试镜像，终端先提示：

```text
Unable to find image 'hello-world:latest' locally
```

接着下载镜像，并输出：

```text
Hello from Docker!
```

![Docker 服务为 active，使用 sudo 成功下载并运行 hello-world](wsl-ubuntu-26-04-docker/2026-11-16-22-54-24.png)

“本地找不到镜像”是后续自动拉取的原因，结合这里的完整输出看，并不是运行失败。这个命令完成了一条基本链路：客户端联系守护进程，守护进程从 Docker Hub 拉取缺失的镜像，创建容器、执行其中的程序，再把输出送回终端。

镜像是创建容器的模板，容器是基于镜像创建的运行实例。`hello-world` 的程序只负责输出说明，完成后就退出，不会持续运行在后台。它验证了当次镜像下载和基本容器运行能力，并未覆盖端口映射、数据持久化或实际业务服务的可用性。

先使用 `sudo` 验证，是为了把引擎与运行时问题和普通用户的 Socket 访问权限问题分开。如果这一步已经成功，下一步去掉 `sudo` 后报权限错误，就应优先检查用户组，而不是重装引擎。

## 配置免 sudo 使用 Docker

### 将用户加入 docker 组

本文安装的 Docker Engine 默认以 `root` 身份运行，通过 Unix Socket 接收本地请求。Socket 通常由 `root` 拥有，并允许 `docker` 组访问。

先查看用户组是否存在：

```bash
getent group docker
```

本次输出为：

```text
docker:x:986:
```

这说明组已经存在，末尾尚未列出附加成员。`986` 是本机的组 ID，其他机器不需要与它一致。如果查询没有结果，再创建：

```bash
sudo groupadd docker
```

在自己的普通用户会话中执行：

```bash
sudo usermod -aG docker "$USER"
```

`-G docker` 指定附加组，`-a` 表示追加，避免替换用户原有的附加组。`$USER` 在本次会话中为 `vai`；如果当前以 `root` 登录，应明确填写需要授权的普通用户名。

加入 `docker` 组会授予控制 rootful 守护进程的能力，具有 root 级别权限，因此只应授权可信账户。这只是让客户端免写 `sudo`，并没有把守护进程切换为普通用户运行的 Rootless 模式。权限含义见 [Docker：Linux 安装后配置](https://docs.docker.com/engine/install/linux-postinstall/)。

### 重启前：当前终端的权限尚未更新

执行 `usermod` 加入 `docker` 组后，需要重新登录，让新的用户组权限生效。本次通过重启 WSL 完成这一步；也可以使用下面的命令，启动一个具有 `docker` 组权限的新 Shell：

```bash
newgrp docker
```

但这次环境返回：

```text
Command 'newgrp' not found, but can be installed with:
sudo apt install util-linux-extra
```

此时还没有重启 WSL，`newgrp` 也没有执行成功，当前终端仍在使用加入用户组之前的权限。在这个终端里再次执行：

```bash
docker run hello-world
```

因此仍然报错：

```text
permission denied while trying to connect to the docker API at unix:///var/run/docker.sock
```

![usermod 执行后，newgrp 不存在，原会话仍无法访问 Docker Socket](wsl-ubuntu-26-04-docker/2026-11-16-22-59-51.png)

原因是 `usermod` 修改了用户组配置，却不会让已经打开的终端自动获得新权限。前面带 `sudo` 的测试已经成功，这里需要做的是重启 WSL、重新进入 Ubuntu，让当前用户获得 `docker` 组权限。

### 本次处理：重新启动 WSL 会话

这次没有为了 `newgrp` 额外安装软件，而是结束 WSL 后重新进入 Ubuntu，让用户组信息在新会话中加载。

先保存 WSL 中正在进行的工作，再回到 Windows PowerShell：

```powershell
wsl --shutdown
wsl -d Ubuntu-26.04 --cd ~
```

如果只需要停止目标发行版，也可以用 `wsl --terminate Ubuntu-26.04` 替代 `wsl --shutdown`，减少对其他发行版的影响。这两种停止操作都会中断目标环境内正在运行的任务。

重新进入 Ubuntu 后执行：

```bash
id -nG
docker run hello-world
```

本次组列表已经包含 `docker`：

```text
vai adm cdrom sudo dip plugdev users docker
```

随后不加 `sudo` 的 `hello-world` 也正常输出。

![重新进入 Ubuntu 后，当前会话已包含 docker 组，并能免 sudo 运行 hello-world](wsl-ubuntu-26-04-docker/2026-11-16-22-59-03.png)

这一步同时确认了新会话的组权限和 Docker 的可用性。如果用户组仍未出现，检查 `whoami` 是否为刚才加入组的用户，以及是否真正结束并重新建立了该用户会话。

## 检查版本与容器状态

完成权限配置后，在 Ubuntu 中运行：

```bash
docker version
docker compose version
docker ps -a
```

![最终验证：Docker 客户端和服务端均为 29.10.0，Compose 为 v5.7.1，两个测试容器正常退出](wsl-ubuntu-26-04-docker/2026-11-16-23-01-18.png)

`docker version` 同时列出 `Client` 和 `Server`。本次两者均为 `29.10.0`，架构均为 `linux/amd64`，Context 为 `default`。相比只查看客户端版本的 `docker --version`，这能进一步确认客户端可以取得服务端信息。命令区别见 [docker version 文档](https://docs.docker.com/reference/cli/docker/version/)。

本次 `docker compose version` 返回 `Docker Compose version v5.7.1`。这里使用的是带空格的 `docker compose` 插件命令；软件包名称与调用方式不应被误当成固定的大版本号，实际版本以输出为准。它确认插件已可调用，但不等于已经验证过一个多服务 Compose 项目。

`docker ps` 默认只显示正在运行的容器，`docker ps -a` 则包括已经退出的容器。本次最后一张截图里有两个 `hello-world` 容器，状态均为 `Exited (0)`：程序已正常执行结束，退出码为 `0`。这是前面两次成功运行各自创建的容器，并不是两个后台服务。选项说明见 [docker container ls 文档](https://docs.docker.com/reference/cli/docker/container/ls/)。

安装命令也包含 Buildx 插件，但保留的最终截图没有展示它的版本输出。如需补充检查，可以执行：

```bash
docker buildx version
```

## Docker 启动与访问权限排查

本次的权限问题在重启 WSL 后已经解决。如果按前面的步骤操作后仍然失败，可以根据报错继续检查。下面的命令均在 Ubuntu 内执行，针对本文安装的本地 Docker Engine，属于补充排查方法。

### 仍然提示访问 docker.sock 的权限不足

如果错误仍然是访问 `/var/run/docker.sock` 时的 `permission denied`，先检查当前登录的用户及其组权限：

```bash
whoami
id -nG
```

`whoami` 应返回前面加入 `docker` 组的用户名，本次为 `vai`；`id -nG` 的输出应包含 `docker`。如果用户名不对，需要切回被授权的账户；如果组列表没有 `docker`，则应检查是否给这个账户执行了 `usermod`，以及是否已真正结束旧会话并重新进入 Ubuntu。

如果组列表已经包含 `docker`，再查看 Socket 权限：

```bash
ls -l /var/run/docker.sock
```

在本文的默认配置下，通常应看到属主为 `root`、属组为 `docker`，权限为 `srw-rw----`。其中组权限的 `rw` 允许 `docker` 组成员访问这个通信入口。如果属组或权限与此不同，需要检查是否修改过 Docker 的服务或 Socket 配置。不要通过 `chmod 666` 直接向所有本地用户开放 Docker Socket。组权限的配置依据见 [Docker：Linux 安装后配置](https://docs.docker.com/engine/install/linux-postinstall/)。

### 提示无法连接 Docker 守护进程

如果报错是 `Cannot connect to the Docker daemon`，先查看本地服务是否运行：

```bash
systemctl status docker --no-pager
```

输出中的 `Active: active (running)` 表示服务正在运行；如果是 `inactive`，可以启动服务后重新尝试：

```bash
sudo systemctl start docker
docker version
```

`docker version` 能正常列出 `Server` 部分，才说明客户端已经取得服务端信息。如果服务显示 `failed`，或者启动命令执行失败，应查看 Docker 服务日志：

```bash
sudo journalctl -u docker.service -b -n 100 --no-pager
```

这里的 `-u` 指定 Docker 服务，`-b` 限定为本次 Ubuntu 启动后的日志，`-n 100` 显示最近 100 条记录。结合启动失败时间附近的错误信息查找原因，比反复重启更有帮助。日志查看方法见 [Docker：查看守护进程日志](https://docs.docker.com/engine/daemon/logs/)。如果服务已经运行，仍然无法连接，则还需要核对客户端连接的服务地址，不能仅凭这条报错认定服务没有启动。
