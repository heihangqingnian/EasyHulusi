# 听竹三端构建

## 共享约定

在仓库根目录执行 npm 命令。安装 Node.js 22.12 及兼容版本，首次运行 `npm ci`。依赖锁定在 package-lock.json。Capacitor 8 使用 web/dist，未配置远程服务器。运行时音频与模型随应用分发，不依赖开发机在线。

- web/index.html 管理启动屏，web/src 管理交互，web/public 存放网页图标和运行素材。Web 预览用 `npm run dev`，静态部署使用 `npm run build` 后的 web/dist。
- android 是独立的 Gradle 工程，ios 是独立的 Xcode 工程。两者均可在开发工具中打开。平台工程应进入版本控制，编译缓存、私钥和同步后的网页副本由各自的 .gitignore 排除。
- 更换 web/public/mark.svg 后运行 `npm run icons`。此步骤需要本机 Chrome 和 FFmpeg。图标资源已生成，正常构建不需要这两项工具。
- 修改通用界面后执行 `npm run sync`，只同步某个平台可使用 `npm run sync:android` 或 `npm run sync:ios`。命令包含 TypeScript 检查和网页构建。遇到同步冲突，以 web 目录的源文件为准。

## Android

使用 JDK 21、Android SDK Platform 36、Build Tools 35.0.0 和 Platform Tools。项目使用 Gradle Wrapper 8.14.3，最低 API 24，需支持 WebGL 2 的现代 Android System WebView。常规安装可用 Android Studio 设置 SDK，并配置 ANDROID_HOME 或 android/local.properties。

1. 在根目录运行 `npm run apk`，自动同步网页并执行 :app:assembleDebug。在本机未配置 SDK 时，脚本会查找工作区 .tmp/sdk。此目录没有提交，新机器需用自己的 SDK。
2. 输出位于 android/app/build/outputs/apk/debug/app-debug.apk。此文件为调试签名，仅供测试。发布签名由应用所有者保管，不将密钥和密码写进仓库。
3. 若需调试原生工程，执行 `npm run android` 打开 Android Studio，也可手动打开 android 目录。首次构建需要网络获取 Maven 依赖。
4. 安装后关闭网络检查模型与录音加载。首次进入演奏默认自动吹气，只有在设置中主动启用麦克风才请求授权。系统返回键按弹窗、校准、演奏、首页顺序回退。

## iOS

使用支持 Xcode 26 或更高版本的 Mac，项目采用 Swift Package Manager，最低 iOS 15。具体环境见 [Capacitor 8 的 iOS 指南](https://capacitorjs.com/docs/v8/ios)。iPhone 和 iPad 共用 ios/App/App.xcodeproj。

1. 在 Mac 上安装依赖后执行 `npm run ios:simulator`，验证无签名模拟器构建。产物位于 ios/DerivedData/Build/Products/Debug-iphonesimulator。模拟器构建不用于 TestFlight。
2. 运行 `npm run ios` 打开 Xcode。选择 App target，在 Signing & Capabilities 中设置开发团队，核对 com.easyhulusi.tingzhu 是否可注册。若标识不可用，发布前统一更新 Capacitor 和对应原生工程的应用标识。
3. 选择真机或通用 iOS 设备目标，检查版本和构建号，执行 Product → Archive。使用 Organizer 的 Distribute App 上传到有权限的 App Store Connect 应用。详见 [Apple 构建上传说明](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds/)。
4. 构建处理完成后，在 [TestFlight](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/) 配置测试组、测试说明和需要的审核信息。上传或发邀请是独立的外部操作，本次未执行。

## 真机回归清单

1. 冷启动、断网启动和切回前台均无未排版文字。检查刘海和底部手势区。
2. 首页旋转缩放、结构热点、五页小史与四页教学可切换。练习页面按背孔、再按前 1 孔，听到两个不同音高。
3. 校准页点触控测试，从一指逐渐增加到七指。查看触点数和孔码，移开任一手指时其他触点应保留。音孔边缘轻微移动不应误触相邻孔。手机的三指截屏、系统手势和触摸控制器可能限制可用触点。
4. 拒绝麦克风权限后按住吹气可用。允许后检查轻吹、重吹和收音，在后台确认不继续录音或发声。静音与按孔轻振分别测试。
5. 全程跟吹八小节，检查重复音、长音、休止和重练。分别验证左右手布局和横竖屏切换，记录设备型号和系统版本。
