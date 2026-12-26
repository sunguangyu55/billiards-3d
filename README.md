# 极夜台球 · MIDNIGHT BILLIARDS

**[打开游戏](https://sunguangyu55.github.io/midnight-billiards/)** · [体验一杆三进](https://sunguangyu55.github.io/midnight-billiards/#trick=1) · [体验凌空越障](https://sunguangyu55.github.io/midnight-billiards/#trick=2)

手机扫码或电脑点击上方链接即可开打，无需登录。约战时在游戏内选择 **好友联机 → 公网直连 → 创建房间**，把房间邀请链接或二维码发给好友。好友点「加入房间」入座。两边都要保持游戏页面打开。

<a href="https://sunguangyu55.github.io/midnight-billiards/"><img src="output/previews/play-qr.png" width="156" height="156" alt="手机扫码打开极夜台球首页"></a>

上方二维码打开游戏首页。要加入指定房间，请使用房主建房后生成的邀请二维码。

一款适合电脑和触屏的 3D 台球游戏。自由练习打开就是一张已摆好的中八台，按一次空格或点「击球」即可打进第一球。点「开新局」选择正式对局。游戏需要 WebGL 2。

![极夜台球的夜景球房与中八球台](output/previews/club.jpg)

[观看 34 秒实机演示](output/previews/midnight.mp4) · [杆后视角](output/previews/cue.jpg) · [斯诺克](output/previews/snooker.jpg) · [测试记录](research/verification.md)

## 选择一种打开方式

在 GitHub 上点开下面的单文件版或压缩包，使用 **Download raw file** 下载。下载整个仓库时，可直接从 `release/` 目录取用这三个文件。

| 场景 | 怎么开始 |
|---|---|
| 一个人先玩 | 用 Ego 打开 [单文件版](release/极夜台球.html)，离线也能练习、打人机和同机双人 |
| 电脑和手机一起玩 | 电脑启动局域网版，手机和电脑连同一 Wi-Fi。打开「好友联机 → 局域网 → 创建房间」，手机扫邀请二维码后点「加入房间」 |
| 和异地好友玩 | 双方各自打开同版本游戏，在「好友联机 → 公网直连」创建和加入房间。可互发六位房间码。使用 GitHub Pages 时还可发邀请链接 |
| 从源码构建 | 安装 Node.js 22.18 或更高版本，进入项目目录，运行下文的构建命令。生成文件统一放在 `release/` |

### 局域网

主机需安装 [Node.js](https://nodejs.org/) 22.18 或更高版本。完整解压 [Midnight-LAN.zip](release/Midnight-LAN.zip)，保留包内的 `node_modules`。macOS 双击 `启动局域网.command`，Windows 双击 `启动局域网.cmd`，也可以在解压目录运行 `node scripts/launcher.mjs`。其他设备只需浏览器。

- 房主用 Ego 打开终端显示的地址，通常为 [http://localhost:8787/](http://localhost:8787/)。手机使用终端里的内网地址，或扫描游戏内的房间码。更换网络后地址可能变化。
- 默认端口被占用时，启动器会检查是否已有本游戏运行，或顺延查找空闲端口。无法连接时检查两台设备是否处于相互可达的网络，留意访客 Wi-Fi 隔离和主机防火墙。
- 仅在可信局域网运行本地服务。保持主机终端、房主页面打开。短暂断线可重连，服务端保留座位 75 秒。主动退出房间会结束或释放座位。游戏结束由房主发起再来一局。按 Control + C 关闭服务。

### 公网与 GitHub Pages

[GitHub-Pages.zip](release/GitHub-Pages.zip) 内有完整独立的 `index.html` 和 `.nojekyll`。[游戏源码](https://github.com/sunguangyu55/billiards-3d)和[网页发布仓库](https://github.com/sunguangyu55/midnight-billiards)均已公开。[线上游戏](https://sunguangyu55.github.io/midnight-billiards/)从网页发布仓库的 `main` 分支根目录部署。发布时仅提交 `release/GitHub-Pages/` 里的这两个文件。更新源码后需重新构建并更新发布仓库。

自行部署副本时按以下步骤操作。

1. 在独立仓库的发布分支根目录放入解压后的两个文件。避开存放源码的目录，源码根目录下的 `index.html` 是开发入口。
2. 在仓库 **Settings → Pages → Build and deployment** 选择 **Deploy from a branch**，选发布分支和 **/(root)**，保存。详见 [GitHub Pages 发布源配置](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。
3. 打开 GitHub 显示的 HTTPS 地址，选择「好友联机 → 公网直连」，选球种并创建房间。把邀请链接或六位房间码交给好友。房间内双方可看到对手调整球杆，也能发送表情。

GitHub Pages 托管前端。公网联机通过 [PeerJS 公共信令](https://peerjs.com/server/cloud) 建立 WebRTC 数据通道。房主负责结算，访客在本机播放对应球路，再应用房主同步的结果。按回合与版本号核对操作，适合朋友约战。当前没有中央排名、独立云裁判或跨设备账户。

从本地文件或 localhost 开公网房间，直接发房间码即可，好友要先打开同版本游戏。双方都需要保持页面和网络连接。受限网络、部分 NAT 可能阻碍直连，详见 [PeerJS FAQ](https://peerjs.com/client/faq)。本包没有自营 TURN 中继或跨网成功率保证。可在构建时用 `VITE_PEER_HOST`、`VITE_PEER_PORT`、`VITE_PEER_SECURE`、`VITE_PEER_PATH` 指向[自建信令服务](https://peerjs.com/server/getting-started)。

## 从第一杆到走位

- **瞄准**　点台面或球定向，拖动微调。左、右微调键可以长按。选择杆后视角，左右拖动可校准长台。
- **出杆**　拉动力度条后点「击球」，或按住击球键往屏幕中心拉、松手出杆。上划取消，支持左手布局。
- **杆法**　点白球调高低杆、左右塞和仰角。低杆回拉随路程衰减。高仰角配合偏心击点能产生弧线，大力抬杆可跳球。辅助线只表示初始方向与接触关系。
- **观察**　全台、杆后、俯视、自由、转播共用出杆参数。自由视角拖动环视，轻点球位聚焦，滚轮或双指缩放。再点自由视角复位。
- **练习**　自由练习能摆球、提示和复打。回放上一杆时可拖动进度、显示轨迹、切视角和调到 0.25、0.5、1 或 2 倍速。转播视角会在进袋时切特写。手机窄屏的额外工具在「…」里。
- **球谱**　回放时点书本图标，可收藏或复制球谱。好友打开链接，或在「开新局 → 球谱」粘贴球谱码或链接。点「复练」开启新练习局并播放示范。退出回放，球位和出杆参数回到击球前。最多收藏 12 杆，保存在本浏览器。
- **挑战**　8 个挑战涵盖薄切、传球、走位、翻袋、解球和清台。不用提示过关能拿金杯。「90 秒连击」只消耗瞄准时间，滚动和菜单暂停计时，连续进球最高五倍。

启动局域网服务后可从电脑直接打开 [一杆三进](http://localhost:8787/#trick=1)、[凌空越障](http://localhost:8787/#trick=2)、[弧线绕球](http://localhost:8787/#trick=3)、[三库解围](http://localhost:8787/#trick=4)。同样的球位内置于各版本的「球谱」。

| 键盘 | 功能 |
|---|---|
| 空格 | 出杆或暂停播放 |
| ← →、↑ ↓ | 微调方向、调力度。Shift 配合左右键做更细调整 |
| 1 至 5、V | 直达视角、依次切换 |
| X、H | 设置击点、球路提示 |
| R、Z | 回放、复打 |
| F、Esc | 全屏、返回 |

## 球种和模拟范围

支持三级人机、同机双人和两人好友房。以下是游戏内的规则预设。判罚按物理事件和几何条件近似，其中自由球、贴球、失误重打以及先后难分的碰撞仍可能与现场裁判有差异。

| 玩法 | 可体验内容 | 对照版本 |
|---|---|---|
| 中式八球 | 开球黑八选择、开放台、定组、手中球、清组后打黑，不报袋 | [WPA Heyball 2025 第二章](https://wpapool.com/wp-content/uploads/2025/08/250816-Rules-of-Heyball.pdf#page=6) |
| 15 红斯诺克 | 红彩交替、彩球复位、清彩、自由球、罚分、原位重打、平分黑球 | [WPBSA 2024/25 第三节](https://www.wpbsa.com/wp-content/uploads/2198_WPBSA-Rulebook-2024-25.pdf#page=20) |
| 美式八球 | 选球报袋、声明防守、黑八指定袋 | [WPA 2026 第 4 章](https://wpapool.com/wp-content/uploads/2026/10/WPA-Rules-2026-10-21-211.pdf#page=18) |
| 花式九球 | 首碰最小号、组合球、推杆、连续三犯、可选三球要求 | [WPA 2026](https://wpapool.com/wp-content/uploads/2026/10/WPA-Rules-2026-10-21-211.pdf) · [竞赛规程 §16](https://wpapool.com/wp-content/uploads/2026/10/WPA-Regs-2026-10-21-211.pdf#page=8) |

物理引擎以米、秒、弧度计算。每秒 240 个固定步，高速时增加子步。分别处理滑动、纯滚、侧旋、抛物线、库边与袋角接触，记录每秒 120 组位置和旋转供回放插值。中八、美式、斯诺克拥有不同的台面与袋角。球桌参数尚未用同一实台高速录像标定，实际手感和设备帧率需实测。

## 开发与校验

```sh
npm ci
npm run dev
```

开发服务器用于单机调试。局域网联机测试请另行构建并启动配套服务。

```sh
npm test
npm run stress
npm run release
npm start
```

- `npm run check` 做 TypeScript 检查。`npm run release` 生成 `dist/` 与 `release/`，压缩包保留中文文件名和 macOS 启动器的执行权限。`npm run lan` 会重新构建并启动局域网服务。
- `src/core/` 包含物理、规则、AI、练习与球谱，`src/view/` 包含 Three.js 球房、材质、球桌、球杆和镜头，`src/ui/` 实现操作、声音与界面，`src/net/room.ts` 与 `server.mjs` 负责联机。
- `scripts/showcase.ts` 仅作演示导出，以游戏的 3D 场景、球路与碰撞音效合成视频。单文件版和发布包包含第三方许可。完整清单见 [THIRD-PARTY-NOTICES](release/THIRD-PARTY-NOTICES.txt)。
- [调研网页版](research/billiards-research.html) · [调研 PDF](output/pdf/billiards-research.pdf) · [原始判例及试杆方案](research/validation-cases.md) · [当前验证记录](research/verification.md)。前期调研也列出了备选玩法，已实现的球种以本页为准。
