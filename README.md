# 爱弥斯方向盘桌宠

这是一个 Windows 方向盘桌宠项目。支持魔爪 R3 转向、油门、刹车和拨片，角色随驾驶输入倾斜并做出表情。盘面挡位按拨片本地计数，顺序为 `R1 → N → 1 → 2 → 3 → 4 → 5 → 6`。

## 使用

构建后双击 `运行\AemeathWheelPet.exe`，桌宠会自动寻找原生模式（`346E:0005`）或地平线兼容模式（`346E:0015`）的 R3。

- 在托盘的 **方向盘转角…** 填入与 Pit House 相同的总转角。默认总转角为 540°，左右各 270°。
- 转向或踏板行程对不上时，打开 **校准方向盘和踏板…**，依次记录方向盘回正、右满、左满、油门踩满、刹车踩满。
- 拖动桌宠可调整位置。使用 **桌宠缩放…** 或在桌宠上按住 Ctrl 滚动鼠标滚轮可调整大小。托盘还提供鼠标穿透和隐藏选项。
- 在《神力科莎》原版或《神力科莎拉力》进入驾驶后，盘沿根据当前转速与最高转速的比例点亮。托盘 **游戏转速…** 可查看接收状态。一次运行一款游戏即可。 [神力科莎共享内存参考](https://labs.assettocorsa.jp/documents/reference/shared_memory) · [拉力版字段参考](https://github.com/albertowd/live-telemetry-evo/blob/develop/MEMORY.md#5-ac-rally)

## 构建

需要 Windows x64、.NET 6 SDK、.NET 6 Desktop Runtime 和 Edge WebView2 Runtime。请在本机准备依赖和有合法使用权限的资源。

- `Dependencies/` 放入 WebView2 1.0.3537.50 的 `Microsoft.Web.WebView2.Core.dll`（`lib_manual/netcoreapp3.0`）、`Microsoft.Web.WebView2.Wpf.dll`（`lib_manual/net5.0-windows10.0.17763.0`）、x64 的 `WebView2Loader.dll` 和包内的 `LICENSE.txt`。将 `Microsoft.Windows.SDK.NET.Ref` 10.0.17763.28 NuGet 包放入 `Dependencies/Packages/`。 [WebView2 NuGet 包](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3537.50) · [Windows SDK 引用包](https://www.nuget.org/packages/Microsoft.Windows.SDK.NET.Ref/10.0.17763.28)
- x64 的 `SDL3.dll` 可放在项目目录的上一级，构建时会复制到输出目录。也可手动放到可执行文件旁。 [SDL3 官方发布](https://github.com/libsdl-org/SDL/releases)
- `Web/vendor/` 放入 PixiJS 6.5.10 的 `pixi.min.js`、pixi-live2d-display 0.4.0 的 `dist/cubism4.min.js`（命名为 `pixi-live2d.min.js`）和 `live2dcubismcore.min.js`。 [Cubism SDK for Web](https://www.live2d.com/en/sdk/download/web/)
- `Web/Model/` 放入已获授权的适配模型，入口文件为 `cat.model3.json`。渲染器针对原本本机使用的爱弥斯模型做了部件适配。
- `Web/Art/` 放入获准在本机使用的 `aemeath-footwell-boots.png`、`aemeath-approved-gloves-source.png`、`aemeath-pixel-companion.png` 和 `aemeath-little-aemeath.png`。这些资源由使用者自行准备，权利仍归各自作者。

```powershell
dotnet publish -c Release -o 运行
```

`--preview` 和 `--preview-neutral` 分别输出转向和回正的本机预览。`--probe` 与 `--probe-paddles` 诊断方向盘输入。

仓库收录方向盘桌宠源码和构建说明。模型、纹理、衍生贴图、第三方运行库和本机配置遵循各自的授权，并由 Git 忽略。请遵守原作者的使用和转载条款。
