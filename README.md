# 爱弥斯方向盘桌宠

面向 Windows 的方向盘桌宠。小爱会随转向侧倾，急刹时短暂闭眼，油门和拨片也会触发表情与座舱动画。

**仅适配魔爪 MOZA R3 和《神力科莎拉力》（Assetto Corsa Rally，ACR）。其他方向盘、踏板和游戏需自行适配。**

## 下载和启动

1. 打开 [GitHub Releases](https://github.com/wustkurisu/aemeath-wheel-pet/releases/latest)，下载 `AemeathWheelPet-win-x64.zip`。
2. 解压整个 ZIP，双击文件夹里的 `AemeathWheelPet.exe`。安装 MOZA Pit House 并连接 R3 后，桌宠会自动寻找设备。
3. 缺少 WebView2 时，安装 [Microsoft Edge WebView2 Evergreen Runtime](https://developer.microsoft.com/microsoft-edge/webview2/#download-section) 后重新启动。ZIP 已包含 .NET 运行时和原创默认外观。

## 操作

- 在托盘的 **方向盘转角…** 填入与 Pit House 相同的总转角，默认 540°。
- 方向盘或踏板行程有偏差时，选择 **校准方向盘和踏板…**，按提示依次记录回正、右满、左满、油门踩满和刹车踩满。
- 拖动桌宠可移动位置。托盘的 **桌宠缩放…** 或 Ctrl 加鼠标滚轮可缩放。托盘还有鼠标穿透和隐藏选项。
- 进入 ACR 驾驶后，盘沿灯条和盘心星星都根据转速变化。星星从薄荷绿过渡到金色、橙色，达到车辆最高转速的 93% 时会快速闪烁，回落到 90% 以下恢复常亮。托盘的 **游戏转速…** 可查看遥测状态。
- 盘面挡位按拨片本地计数，顺序为 `R1 → N → 1 → 2 → 3 → 4 → 5 → 6`。

## 从源码构建

在 Windows x64 上准备 .NET 6 SDK 和下列依赖。

- 将 WebView2 1.0.3537.50 的 `Microsoft.Web.WebView2.Core.dll`、`Microsoft.Web.WebView2.Wpf.dll`、x64 的 `WebView2Loader.dll` 和包内的 `LICENSE.txt` 放进 `Dependencies/`。两个托管 DLL 分别在包内的 `lib_manual/netcoreapp3.0` 和 `lib_manual/net5.0-windows10.0.17763.0`。将 Windows SDK 引用包 `Microsoft.Windows.SDK.NET.Ref` 10.0.17763.28 放进 `Dependencies/Packages/`。 [WebView2 包](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3537.50) · [Windows SDK 引用包](https://www.nuget.org/packages/Microsoft.Windows.SDK.NET.Ref/10.0.17763.28)
- 将 x64 的 `SDL3.dll` 放在项目目录上一级，将 `pixi.min.js` 放进 `Web/vendor/`，并把所用依赖的许可证分别保存为 `Web/vendor/SDL-LICENSE.txt` 和 `Web/vendor/PIXI-LICENSE.txt`。 [SDL3](https://github.com/libsdl-org/SDL/releases) · [PixiJS 6.5.10](https://github.com/pixijs/pixijs/releases/tag/v6.5.10)

```powershell
dotnet publish -c Release -p:IncludePrivateArt=false -o 运行
```

上面的源码构建需要本机的 .NET 6 Desktop Runtime。`--preview` 和 `--preview-neutral` 可在没有方向盘时输出转向和回正预览。`--probe` 与 `--probe-paddles` 可诊断方向盘输入。

仓库和发布包使用原创默认驾驶员。模型、纹理和自用贴图由使用者按原作者的授权自行配置。
