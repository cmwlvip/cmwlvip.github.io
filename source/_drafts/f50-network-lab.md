---
title: 中兴 F50 网络搭建记录：OpenList、Tailscale 与 Mihomo 分流
top_img: /img/top_img003.jpg
date: 2026-11-05 23:32:51
tags:
  - F50
  - OpenList
  - Tailscale
  - Mihomo
  - Windows 11
categories: Tools
description: 从中兴 F50 的原厂管理页和 Windows SMB 共享入手，记录 UFI-TOOLS 高级功能、OpenList 本地存储、Tailscale 远程访问、百度网盘和 Mihomo 分流的搭建与排障。
sticky:
cover:
---

刚开始折腾 F50 时，我从 `http://192.168.0.1/index.html` 进入原厂管理页。新台式机能通过 F50 上网，资源管理器却打不开文件共享。笔记本访问同一个地址没有问题，两台电脑当时都连着 F50 的 Wi-Fi。这个差异把排查重点引向了新台式机。

局域网共享打通后，需求变了：能不能让 F50 自己提供一个网页文件入口，电脑关机了也能用？于是装了 UFI-TOOLS、开启高级功能，再部署 OpenList。后来接上 Tailscale 和百度网盘，又遇到了外网播放与下载路径的问题。最后单独处理的是 F50 上网流量的分流。

<!-- more -->

## F50 原厂管理与文件共享

先让电脑连到 F50 的 Wi-Fi，再打开 `http://192.168.0.1/index.html`。这里是中兴原厂后台，HTTP 地址省略了默认的 80 端口。原厂状态页显示的固件是 `F50_FLYMODEM_ZYV1.0.0B16`。这时还没装 UFI-TOOLS，也没有后面的网页终端和 OpenList 入口。

在原厂后台进入「高级设置 → 路由 → 文件共享」，选「打开」并点击「应用」。这个页面只提供文件共享开关，没有独立的用户名、密码或 SMB 签名设置。然后在 Windows 资源管理器输入 `\\192.168.0.1\F50`。这个地址用的是 SMB；浏览器里的原厂后台能打开，只说明管理页这一条路径可用。

如果连原厂页面也打不开，先用 Windows 的 `ipconfig` 检查电脑是否拿到了 F50 网段的地址。电脑同时连着家里 Wi-Fi、USB 网卡或 VPN 时，也要留意发往 `192.168.0.1` 的连接从哪个接口出去。家里路由器如果用了同一个地址，浏览器可能进到另一台设备的后台。

## Windows SMB 共享排障

### 连得上设备，为什么打不开共享

本次用的是 Windows 11 专业版。资源管理器提示找不到网络路径时，先在 PowerShell 里检查 SMB 端口和共享列表：

```powershell
Test-NetConnection 192.168.0.1 -Port 445
Test-NetConnection 192.168.0.1 -Port 139
net view \\192.168.0.1
```

两次 TCP 测试都经 WLAN 返回 `True`，`net view` 却报系统错误 53。TCP 连通说明当时能到达 F50 的 SMB 端口，共享列表则还要等客户端与服务器建立 SMB 会话。用 `Get-SmbClientConfiguration` 比较两台电脑，能访问的笔记本允许来宾登录，也没有强制签名。台式机当时也允许来宾登录，但仍要求签名。

本次共享名称为 `F50`，记录中的服务器描述为 `Android Samber Server`，连接协商版本为 SMB `3.1.1`。最终可访问时，Windows 客户端显示：

```text
EnableInsecureGuestLogons : True
RequireSecuritySignature : False
```

这里涉及三个不同问题：网络能否到达服务、客户端是否允许来宾认证、双方是否满足签名要求。SMB 签名用于检测消息是否被篡改，与加密文件内容也不是同一件事。

Windows 11 24H2 专业版、企业版和教育版默认要求 SMB 签名；来宾认证又无法提供普通已认证会话的签名保障。因此，不能由“协商到了 SMB 3.1.1”推出“这个来宾共享一定满足强制签名”。这次也没有足够证据认定 F50 的 Samba 实现完全不支持签名。[微软 SMB 签名说明](https://learn.microsoft.com/en-us/windows-server/storage/file-server/smb-signing)与[来宾登录说明](https://learn.microsoft.com/en-us/windows-server/storage/file-server/enable-insecure-guest-logons-smb2-and-smb3)分别解释了这两类限制。

先查询现状，再决定是否需要兼容性调整：

```powershell
Get-SmbClientConfiguration |
    Select-Object EnableInsecureGuestLogons, RequireSecuritySignature
```

### 本次采用的兼容性设置

下面是本次排障涉及的设置，需在管理员 PowerShell 中执行。它们会改变整台 Windows 的 SMB 客户端要求，不只影响 F50；优先方案仍是服务端提供账号认证和签名。只有确认要使用可信网络内的来宾共享时，才考虑这种兼容方式。

```powershell
# 先记录原值，便于之后恢复
Get-SmbClientConfiguration |
    Select-Object EnableInsecureGuestLogons, RequireSecuritySignature

Set-SmbClientConfiguration -EnableInsecureGuestLogons $true
Set-SmbClientConfiguration -RequireSecuritySignature $false
```

现场还出现了三类 PowerShell 错误。参数名前漏掉 `-` 会得到参数绑定错误，命令名和 `-RequireSecuritySignature` 连在一起会被当作另一个命令，未提升权限时则报告拒绝访问（系统错误 5）。用管理员 PowerShell 关闭强制签名后，台式机恢复了访问。`Get-SmbConnection` 显示 `Dialect=3.1.1`、`Signed=False`，之后 `net view` 也成功列出映射到 `Z:` 的共享 `F50`。

图形界面的签名策略位于 `secpol.msc → 本地策略 → 安全选项 → Microsoft 网络客户端：对通信进行数字签名（始终）`。来宾设置是另一项策略：`gpedit.msc → 计算机配置 → 管理模板 → 网络 → Lanman 工作站 → 启用不安全的来宾登录`。

对话中出现过“图形界面已经禁用，查询仍为 True”的情况。排查时应重新读取实际配置，检查策略是否应用、是否被其他策略覆盖，并重新建立 SMB 会话；必要时通过 `gpupdate /force` 和重启复核。当时未做重启复测，也没有逐一回退两个设置来验证各自的影响。

恢复常见安全要求的命令如下；若原值不同，应恢复自己保存的原值：

```powershell
Set-SmbClientConfiguration -EnableInsecureGuestLogons $false
Set-SmbClientConfiguration -RequireSecuritySignature $true
```

不需要为这次 SMB 3.1.1 共享启用 SMB1，也不需要关闭整个 Windows 防火墙。另外，SMB2 及以上不靠 `EnableSecuritySignature` 决定是否要求签名，不应反复切换这个旧参数。[微软对两个签名参数的解释](https://learn.microsoft.com/en-us/windows-server/storage/file-server/smb-signing-overview)给出了具体规则。

### 验证共享会话

打开共享后再查询连接，避免因为尚未建立会话而得到空结果：

```powershell
Get-ChildItem '\\192.168.0.1\F50' | Select-Object Name
Get-SmbConnection |
    Select-Object ServerName, ShareName, Dialect, Signed, Encrypted, UserName
Test-NetConnection 192.168.0.1 -Port 445 -InformationLevel Detailed
```

到这里，Windows 已经能通过 F50 的原厂共享打开文件。只在局域网用资源管理器交换文件，可以停在这一步。后面的改造是为了让 F50 自己运行网页文件服务。

## 安装 UFI-TOOLS 并开启高级功能

F50 的原厂后台负责现有网络和共享设置。要在这台设备上跑 OpenList，还需要能进入设备系统、管理插件和查看服务日志。这次保留了 Android 系统，在它上面安装 UFI-TOOLS。更换为 OpenWrt 适合确实需要其路由功能、且手头型号有明确支持的场景。

### B16 的有线 ADB 受限，先开启无线 ADB

这台 F50 的原厂固件是 B16。按 UFI-TOOLS 作者 MiniKano 在安装教程里的置顶说明，F50 的 B15、B16 和存储版 B08 限制了有线 ADB，直接用依赖 USB ADB 的安装流程可能卡在设备识别。替代路径是先用 `aaadddbbb.exe` 临时打开无线 ADB，让一键安装器通过局域网连到设备。 [MiniKano 安装教程与置顶说明](https://www.bilibili.com/video/BV1qUHpzeEDd/) · [UFI-TOOLS 安装说明](https://github.com/kanoqwq/UFI-TOOLS/blob/http-server-version/User_Doc.md#33-使用-ufi-tools-一键安装器安装)

1. 让电脑连上 F50 的局域网，确认原厂后台 `http://192.168.0.1/index.html` 可打开，并核对固件版本。
2. 在 Windows 运行 `aaadddbbb.exe` 临时打开无线 ADB，再运行 UFI-TOOLS 一键安装器。本次安装终端显示 `connected to 192.168.0.1:5555`，说明安装器经 TCP 连上了 F50 的 ADB。之后用 `adb devices -l` 列出已连接设备，同一地址旁显示 `model:F50`。
3. 安装完成且 Web 服务启动后，打开 `http://192.168.0.1:2333`，按页面提示登录。这是新装的 UFI-TOOLS 后台，本次版本为 `4.1.5`。原厂后台仍从 `/index.html` 进入。

安装过程中确实遇到过 USB 直连网络中断，重装后 UFI-TOOLS 后台恢复可用。MiniKano 建议，打开 ADB 后若 USB 上网消失，可以正常重启 F50。安装或升级后先保持供电，让文件写完。如需重启，从管理界面操作。本次没有确认断电或供电不足是故障原因。

### 开启高级功能与 TTYD

在工具后台打开「高级功能」，点击「添加高级功能」，等待生效后复核状态。本次界面显示「高级功能：已开启」「网络 ADB 状态：正常」，固件标识为 `MU300_ZYV1.0.0B16`。页面提示保持原厂文件共享打开，并提醒有线 ADB 可能影响 USB 网络共享。开启后可以从工具里的 TTYD 入口打开网页终端，默认端口是 `1146`。

![开启高级功能后的 UFI-TOOLS 页面，显示网络 ADB 正常和编辑启动脚本入口](f50-network-lab/ufi-advanced-functions.jpg)

现场照片：安装 UFI-TOOLS 后开启「高级功能」。原厂后台里名称相近的「高级设置」是另一套菜单。

### 用网络 ADB 检查设备

在 Windows PowerShell 中切到 `adb.exe` 所在目录，网络 ADB 已在设备上启用时可以执行以下检查。

```powershell
.\adb.exe connect 192.168.0.1:5555
.\adb.exe devices -l
.\adb.exe shell getprop ro.product.cpu.abi
.\adb.exe shell getprop ro.build.version.release
.\adb.exe shell id
```

本次将 `\adb.exe` 改成带当前目录前缀的 `.\adb.exe` 后，PowerShell 找到了程序，设备列表出现 `product:MU300 model:F50`。网络 ADB 的 `id` 返回 `uid=2000(shell)`，而 TTYD 返回 `uid=0(root)`。后续读取共享配置用网络 ADB，需要 root 的服务部署则在 TTYD 里做。网络调试端口只在可信局域网内使用。

### 通过 TTYD 查看 F50 系统

TTYD 是浏览器里的终端入口。本次打开后立即出现 `Password:`，对应 UFI-TOOLS 的设备口令；输入时不回显字符，不是页面卡住，也不能据此判断密码没有输入。

TTYD 在这台 F50 上提供 root shell，应与网络 ADB 一起限制在可信网络内。

登录后，在 F50 的 shell 中先做只读检查：

```sh
id
getprop ro.build.version.release
getprop ro.product.cpu.abi
getprop ro.product.cpu.abilist64
uname -a
getenforce
ls -l /dev/net/tun /dev/tun
test -c /dev/net/tun && echo "TUN OK" || echo "TUN NOT READY"
ps -A | grep -E 'tailscale|openlist|alist'
ip addr
ip rule
ip route show table all
```

TTYD 的 `uname -m` 显示 `armv8l`，`ro.product.cpu.abilist64` 显示 `arm64-v8a`。前者描述当前命令看到的机器类型，后者列出 Android 支持的 64 位应用 ABI。设备运行 Android 13，静态程序的兼容性仍要实际运行确认。检查中还看到了 Android 的 Connectivity 与 VPN Management 服务。

![TTYD 实测输出，显示 root 身份、ARM64 ABI 和 TUN OK](f50-network-lab/ttyd-root-abi-tun.png)

`ls -l` 显示 `/dev/net/tun` 是符号链接，随后 `test -c /dev/net/tun` 确认其目标是字符设备。这一步确认了设备节点存在，后面的 Tailscale 仍采用用户态网络。

在部署会改动网络的服务前，还应保存 `ip -6 rule`、IPv4/IPv6 路由、防火墙和挂载快照。`iptables-save` 或 `ip6tables-save` 不存在时记录报错，不要为了“修复”检查命令直接清空规则。保留可用的本地管理或调试通道，远程入口断开时才能取消错误的自启配置。

### USB 调试和 USB 上网为什么会互相影响

Windows 的设备管理器曾同时出现 `Remote NDIS based Internet Sharing Device` 和名为 `F50` 的便携设备。前者是 USB 网卡，后者使用 MTP 驱动，可以从资源管理器浏览“内部共享存储空间”。两条路径分别处理网络和文件访问。ADB 又是独立的调试功能。启用哪种 USB 功能会改变 Windows 看到的接口，这也是本次用网络 ADB 排障的原因。

管理页面的 USB 上网协议有“自动”“RNDIS”“CDC-ECM”。这台 Windows 在自动模式下枚举成了 `CDC-ECM`，设备管理器将它列在“其他设备”并报代码 28。手动选回 `RNDIS` 后，Windows 识别出网络适配器，USB 直连上网恢复。这里解决的是 Windows 识别 USB 网卡的问题。安装阶段的 B16 有线 ADB 限制则是靠无线 ADB 绕过的。

## OpenList 本地存储

把 OpenList 装在 Windows 上，再让它去读 F50 的 SMB，共享功能也能做起来，代价是电脑必须一直在线。这次把服务放到 F50 本机：Windows 继续按需用 SMB，手机和电脑则可以通过浏览器看同一批文件。以后接入网盘，也在 OpenList 里加驱动即可。

### 启动插件并打开 OpenList

在 UFI-TOOLS 的插件商店找到本次使用的 `OpenList插件(by+minikano).js`，核对来源后按插件界面安装和启动。插件启动的是 OpenList 自己的 Web 服务，入口是 `http://192.168.0.1:5244`。这里可以按初始化流程登录管理页。若选择手动部署，先按 [OpenList 手动安装文档](https://doc.oplist.org/guide/installation/manual) 核对发行包与设备的兼容性。

首次打开页面时，看到的是 `failed get storage: storage not found; please add a storage first`。既然 OpenList 能返回这条错误，说明 Web 服务已经在响应。下一步是给它添加存储。

### 添加本机存储：先分清三种路径

![存储路径关系：物理目录经 bind mount 形成共享目录，再由 SMB 或 OpenList 对外提供访问](f50-network-lab/02-storage-paths.svg)

OpenList 的挂载名、Android 文件路径和 Windows UNC 地址属于不同命名空间。共享根目录由本机 Samba 配置确认，图中的三个 bind mount 源目录依据 UFI-TOOLS 源码标注。

| 路径 | 所属层次 | 含义 |
| --- | --- | --- |
| `/data/SAMBA_SHARE/机内存储` | F50 文件系统 | 一个真实可访问的目录或挂载点 |
| `/F50-SMB`、`/F50-20G` | OpenList 虚拟目录 | 本次分别用于共享目录视图和内部共享存储视图 |
| `\\192.168.0.1\F50` | Windows SMB | 通过服务器与共享名访问文件 |

1. 进入“管理 → 存储 → 添加”，驱动选“本机存储”。本次用 `/F50-SMB` 作为网页挂载路径，根文件夹是 `/data/SAMBA_SHARE`。另一个挂载 `/F50-20G` 的根文件夹填 `/storage/emulated/0`，用来浏览 Android 内部共享存储。
2. 保存后返回文件列表，确认目录可读，再按需要测试上传、下载和访问权限。

![现场截图：OpenList 中 F50-20G 和 F50-SMB 两个本机存储均处于工作中](f50-network-lab/openlist-local-storages.png)

`/F50-SMB` 网页根目录列出了“SD卡、外部存储、机内存储”。`/F50-20G` 能看到 `Android`、`DCIM`、`Download` 等目录和 UFI-TOOLS 启动脚本，因此将这一较大的目录提供给远程用户前，应为其设置单独的访问范围。

如果只想在网页顶层直接打开“机内存储”，可以另建一个本机存储，例如把挂载路径设为 `/共享文件`，根文件夹填 `/data/SAMBA_SHARE/机内存储`。这会为同一批文件增加一个入口。文件是否能读写仍由该入口的用户权限与底层目录权限决定。

OpenList 的根路径属于运行服务的那台机器。F50 本机运行服务时，不应把 Windows 的 `Z:\` 填成 F50 根目录。实际权限由 OpenList 用户权限、进程身份、文件系统权限和 Android 访问限制共同决定。[本机存储文档](https://doc.oplist.org/guide/drivers/local)说明了根目录的含义。

如果以后使用 Windows 中转方案，映射盘只在相应用户与会话中可见；后台服务看不到资源管理器里的 `Z:` 时，应检查运行身份，必要时使用有权限的 UNC 路径。这个问题不需要通过重新安装 F50 服务解决。

### 同一个共享地址，为什么两台电脑看到的目录不同

本次还遇到主机与笔记本访问同一 UNC 路径，却分别看到“SD卡、机内存储、外部存储”和“OpenList插件.js、共享剪切板.txt”。可能原因包括共享根目录改变后的旧会话、目录缓存、不同认证身份，以及实际走到了不同网卡对应的设备。

要找两份目录列表的来源，可以从共享进程实际使用的路径入手。曾尝试运行 `ksmbd`，终端报找不到该命令。随后用 ADB 查看进程，找到的是 `/system/bin/smbd`。开启高级功能后的 `/data/samba/etc/smb.conf` 里，`[F50]` 的 `path = /data/SAMBA_SHARE`，`internal_storage` 则指向 `/sdcard/DCIM`。

`/proc/mounts` 列出了 `SAMBA_SHARE` 下的 FUSE 挂载。UFI-TOOLS 的脚本还定义了将 `/sdcard/DCIM`、`/mnt/media_rw`、`/storage/sdcard0` 分别绑定到“机内存储、外部存储、SD卡”的逻辑。实际是否插卡、对应目录是否挂上，要以设备当前的挂载表为准。 [UFI-TOOLS Samba 脚本](https://github.com/kanoqwq/UFI-TOOLS/blob/http-server-version/app/src/main/assets/shell/samba_exec.sh)

从 Windows 检查时，把输出交给 PowerShell 的 `Select-String`，可以避开 `adb shell`、`su -c` 和远端 `grep` 多层引号互相影响的问题。本次一条带嵌套引号的命令曾将 `emulated` 当成 PowerShell 命令执行，另一条 `stat -c` 则把格式串里的 `%i` 和 `%n` 变成了独立参数。改用下面的写法后读到了共享配置、挂载表和 `stat` 结果。

```powershell
.\adb.exe shell ps -A | Select-String 'smbd'
.\adb.exe shell cat /data/samba/etc/smb.conf |
    Select-String '^\s*\[', '^\s*path\s*='
.\adb.exe shell cat /proc/mounts | Select-String 'SAMBA_SHARE', 'emulated', 'media_rw'
.\adb.exe shell stat /data/SAMBA_SHARE/机内存储
.\adb.exe shell stat /storage/emulated/0
```

`readlink -f` 对“机内存储”返回该路径本身，这与 bind mount 的行为一致。它和 `/storage/emulated/0` 的设备号相同，但 inode 不同，说明本次查到的是两个不同目录。绑定挂载会提供同一批文件的另一个入口，核对时应结合路径、挂载表和目录内容。空目录则需要区分未挂载和源目录本来为空。

F50 端的后续检查确认了当时的共享目录结构。OpenList 的 `/F50-SMB` 根目录能看到这三个子目录，而 `/F50-SMB/机内存储` 恰好能看到另一台电脑列出的那两个文件。这个对应关系说明两种列表可以来自同一份存储的不同层级。至于两台电脑为什么会在相同 UNC 地址下显示不同层级，仍要比对当时的接口、会话和共享配置，截图不足以定为缓存问题。

### WebDAV 是另一种客户端入口

OpenList 还可通过 `http://192.168.0.1:5244/dav/` 提供 WebDAV。它在 HTTP 基础上增加目录查询、文件上传和管理等能力，支持的客户端可把它作为网络文件入口。账号使用 OpenList 用户，相关 WebDAV 权限也需要在 OpenList 中授予。[OpenList WebDAV 文档](https://doc.oplist.org/guide/advanced/webdav)列出了配置方式。

能够在网页列出文件，不等于 WebDAV 上传、重定向下载和播放都已验证。后端驱动的能力与客户端兼容性仍然决定最终表现。

## 在 F50 上部署 Tailscale

本地文件服务跑起来后，接下来要解决的是手机离开 F50 的 Wi-Fi 怎么访问。访问者只有自己的手机和电脑，选型时比较了 Tailscale、ZeroTier 和 cpolar。

| 方案 | 客户端怎么访问 | 本次取舍 |
| --- | --- | --- |
| Tailscale + Serve | 客户端和 F50 加入同一 tailnet，再用 HTTPS 打开 OpenList | 设备身份和 Web 入口可以一起配置，选用这条路径 |
| ZeroTier | 设备加入同一个虚拟网络，管理员授权后访问 F50 服务 | 同样适合私有组网，网页 HTTPS 入口需要另外安排 |
| cpolar HTTP 隧道 | 通过隧道生成的公网地址访问 OpenList | 客户端浏览器可以直接打开，私用场景需另配入口认证 |

直接用 WireGuard 也可以建立隧道，对端地址和相关网络配置由自己维护。这里用 Tailscale 主要是为了简化设备加入与授权。 [ZeroTier 入网文档](https://docs.zerotier.com/start/) · [cpolar 隧道文档](https://www.cpolar.com/docs) · [Tailscale Serve 文档](https://tailscale.com/docs/features/tailscale-serve)

Tailscale 可能让设备直连，也可能通过 DERP 或其他节点中继。中继仍保留端到端加密，传大文件时则要看实际路径的带宽和延迟。[Tailscale 连接类型说明](https://tailscale.com/docs/reference/connection-types)列出了几种路径。

### 为什么没有直接使用商店里的一键包

最初发现 UFI-TOOLS 有 Tailscale 组网插件，支持获取网页登录链接并管理服务，看起来比在无屏设备上操作 Android APK 更方便。但插件只是安装入口，它还会下载并执行第三方 ZIP，因此继续审查了实际载荷。

被检查的 `rex_Tailscale.zip` 包含：

```text
config.txt
service.sh
tailscale
tailscaled
rdisc6
```

静态检查没有执行包内程序，也没有修改 F50。它发现的主要问题是：

| 检查点 | 具体发现 | 对搭建方式的影响 |
| --- | --- | --- |
| 二进制 | ARM64 Linux 静态程序，标记 `1.94.2`；与同版本官方 ARM64 发布包不一致 | 架构符合，但来源尚不能确认；差异本身也不能证明恶意 |
| 文件权限 | 将程序、配置等设置为 `777`，配置又会被 shell 加载 | 改用受控权限，避免可写配置进入 root 执行链 |
| DNS | 即使 `ACCEPT_DNS=false`，脚本仍复制并 bind mount 整个 `/system/etc`，写入解析器配置 | 不能只看一个开关就认定脚本不会碰系统目录 |
| 路由与转发 | 自动添加 fwmark 策略规则；热点转发链未充分限定接口 | 可能与 Android、RNDIS、其他代理规则冲突 |
| 停止与恢复 | 宽泛匹配进程，部分网络状态没有完整恢复 | 需要只管理自己的实例，并保留恢复依据 |
| 安装与自启 | ZIP 根目录布局与脚本要求不同，依赖外部安装器整理；插件会涉及已有启动脚本 | 不能把“解压完成”当成“正确安装并可安全自启” |

前期也试过安装脚本，Tailscale 没装成功。卸载之前尝试的插件后，改用官方 ARM64 静态包，自己指定启动参数和工作目录。原对话没有定位到那次脚本失败的具体原因。

### 理解 tailscaled、tailscale、socket 和 state

![Tailscale 组件关系：命令行通过本地 socket 管理守护进程，远程 HTTPS 经 Serve 进入 OpenList](f50-network-lab/03-tailscale-serve.svg)

图解：Unix socket 是设备内部的管理通道；Serve 的 HTTPS 入口面向 tailnet 客户端，两者不是同一个端口。

`tailscaled` 是维持连接的后台进程；`tailscale` 是控制它的命令行工具。两者通过本地 Unix socket 通信。自定义了 socket 路径，后续 `up`、`status`、`serve` 等命令也必须指向同一个 socket，否则可能报找不到服务，或者操作到另一个实例。

state 文件保存设备身份和运行配置，不是可以随便删除的临时日志。反复丢弃状态可能导致重新登录或产生新的设备记录。状态文件与配置备份都需要限制访问。[Tailscale CLI 说明](https://tailscale.com/docs/reference/tailscale-cli)介绍了全局 socket 参数；[守护进程源码](https://github.com/tailscale/tailscale/blob/main/cmd/tailscaled/tailscaled.go)可以核对 state 与 socket 的参数定义。

### 先接入一个节点，不急着接管整个局域网

| 能力 | 解决什么问题 | 远程访问本机 OpenList 是否必需 |
| --- | --- | --- |
| F50 作为普通 Tailscale 节点 | 访问 F50 上的服务 | 是 |
| Serve | 为本机 Web 服务提供 tailnet HTTPS 入口 | 本次采用的入口方式 |
| 子网路由 | 访问 F50 后面没有安装 Tailscale 的其他设备 | 否 |
| 出口节点 | 让其他设备把互联网流量经 F50 转发 | 否 |
| 热点客户端转发 | 让未安装 Tailscale 的热点客户端进入相关网络 | 否 |

减少首次部署承担的职责，能避免同时修改转发、NAT、DNS 和默认路由。后续确有访问整个网段或更换上网出口的需求，再分别配置。[子网路由](https://tailscale.com/docs/features/subnet-routers)与[出口节点](https://tailscale.com/docs/features/exit-nodes)是两个不同功能。

### 下载官方 ARM64 静态包，启动用户态网络

开始前先用进程和实际文件路径检查设备上是否已有独立的 `tailscaled`。`pm list packages` 只能查 Android 应用包，找不到 Tailscale APK 并不说明守护进程没有运行。

本次在 F50 的 TTYD root shell 中直接下载官方静态包。终端截图记录了下载、解包和版本检查。这里保留当时的版本和目录，便于对应后续日志。 [Tailscale 官方静态包目录](https://pkgs.tailscale.com/stable/)

```sh
command -v curl
mkdir -p /data/local/tmp/tailscale-test
cd /data/local/tmp/tailscale-test || exit 1
curl -fL -o tailscale.tgz https://pkgs.tailscale.com/stable/tailscale_1.104.5_arm64.tgz
tar -xzf tailscale.tgz
./tailscale_1.104.5_arm64/tailscale version
```

![TTYD 运行 curl、tar 和 tailscale version，终端返回官方 ARM64 包版本 1.104.5](f50-network-lab/tailscale-arm64-version.png)

这张终端截图记录了官方包下载、解压和 `version` 返回 `1.104.5`。启动日志里的 `wgengine.NewUserspaceEngine(tun "userspace-networking")` 则确认了实际运行模式。该模式在 `tailscaled` 内处理隧道流量，适合用 Serve 单独提供本机应用，减少对 F50 系统 TUN 和策略路由的依赖。 [Tailscale 用户态网络说明](https://tailscale.com/docs/concepts/userspace-networking)

下面是在 TTYD 里手动启动 `tailscaled` 的命令，采用后来修复 HTTPS 时的参数。`--state` 指定节点身份文件，`--statedir` 给证书等文件指定工作目录，末尾的 `&` 让 shell 把这次启动的进程放到后台。设备上已有实例时，先核对它使用的 socket 和状态文件。

```sh
cd /data/local/tmp/tailscale-test || exit 1
umask 077
./tailscale_1.104.5_arm64/tailscaled \
  --tun=userspace-networking \
  --statedir=/data/local/tmp/tailscale-test \
  --state=/data/local/tmp/tailscale-test/tailscaled.state \
  --socket=/data/local/tmp/tailscale-test/tailscaled.sock \
  > /data/local/tmp/tailscale-test/tailscaled-restart.log 2>&1 &
```

确认进程启动且 socket 可用后，执行当时截图可核对的入网命令。

```sh
./tailscale_1.104.5_arm64/tailscale \
  --socket=/data/local/tmp/tailscale-test/tailscaled.sock up \
  --hostname=zte-f50 --accept-dns=false --accept-routes=false

./tailscale_1.104.5_arm64/tailscale \
  --socket=/data/local/tmp/tailscale-test/tailscaled.sock status
```

通过返回的授权地址登录。日志曾出现 `http 410: auth path not found`，后续一次 `up` 生成新的授权地址，终端返回 `Success.`，`status` 也列出了 F50 和同一 tailnet 内的其他节点。遇到同样的过期或无效路径提示，可以用当前 `up` 返回的链接重新授权。`--accept-dns=false` 与 `--accept-routes=false` 保留 F50 原有 DNS 配置，并避免接收其他节点通告的子网路由。

如果改用系统 TUN 方案，则需要额外处理 Android 策略路由、权限和防火墙兼容性。`--netfilter-mode=off` 的含义是由自己承担防火墙配置，不是自动获得更安全或更兼容的网络；不要从第三方脚本里抽出几条规则直接套用。[Tailscale netfilter 模式说明](https://tailscale.com/docs/reference/netfilter-modes)给出了这些边界。

### Tailscale 常用命令

这台 F50 使用手动解压的 CLI 和自定义 socket。在 TTYD 里先定义一个 `ts` 函数，后续命令就会指向同一个 `tailscaled` 实例。每次重新打开终端时，需要重新定义这个函数。

```sh
ts() {
  /data/local/tmp/tailscale-test/tailscale_1.104.5_arm64/tailscale \
    --socket=/data/local/tmp/tailscale-test/tailscaled.sock "$@"
}

ts version
ts status
ts ip -4
ts serve status
```

| 命令 | 用途 |
| --- | --- |
| `ts version` | 核对 CLI 的版本，确认运行的是哪一份二进制 |
| `ts status` | 查看本机的连接状态、其他节点和活跃连接的路径 |
| `ts ip -4`、`ts ip -6` | 分别查看本机在 tailnet 内的 IPv4 和 IPv6 地址 |
| `ts ping -c 3 "$peer"` | 测试到另一台节点的 Tailscale 连通性。先把 `peer` 设为对端的 Tailscale IP 或节点名 |
| `ts netcheck` | 检查本机网络的 UDP 可用性和到 DERP 中继的延迟 |
| `ts up` | 连接 tailnet。已完成登录的节点在 `down` 后可以用它重新连接 |
| `ts down` | 断开这个节点的 Tailscale 连接，守护进程和登录状态保留 |
| `ts serve status` | 查看本机的 Serve 地址与转发目标 |
| `ts serve --bg 5244` | 为本机 `5244` 上的 OpenList 配置后台 HTTPS 转发 |

`status` 提示无法连接本地服务时，先用 `ps -A` 确认 `tailscaled` 在运行，再核对 socket 路径。`ping` 的结果可用来观察直连或中继。HTTPS 页面能不能打开，还需要实际访问 Serve 地址。 [Tailscale CLI 文档](https://tailscale.com/docs/reference/tailscale-cli) · [Serve 命令参考](https://tailscale.com/docs/reference/tailscale-cli/serve)

## 通过 Tailscale Serve 提供 HTTPS 入口

先确认 F50 本机能访问 OpenList 的 `127.0.0.1:5244`。局域网地址可访问而回环地址不可访问时，应检查监听地址，不能直接跳到远程排障。

在同一个 TTYD 工作目录运行以下命令。截图中 `serve --bg 5244` 已返回后台运行，`serve status` 显示 `(tailnet only)` 和 `proxy http://127.0.0.1:5244`。

```sh
cd /data/local/tmp/tailscale-test || exit 1
./tailscale_1.104.5_arm64/tailscale \
  --socket=/data/local/tmp/tailscale-test/tailscaled.sock serve --bg 5244

./tailscale_1.104.5_arm64/tailscale \
  --socket=/data/local/tmp/tailscale-test/tailscaled.sock serve status
```

首次启用时，命令给出了 HTTPS 授权页，页面还列出可选的 Funnel。这里只需为 tailnet 内的访问启用 HTTPS。用命令返回的 `*.ts.net` 地址验证即可。 [Tailscale Serve 功能说明](https://tailscale.com/docs/features/tailscale-serve)

Serve 接收 tailnet 内的 HTTPS 请求，终止 TLS，再请求 F50 本机的 HTTP OpenList。`serve --bg` 保存这条反向代理配置。以后 `tailscaled` 使用同一份状态重新运行时，Serve 可以恢复这条配置。让 Android 开机时启动 `tailscaled` 则要另外配置。 [Serve 命令参考](https://tailscale.com/docs/reference/tailscale-cli/serve)

如果远程目录能打开，下载链接却仍指向 `192.168.0.1` 或旧的 HTTP 地址，应检查 OpenList 的站点 URL（`site_url`）与生成链接是否匹配实际 Serve HTTPS 入口，并考虑本地访问是否也需要连接 tailnet。这类问题属于应用生成地址与浏览器访问路径的衔接，不能仅靠重启 Tailscale 解决。

### 443 已连通，为什么 HTTPS 握手仍失败

Windows 当时能将 Serve 域名解析到 F50 的 tailnet IPv4 地址。`Test-NetConnection` 对 443 返回 `True`，接口为 `Tailscale`，但 `curl.exe` 仍报 `SEC_E_INTERNAL_ERROR (0x80090304)`。用 `--noproxy '*'` 和 `--resolve` 固定连接目标后，错误仍出现。这样的组合把排查范围缩小到 TCP 建连之后。

```powershell
$nodeName = Read-Host '输入 Serve 域名'
$nodeIp = Read-Host '输入 F50 的 Tailscale IPv4 地址'
Resolve-DnsName -Name $nodeName -Type A
Test-NetConnection -ComputerName $nodeIp -Port 443
curl.exe --noproxy '*' --resolve "${nodeName}:443:${nodeIp}" `
    -I --max-time 15 "https://${nodeName}/"
```

`--resolve` 只指定这次 curl 连接使用的地址，URL 仍保留原域名，TLS 可以按原名称发送 SNI 并检查证书。对照 F50 的 `tailscaled.log`，同一阶段连续出现 `cert refresh: … no TailscaleVarRoot` 和 `TLS handshake error … no TailscaleVarRoot`。这给出了设备端证书目录缺失的线索，比单独看 Windows 的 Schannel 报错更具体。

回看当时的启动命令，第一次指定了状态文件和 socket，缺少 `--statedir`。这条命令用于对照故障，实际部署时请用「在 F50 上部署 Tailscale」一节里带 `--statedir` 的启动命令。

```sh
./tailscale_1.104.5_arm64/tailscaled \
  --tun=userspace-networking \
  --state=/data/local/tmp/tailscale-test/tailscaled.state \
  --socket=/data/local/tmp/tailscale-test/tailscaled.sock \
  > /data/local/tmp/tailscale-test/tailscaled.log 2>&1 &
```

在 `1.104.5` 的这段 Linux 启动逻辑里，只传绝对 `--state` 路径时，状态文件的父目录名要是 `tailscale` 才会被推导为工作目录。本次父目录叫 `tailscale-test`，所以重启时增加了 `--statedir=/data/local/tmp/tailscale-test`，原状态文件和 socket 路径保持一致。 [Tailscale 1.104.5 守护进程源码](https://github.com/tailscale/tailscale/blob/v1.104.5/cmd/tailscaled/tailscaled.go)

排障时先用 `ps -A | grep '[t]ailscaled'` 确认旧实例的 PID，结束这一实例，再用带 `--statedir` 的命令启动。用 `status` 和 `serve status` 核对节点身份和反代目标，然后用 Serve 域名访问。重启守护进程后，电脑浏览器成功打开页面，其他组网设备也能访问。手机随后关闭 Wi-Fi，通过自己的移动数据进入 OpenList。

### 开机自启留到后续处理

UFI-TOOLS 高级功能页面提供“编辑启动脚本”，文档给出的路径是 `/sdcard/ufi_tools_boot.sh`。OpenList 的 `/F50-20G` 列表中也能看到同名文件。接入新服务时，先备份现有脚本，再添加独立启动脚本的调用，避免影响已配置的 OpenList。Tailscale 程序、状态和证书适合放在持久且权限受控的设备目录中，启动日志保留在同一管理范围内。 [UFI-TOOLS 开机自启说明](https://github.com/kanoqwq/UFI-TOOLS/blob/http-server-version/User_Doc.md)

独立脚本需要处理重复启动、Android 启动时网络尚未就绪、持久化 state、只停止本实例，以及日志大小。程序和脚本通常用 `755`，配置与状态文件按敏感程度限制为 `600`，私有状态目录用 `700`，同时确认所有者。`tailscale down` 只是断开连接，不等于结束守护进程；宽泛的 `pkill -f tailscaled` 又可能误伤其他实例。

本次搭建做到在 TTYD 手动重启 `tailscaled` 后恢复 Serve 的 HTTPS 访问。之后做了一次整机重启测试，Tailscale 没有自动恢复。接入启动脚本后还需重新验收。先在设备上检查 `tailscaled` 和 `serve status`，再从手机移动网络访问原来的 Serve 地址。

### 制作 UFI-TOOLS 的 Tailscale 管理插件

为了在 `:2333` 后台查看节点、启停进程和管理开机自启，后来写了 `F50-Tailscale.js`。面板调用 UFI-TOOLS 的 `runShellWithRoot`，由 F50 的 shell 执行预先定义好的操作。启动时复用前面验证过的 ARM64 程序、`--state`、`--statedir` 和 socket。读取节点状态和 Serve 配置时，用 CLI 访问同一个 socket。

面板的进程控制需要先用可执行文件路径和 socket 参数确认 `tailscaled` 实例，再向该进程发送停止信号。停止 Tailscale 会同时中断私有访问和公网分享，界面会明确提示。开机恢复通过 `/sdcard/ufi_tools_boot.sh` 调用设备端辅助脚本，保留其他插件的启动项。 [UFI-TOOLS 自启说明](https://github.com/kanoqwq/UFI-TOOLS/blob/http-server-version/User_Doc.md)

第一版 `1.0.0` 导入后没有显示面板。对照能正常加载的猫猫 TProxy 插件和 UFI-TOOLS 源码，发现插件管理会把内容作为 HTML 解析，只执行其中的 `<script>` 元素。`1.0.1` 在文件首尾补上 `//<script>` 和 `//</script >`。两行在 JS 文件里是注释，UFI-TOOLS 用 HTML 解析时仍能提取出中间的脚本。 [UFI-TOOLS 插件加载源码](https://github.com/kanoqwq/UFI-TOOLS/blob/cf83b815efb114ed026f06dc90550845aafbfceb/app/frontEnd/public/script/main.js#L54-L79)

后续公网链路已经改为 Funnel `8443` → Caddy `127.0.0.1:18080` → OpenList `127.0.0.1:5244`，私有 `443` 继续由 Serve 提供。因此插件拆成三个独立区域：Tailscale 基础服务负责进程和节点，Funnel 负责公网开关，Caddy 负责网关及路径、方法白名单。OpenList 只纳入响应检查，进程管理继续使用原插件。界面分别显示进程运行、节点在线、网关检查、OpenList 响应和公网状态。

在 UFI-TOOLS `4.1.5` 中用新版替换原 Tailscale 插件，提交并刷新后查看 `v2.0.2` 面板。插件自动备份原配置、迁移已识别的旧启动项并更新辅助脚本，不需要单独点击“接管”。如果 Tailscale 未运行，点击普通的「启动」按钮即可完成启动和配置衔接。首次迁移已有公网入口时可能短暂中断，再按原状态恢复；已经设置过 `v2.0.0` 的自启和分享状态会继续保留。对应程序仍在本文的 `/data/local/tmp/tailscale-test/tailscale_1.104.5_arm64` 目录，Caddy 位于 `/data/local/tmp/public-share/caddy`。{% asset_link F50-Tailscale.js "F50-Tailscale.js v2.0.2" %}

标题旁的蓝色滑块和其他 UFI-TOOLS 插件保持相同的折叠方式，只控制面板展开、收起，不启停服务，并记住本浏览器的状态。公网访问规则放在默认收起的高级设置里，默认保留现有请求方法，需要修改时再打开方法编辑。

`v2.0.2` 为启停按钮补上了状态高亮：进程运行时「启动」为蓝色，停止时「停止」为蓝色，公网开关按实际 Funnel 配置显示。点击后先等待设备返回，再刷新高亮；操作失败不会把按钮误切成成功状态。自启设置有改动时，保存按钮标记“未保存”，启停服务也会保留尚未提交的表单内容。设备端控制逻辑继续沿用 `v2.0.1`。

Caddy 白名单首次读取当前规则，保留分享页、静态资源、分享 API 和 `/sd/*` 下载入口，未匹配的请求默认返回 404。路径和 HTTP 方法需要同时匹配：GET 读取内容，HEAD 只获取响应头，POST 提交请求，OPTIONS 用于跨域预检。勾选表示该条路径允许这种请求，未勾选则这条规则不放行；如果也没有其他允许规则，Caddy 返回 404。例如 `/@s/*` 保留 GET / HEAD，`/api/fs/list` 使用 POST，取消后可能导致分享页无法列目录。这一层不替代 OpenList 的分享密码和文件权限。

保存时先生成候选配置并验证，再备份、重载和检查响应；重载或检查失败会恢复原配置。公网开关只操作 `8443`，不重置整个 Serve 配置。为使公网自启选项真正生效，自动配置后用后台脚本托管不带 `--bg` 的前台模式 Funnel 命令：重启后只有同时启用 Tailscale、Caddy、公网恢复，且上次明确选择开启分享时，才重新创建公网入口。[Funnel 的重启行为](https://tailscale.com/docs/reference/tailscale-cli/funnel#effects-of-rebooting-and-restarting)

`2.0.2` 的本地检查包括 UFI-TOOLS 加载、桌面和手机布局、按钮状态与操作反馈、滑块折叠、自动迁移，以及原有自启和分享状态的保留；隔离测试还覆盖 443 配置保持、8443 开关、规则验证、重载回退和三种开机状态模拟。真实 Caddy 配合模拟上游的 HTTP 检查验证了默认拒绝、方法限制和 302 跳转。这些结果不代表实机重启已通过：新版仍需在 F50 导入，整机重启后分别测试公网自动恢复、上次关闭和公网自启关闭，并用未连接 Tailscale 的设备验证分享链接。验收说明保留在文档中，不显示在插件界面。

## 百度网盘挂载与播放

本地 OpenList 启动后，先挂了百度网盘。最初能列目录，视频和下载都失败，打开网页代理后才可以播放和下载大文件。等 Serve 可访问后，又从手机移动网络测了一次。同一个页面能打开，文件数据却可能走不同路径，这也关系到 F50 的流量套餐。

### 挂载步骤与本次配置方向

1. 在“管理 → 存储 → 添加”中选择百度网盘驱动，本次填写 `/百度网盘`，根文件夹路径填 `/`。
2. 按[百度网盘驱动官方文档](https://doc.oplist.org/guide/drivers/baidu)提供的授权方式取得刷新令牌，填入后台。令牌等同于访问能力，不能出现在截图和公开配置里。
3. 如果使用文档提供的在线 API 授权方式，按该方式启用“使用在线 API”；如果使用自己的开发者应用，则按文档填写自己的参数并关闭相应在线 API 开关。两条授权路径不能混配。
4. 本次使用“官方”下载接口并开启“使用在线 API”。添加页截图中“网页代理”开启、下载代理网址留空、WebDAV 策略为“302 重定向”。后续测试时关闭网页代理，比较视频数据是否经 F50 中转。
5. 保存后依次测试列目录、小文件和少量大文件数据，再验证播放。避免用完整高清视频反复消耗套餐。

“网页代理”和“WebDAV 策略”服务于不同入口。浏览器播放受网页策略影响，WebDAV 客户端受 WebDAV 策略影响；只修改后者不保证网页也变成直连。未填写外部下载代理 URL 时，开启网页代理通常由 OpenList 本机承担中转。[OpenList 通用存储配置](https://doc.oplist.org/guide/drivers/common)明确区分了这两项。

### 302 与本机代理，数据到底经过哪里

![视频数据流对比：本机代理经过 F50 下载和上传；302 时播放端直接请求云盘 CDN](f50-network-lab/04-video-data-flow.svg)

图解：粗线代表视频数据。下半部分假设播放端使用独立网络，且未选择 F50 作为互联网出口。

本机代理时，F50 向百度请求视频，再把内容经 Tailscale 发给手机。假设实际传输 1 GB 视频，F50 大致接收 1 GB、发送 1 GB；若套餐同时统计上下行，可能消耗约 2 GB，另有协议和重传开销。这是数据流推算，具体账单以运营商口径为准。

302 时，OpenList 告诉客户端真实下载地址，客户端再向云盘/CDN 发起请求。F50 仍负责目录、鉴权和取得链接，但可以不承担视频主体中转。这种模式也不会自动把视频复制到 F50 本地。

“302 一定不消耗 F50 流量”是不完整的说法：电脑仍连接 F50 的 USB 或 Wi-Fi 上网，或者客户端选择了 F50 出口节点时，视频仍会通过 F50 的移动链路。要节省 F50 套餐，需要同时满足**文件不经本机代理、播放端也有独立网络路径**。

### 为什么关闭网页代理后，百度视频可能不能播放

百度驱动文档指出，官方接口的大文件下载需要携带特定 `User-Agent`，常用值为 `pan.baidu.com`。网页代理开启时，上游请求由 F50 的 OpenList 发出；302 后，上游请求由浏览器或播放器发出，请求头也由客户端决定。

普通 302 响应只能给出跳转目标，无法强迫浏览器在后续跨站请求中改成指定 UA。后台的某个“自定义 UA”字段也不能据此理解成对所有远程浏览器的统一控制。

本次电脑端已经安装 UA 扩展，并关闭了网页代理。扩展应配置自定义 UA `pan.baidu.com`，再按其支持的匹配语法限定到实际百度下载域名，例如 `*.baidupcs.com`。不同扩展的通配符规则不同，关键是对**最终 CDN 请求**生效，不是只对 OpenList 页面生效，也不应把所有网站长期伪装成同一种 UA。

这个配置仍要在浏览器开发者工具中确认，而不能以“扩展已安装”作为成功依据。具体扩展及设置方式可参照[OpenList 百度驱动的 UA 示例](https://doc.oplist.org/guide/drivers/baidu#add-user-agent-usage-example)，本文不把扩展商店当前的开发者标识和界面写死。

### 用小样本确认 302 和下载路径

第一次在 PowerShell 从剪贴板读取链接时，`curl.exe` 报 `Malformed input` 和 `nested brace`。将当前有效的 OpenList 下载链接单独读入变量后，测试返回 `HTTP/1.1 302 Found`，`Location` 指向 `baidupcs.com` 下的主机。另一条请求用 `-L` 跟随重定向并携带指定 UA，实际接收约 `1.00M`。先验证跳转，再验证 CDN 能返回数据，可以把链接、请求头和播放问题分开。

```powershell
$downloadUrl = Read-Host '粘贴当前有效的 OpenList 下载链接'
$downloadUa = 'User-Agent: pan.baidu.com'

curl.exe -sS -D - -o NUL -r 0-0 --max-filesize 1048576 --max-time 15 `
    -H $downloadUa -- "$downloadUrl" |
    Select-String '^(HTTP/|Location:)' |
    ForEach-Object {
        if ($_.Line -match '^Location:\s*(\S+)') {
            '目标域名 ' + ([uri]$Matches[1]).Host
        } else {
            $_.Line
        }
    }

curl.exe -L -o NUL -r 0-1048575 --max-filesize 1048576 --max-time 20 `
    -H $downloadUa -- "$downloadUrl"
```

第一条只输出状态行与目标域名，省去签名查询串。第二条只请求开头约 1 MiB 并写入 `NUL`，足以验证这次请求可以下载。持续播放还取决于长时间吞吐量和播放器行为。

### 视频每隔约十秒缓冲，问题还没有定位完

用户反馈过安卓手机用独立 4G/5G 远程播放时大约十秒一顿；随后电脑安装扩展、关闭代理后仍卡顿。这两个阶段的数据路径可能不同，因此不能用同一个原因概括，更不能直接判定 F50 性能不足。

在浏览器 `F12 → Network` 中保留请求日志，找到真实媒体请求，检查：

| 项目 | 检查目的 |
| --- | --- |
| 最终 Request URL 的主机名 | 判断数据来自百度 CDN、F50，还是外部代理 |
| Request Headers 中的 User-Agent | 确认最终下载请求携带 `pan.baidu.com` |
| Status Code | 403 优先查权限、UA、签名或链接有效期；200/206 只说明请求成功或返回分段 |
| Range、Content-Range | 判断客户端与服务是否按预期进行分段读取与跳转 |
| 实际吞吐量、等待和重试 | 判断下载能力能否覆盖视频消耗速度 |

例如平均码率 30 Mbps 的视频，相当于约 3.75 MB/s 的持续数据需求，峰值还可能更高。会员身份、状态码 206 和能播放开头几秒，都不能保证吞吐量持续足够。如果只是画面掉帧而没有缓冲，应再检查编码格式和终端解码能力。

数据确实经 F50 转发时，再检查 Tailscale 连接状态：

```sh
cd /data/local/tmp/tailscale-test || exit 1
./tailscale_1.104.5_arm64/tailscale \
  --socket=/data/local/tmp/tailscale-test/tailscaled.sock status

./tailscale_1.104.5_arm64/tailscale \
  --socket=/data/local/tmp/tailscale-test/tailscaled.sock netcheck
```

活动连接中的 `direct`、`relay`、`peer-relay` 可以帮助区分路径。中继、F50 蜂窝上行、云盘下行和设备负载都是候选瓶颈；最终视频已经从独立网络直连 CDN 时，Serve 通常只处理少量控制请求，就不应继续把全部卡顿归因于 Tailscale。[Tailscale 设备连接排障说明](https://tailscale.com/docs/reference/device-connectivity)提供了 `netcheck` 的使用背景。

现有记录止于要求检查真实媒体请求，尚没有完整请求头、吞吐量和复测结论。因此，这个问题在草稿中保留为“已明确排查路径，尚未确认解决”。

### 多网盘与外部下载代理如何选

如果希望安卓和电脑都不修改请求头，同时又不让 F50 转发视频，可以考虑把下载代理放到使用独立宽带的设备上。OpenList 官方提供的 OpenList Proxy 就是用于分离目录服务和下载流量，是否能满足具体云盘的请求头与播放要求仍要实测。[OpenList Proxy 文档](https://doc.oplist.org/ecosystem/official_proxy)说明了用途和部署方式。

| 方案 | 客户端需要什么 | F50 是否承担视频主体 | 当前状态 |
| --- | --- | --- | --- |
| 302 + 客户端设置 UA | 兼容重定向和自定义请求头 | 独立网络下可避免 | 电脑已配置扩展，稳定性待确认 |
| F50 本机网页代理 | 普通兼容客户端 | 是 | 能播放，但存在流量和卡顿问题 |
| 独立宽带上的 OpenList Proxy | 访问可达的外部代理，支持所需播放请求 | 架构正确时可避免 | 仅讨论，未部署 |

外部代理既要能请求云盘，也要能访问私有 OpenList API；可把可信代理主机加入 tailnet，并单独规划客户端如何访问代理。把代理搬到仍靠 F50 上网的电脑上不会节省 F50 套餐。代理使用的高权限 API token、下载签名和访问限制也需要保留，不能为了兼容直接公开所有文件。

将来增加其他网盘，应先看驱动再看网盘名字。例如当前[夸克驱动文档](https://doc.oplist.org/guide/drivers/quark)区分普通、TV 和 Open 等方式，QuarkTV 支持 302，但主要提供访问和下载；[中国移动云盘驱动](https://doc.oplist.org/guide/drivers/139)也有不同存储类型。能返回 302 不代表所有浏览器都能稳定播放。这些仍是后续扩展方向，本文不写成已挂载成功。

## Mihomo 域名分流

### 先分清猫猫、Mihomo 和 Zashboard

猫猫提供安装、服务和配置管理；Mihomo 执行连接处理与规则选择；Zashboard 是查看节点、规则和连接的控制面板。在 Zashboard 的“代理”页切换节点，只改变策略组选择，并不会自动把“所有未指定域名”改为直连。

当时插件商店里没有搜到猫猫，于是从项目仓库下载 `猫猫TProxy.js`，在 UFI-TOOLS 的插件管理里手动导入。打开插件后，用「安装/启动」启动核心，在「订阅设置」里添加已有订阅并更新，再确认能看到节点和 `AI Services` 策略组。本次让接入 F50 的客户端按域名分流，手机通过 Tailscale 看 OpenList 的链路单独验证。 [猫猫 TProxy 项目](https://github.com/Chunlion/ufi-mihomo)

订阅页面显示使用本地模板与设备本地转换，诊断页一度显示 16 个节点来源、208 个已加载节点。这两项是订阅侧的计数。后面说的 16 条则来自实际生效的分流规则。

从电脑打开 `http://192.168.0.1:7788/ui/` 时，Zashboard 一度显示“后端连不上”，表单默认填的是 `127.0.0.1:9090`。这个地址在电脑浏览器里指向电脑自己，应到猫猫插件核对可达的控制器地址、端口和密码。猫猫诊断的 API `HTTP 200` 表示插件可调用控制接口，面板里的后端连接则要从客户端验证。后续截图已经能查看策略组和规则，具体保存的表单字段没有拍到。

![透明代理与规则匹配流程：客户端流量先被接管，再按本地地址、域名白名单和兜底规则选择出口](f50-network-lab/05-mihomo-routing.svg)

图解：TProxy 决定流量能否进入代理程序，Mihomo 规则决定进入之后如何出站。两层都需要验证。

TProxy 利用内核透明代理机制、报文标记和策略路由，把被选中的流量交给本机代理处理；具体接口、链和 mark 由插件实现。它不能仅靠打开一个面板就生效。[Linux TProxy 文档](https://www.kernel.org/doc/html/latest/networking/tproxy.html)解释了透明套接字与策略路由之间的关系。

### 为什么选择 JS 覆写

本次插件界面同时提供图形规则和 JS 覆写。现有模板包含其他服务规则，单纯追加几个 ChatGPT 域名不能保证剩余网站全部直连。JS 的 `main(config)` 可以明确替换 `config.rules`，同时保留订阅、代理节点与策略组。

这是对本次插件与目标的取舍，并不是所有图形规则编辑器都做不到完整替换。`main(config)` 也是插件提供的配置加工入口，不是 Mihomo 核心直接执行任意 JavaScript 的通用配置语法。

实施顺序如下：

1. 在猫猫中导出现有配置包，私下保存其中可能包含的订阅凭据；记录本地 UFI-TOOLS 入口。
2. 确认核心运行且“API 正常”。对话中曾显示“已停止”，这种状态下不能只靠编辑规则证明生效。
3. 进入 `UFI-TOOLS → 插件功能 → 猫猫 → 配置与规则 → JS 覆写`。
4. 保留已有自定义脚本备份，再填入下面的覆写；本次图形规则为 0 条，避免两套规则来源叠加造成判断困难。
5. 点击“保存并应用”，等待校验和重新加载，再查看实际运行规则。

### 本次使用的白名单覆写

下面保留当时验证加载的第一版规则结构：9 条本地/特殊地址直连、6 条域名代理、1 条兜底，共 16 条。

```javascript
function main(config) {
  const groups = config["proxy-groups"] || [];
  const aiGroup = groups.find(group =>
    typeof group.name === "string" &&
    group.name.includes("AI Services")
  );

  if (!aiGroup) {
    throw new Error("找不到 AI Services 策略组");
  }

  config.mode = "rule";

  const proxyDomains = [
    "chatgpt.com",
    "openai.com",
    "oaistatic.com",
    "oaiusercontent.com",
    "oaistatsig.com",
    "openaimerge.com"
  ];

  const directRules = [
    "IP-CIDR,127.0.0.0/8,DIRECT,no-resolve",
    "IP-CIDR,10.0.0.0/8,DIRECT,no-resolve",
    "IP-CIDR,172.16.0.0/12,DIRECT,no-resolve",
    "IP-CIDR,192.168.0.0/16,DIRECT,no-resolve",
    "IP-CIDR,169.254.0.0/16,DIRECT,no-resolve",
    "IP-CIDR,100.64.0.0/10,DIRECT,no-resolve",
    "IP-CIDR6,::1/128,DIRECT,no-resolve",
    "IP-CIDR6,fc00::/7,DIRECT,no-resolve",
    "IP-CIDR6,fe80::/10,DIRECT,no-resolve"
  ];

  config.rules = [
    ...directRules,
    ...proxyDomains.map(domain =>
      `DOMAIN-SUFFIX,${domain},${aiGroup.name}`
    ),
    "MATCH,DIRECT"
  ];

  return config;
}
```

Mihomo 按从上到下的顺序检查规则。`DOMAIN-SUFFIX,openai.com` 能匹配该域及其子域，`MATCH,DIRECT` 承接未匹配连接；`no-resolve` 表示不为了该目标 IP 规则额外触发 DNS 查询，不是全局禁用 DNS。[Mihomo 路由规则文档](https://wiki.metacubex.one/config/rules/)提供了语法和优先级。

`100.64.0.0/10` 包含 Tailscale 使用的 IPv4 范围，也可能用于运营商共享地址，不能把整个网段都解释成“我的 Tailscale”。`fc00::/7` 是更宽的 IPv6 ULA 范围。这里设置直连是本次规则意图，并不自动建立任何 Tailscale 路由。

脚本按名称包含 `AI Services` 查找组，适合本次已有模板。若订阅出现多个同名含义的组，应核对并改为精确匹配，不能默认第一个永远正确。这六个域名也只是本次起步配置；登录、验证、语音和其他功能还可能依赖额外域名与协议，应结合[OpenAI 网络建议](https://help.openai.com/en/articles/9247338-network-recommendations-for-chatgpt-errors-on-web-and-apps)和实际连接逐项补充。

### 为什么运行规则正确，还需要真实访问测试

第一版运行截图显示 16 条规则，6 条域名后缀规则指向 `AI Services`，最后一条为 `MATCH → DIRECT`。配置前的日志也曾出现 UDP 流量命中旧模板 `RuleSet(cn_ip)` 并直连，表明当时有部分流量进入了核心。这是规则加载的结果，接下来还需要观察终端实际发出的请求。

![Zashboard 实际规则列表，显示 16 条规则、六条 AI Services 域名规则和 DIRECT 兜底](f50-network-lab/mihomo-active-rules.png)

验证时关闭客户端自身的 Clash、VPN 或浏览器代理扩展，避免误把本机代理的效果当作 F50 的效果。这里是对分流测试客户端的隔离要求，远程访问 OpenList 的 Tailscale 测试应另行保留并单独验证。

| 测试 | 观察位置 | 预期 |
| --- | --- | --- |
| 打开 `chatgpt.com` | Zashboard“连接”中的新请求与策略链 | 命中 `AI Services`，再确认终端正常加载 |
| 打开百度、哔哩哔哩、GitHub | 新连接的规则与出站 | 未另加规则时应为 `DIRECT`；直连不承诺目标必定可访问 |
| 访问本地 OpenList | 本地入口与下载 | 本地服务正常 |
| 独立网络访问 Serve | Tailscale 连接与实际下载 | 远程文件入口正常 |
| 分别使用 USB 和 F50 Wi-Fi | 两条接入路径分别测试 | 均符合预期接管范围 |

新连接很重要：浏览器会复用 TCP 或 QUIC，会话未重建时可能仍沿用旧路径。面板里“规则提供商 47”也不等于 47 条旧规则仍生效；要查看当前实际 `rules` 与活跃连接。

透明代理接收到的目标可能只有 IP。域名规则需要 DNS 映射或嗅探提供域名信息；客户端自带加密 DNS、IPv6 或 UDP 流量也可能与预期路径不同。应先保留原有可用 DNS 与 TProxy 配置，再根据新连接定位，不同时更改多个变量。[Mihomo DNS 配置](https://wiki.metacubex.one/config/dns/)与[域名嗅探文档](https://wiki.metacubex.one/config/sniff/)说明了相关能力。

还有一个层次区别：`DIRECT` 是 Mihomo 选择直接建立出站连接，连接仍可能已经进入过 Mihomo；它不等于内核防火墙已经排除该流量。要避免 Tailscale 外层连接被错误接管，还需检查插件的排除范围、mark 和路由。现有截图不能证明两套网络规则完全没有相互影响。

### 规则命中了，安卓端为什么还是偶尔发不出消息

后续排查中，安卓端曾短暂恢复，随后又间歇性发不出消息。对话记录里，`android.chat.openai.com` 和 `ws.chatgpt.com` 已命中代理，`cloudflare-dns.com` 则出现过直连超时。曾单独把后者加进代理列表，短暂恢复后仍有发送卡住的情况。Google 的日志域名也曾直连超时，但它不是图片上传请求，不能用它的失败来解释整个故障。

判断规则是否正确和判断连接是否稳定，需要看不同证据。下次复现时可以保留当前配置，分别试文字和图片，按同一时间点查终端对应的新连接、策略链与超时日志；再单独用手机自身可用的代理做对照。DNS、节点、TCP 与 UDP/QUIC 仍是排查方向，这次没有证据把间歇故障定在其中一项。

### 配置异常时如何回退

优先通过本地 UFI-TOOLS 入口恢复，而不是依赖正在排查的远程路径。恢复前保存当前错误日志；按本机版本的 JS 停用入口取消覆写，或还原之前导出的配置包。对话给出的插件操作是清空 JS 后“保存并应用”，具体仍需确认本机版本支持。

不要把“修复网络”当成每次规则错误的通用按钮，更不要执行全局 `iptables -F`。只有明确存在残留的透明代理规则时，才按插件自身的停止、清理流程处理。

## 验收整条访问链路

![F50 整体架构：本地文件访问、私有远程入口与按需代理三条路径](f50-network-lab/01-architecture.svg)

搭建后的三条数据路径：局域网文件访问、经 Tailscale 的远程 OpenList 访问，以及由 Mihomo 选择出口的上网流量。

同一个 F50 地址上，原厂管理页、UFI-TOOLS 和 OpenList 由不同服务处理。遇到故障时，可以先找出是本地接入、应用服务还是外网转发这一段出了问题。部署 Tailscale 或启用分流后，也应回头复查原有功能。

| 层次 | 验证动作 | 可以得到的结论 |
| --- | --- | --- |
| 接入 | USB、Wi-Fi 分别联网，核对地址和接口 | 客户端能够到达预期 F50 |
| 文件共享 | 列共享、打开目录、读写测试文件，查看协商结果 | SMB 网络、认证与权限满足当前用途 |
| 本地应用 | OpenList 登录、列目录、小文件上传下载 | 应用和后端目录可用 |
| 私有远程 | 手机离开 F50 网络，通过 Serve 访问 | tailnet 与应用反向代理链路可用 |
| 云盘文件 | 检查最终下载主机、UA、分段与实际吞吐量 | 区分目录可见、可下载和稳定播放 |
| 域名分流 | USB、Wi-Fi 各看新连接及策略链 | 验证规则与透明接管共同生效 |
| 持续运行 | 关闭终端、重启设备、停止服务后再测试 | 验证后台、自启和恢复过程 |

这次验证到了原厂 SMB 会话、OpenList 本地存储、手机经移动网络访问 Serve，以及 Mihomo 第一版规则加载。整机重启测试发现 Tailscale 未自动恢复，自启仍需配置和验收。百度网盘持续播放、安卓端分流的稳定性和 USB 接入的实际分流也还需要复测。两台电脑看到的共享内容已对应到存储层级，出现差异的会话或接口原因仍未确定。
