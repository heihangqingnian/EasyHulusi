# 听竹 · EasyHulusi

听竹提供 Web、Android 和 iOS 三个入口。Vite、TypeScript、Three.js、Tailwind CSS 与 Web Audio 实现共享交互，Capacitor 8 将网页资源打包到原生工程。模型和音色可离线加载。

## 目录和构建

在仓库根目录执行命令。首次使用 Node.js 22.12 或兼容版本执行 `npm ci`。

| 平台 | 源码或工程 | 命令 | 输出 |
| --- | --- | --- | --- |
| Web | [web/](web/) | `npm run dev` 或 `npm run build` | web/dist/ |
| Android | [android/](android/) | `npm run apk` | android/app/build/outputs/apk/debug/app-debug.apk |
| iOS | [ios/App/App.xcodeproj](ios/App/App.xcodeproj/) | 在 Mac 上运行 `npm run ios` | Xcode 工程，签名归档由 Organizer 管理 |

共享业务代码只改 web/src，运行资源放 web/public，原始素材放 assets。脚本、测试和文档分别放 scripts、tests 和 docs。根目录管理 npm 依赖、Vite、TypeScript 和 capacitor.config.json。网页改完后执行 `npm run sync`，也可以使用 `npm run sync:android` 或 `npm run sync:ios`。同步会覆盖原生工程内复制的网页资源。不要手工编辑这些副本。

Android 和 iOS 使用同一应用标识 com.easyhulusi.tingzhu，显示名为“听竹”。详见 [移动端构建说明](docs/mobile-build.md)。

## 启动

运行 `npm run dev -- --host 127.0.0.1`，打开终端显示的地址。PowerShell 若限制 npm.ps1，可用 npm.cmd。预览无需 Python。

同一可信局域网内可运行 `npm run dev -- --host 0.0.0.0`，手机打开终端显示的 Network 地址，测试结束按 Ctrl+C。普通局域网 HTTP 适合触摸体验，麦克风需要 HTTPS 或设备本机 localhost。不要对公网开放开发服务器。

## 第一次演奏

1. 首页单指拖动旋转，双指缩放。点文字标签看结构，右上角两个按钮分别控制标注和视角复位。“葫芦丝小史”和“演奏入门”可分别打开文化读本和指法图。
2. 点“开始吹奏体验”，默认自动吹气。按住左侧背孔吹出 5，再加正面第 1 孔变为 3。松开即释放，无锁孔。关闭自动吹气后，按住底部按钮送气。全开孔的 6 需要手动送气或麦克风，避免松手时误响。
3. 点“亮灯跟吹”。金色提示要按的孔，绿色为已按，红色提示松开。第一音按背孔与正面 1、2、3 孔。跟吹只在指法和气息正确时计时，重复音需松开重吹，连音保持，休止松气。右上可切换静音或麦克风，调低阈值更灵敏。RMS 也会响应环境声音，建议用耳机。回到首页或切到后台会关闭采集。
4. 电脑可用空格按背孔，A S D J K L 对应前 1 至 6 孔，Shift 吹气。部分键盘和手机限制同时输入数。跟吹最多需要六孔，最低音需要七孔，手动吹气另占一个触点。自动吹气可省去一个触点。

### 降 B 调指法

按背孔、正面从上到下 1 至 6 排列，1 表示按住。稳定 30 ms 后切音。采用筒音作低音 5 的简化二值指法，1 为 B♭4。中音 4 用叉指。不同实物型号及半孔指法可能不同，未模拟弱吹低音 3，未扩展高音。

| 简谱 | 低 5 | 低 6 | 低 7 | 1 | 2 | 3 | 4 | 5 | 6 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 孔码 | 1111111 | 1111110 | 1111100 | 1111000 | 1110000 | 1100000 | 1010000 | 1000000 | 0000000 |

课程使用施光南作曲的《月光下的凤尾竹》。按 [Dan Tang 制谱的五线谱与简谱对照版](https://www.flutenotation.com/blog/the-fernleaf-hedge-bamboo-under-the-moonlight)选取前奏后的第 13 至 20 小节，3/4 拍，从 C 调移至降 B 调。第 5、6 小节低音 6 连奏，第 7 小节首拍休止。与[三年级音乐教材第 53 页](https://v.sjs.com.cn/ebooks/E3BA45B7.pdf#page=58)开头主题交叉核对，按完整对照谱保留过门。练习为自主推进，每个八分音符要求至少保持 150 ms，不强制原速。公开分发前需确认谱曲、模型及录音授权。

## 孔位坐标校准

演奏页右上设置 → 孔位坐标校准。用下拉菜单选择统一孔径、音孔间距、左右分距、左右或上下偏移、触控容错，拖动滑块实时预览。建议先调间距，再调孔径。孔距受屏幕高度约束，默认孔径 60 CSS 像素，期望纵向间距 86 像素。要微调某个孔，先点选或拖动该孔，再选“单孔半径”。统一孔径会覆盖单孔大小。

点“触控测试”后逐指增加按压，查看收到的指针数量、系统报告值和七位孔码。该模式不会发声或移动孔位。系统报告值仅供参考。返回校准后点保存，取消撤销本轮操作，重置后也需保存。网页可导出 JSON。各设备按本地来源分别保存到 hulusi-layout-v2，首次读取时兼容旧版 hulusi-obj-v1。

holes 数组按背孔、前 1 至 6 排列。背孔 x、y 相对舞台左上角，前孔相对双手布局，单位为舞台宽高比例。r 为 CSS 像素半径。实际触区与模型孔位通过引线关联，模型本身没有改动。

## 更换音色

- 原始录音放在 assets/sound，沿用 hulusiRec01.wav、hulusiRec02.wav 等编号。推荐单声道 44.1 kHz PCM 16 或 24 bit，1 至 2 秒、头部无长静音、中间保持稳定。每个音高一个文件。
- 重新处理需要 Python、NumPy、Pillow、trimesh 与兼容的 SciPy。运行 `npm run assets` 会重新生成模型与采样，不修改 assets。当前分析适用基频 250–1000 Hz，需核对输出 Hz，防止泛音误判。
- 运行文件位于 web/public/audio/hulusi，按**录音本身最近的 MIDI 音高**命名为 midi-69.wav 等，69 对应 A4。manifest.json 记录 file、source、hz、start、end 和 gain，循环点单位为秒。替换录音需重新生成清单和循环点。引擎按实际基频选最近采样并变速，未列入清单的文件不会播放。

## 自检

`npm test` 检查布局、触控、指法、课程、气息与采样。`npm run build` 先执行类型检查。启动 127.0.0.1:5173 后运行 `npm run verify`，使用本机 Chrome 无头移动模拟，截图输出到 .tmp。可用 BROWSER_CHANNEL 指定兼容浏览器。执行 `npm run sync` 后，运行 `npm run verify:platforms` 可自动启动生产预览、检查同步结果并复测移动交互。详见 [资产报告](docs/assets-report.md) 和 [验收记录](docs/verification.md)。
