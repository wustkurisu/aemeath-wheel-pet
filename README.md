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

## 拉力教练（体验版）

本节对应仓库源码。右键托盘勾选「记录 ACR 赛段」，从起点发车，跑过 100 米再点「拉力教练 · 打开复盘」。

独立录制器可单独构建。用 .NET 6 SDK 将 [win-x64 运行时包 6.0.36](https://www.nuget.org/packages/Microsoft.NETCore.App.Runtime.win-x64/6.0.36) 的 `.nupkg` 放进 `Dependencies/Packages/` 后，在项目根目录运行以下命令。使用方法见 [录制器说明](Recorder/使用说明.txt)。

```powershell
dotnet publish .\Recorder\AcrRecorder.csproj -c Release -o .\bin\recorder
```

如已安装 Node.js 18 或更高版本，可用 `node --test Tests/CoachInputs.test.cjs` 测试驾驶建议逻辑。

### 车手参考库

- 请对方在复盘页选择「本趟」，展开「车手参考库」导出单趟 JSON，也可以用独立录制器从计时起点录一趟。只需这个文件，完整 HTML 会包含其他记录。
- 在复盘页点「临时对比 JSON」只对本次打开的页面有效。长期收录用托盘「车手参考库 · 收录单趟」，将记录单独保存到 `Data/Coach/References`。重新打开复盘后，从同车同赛段的「参考趟」选择车手。仅显示最近收录的 32 条参考记录，导入不会影响个人习惯统计。
- 只接受爱弥斯原始单趟 JSON 或 Aemeath.ACR.1 文件。按赛段、车型、路线长度和起点匹配。请另行核对游戏版本、路况、轮胎、辅助设置、罚时和驾驶者身份。未验证官方排名。
- 选一个 100 米区间可查找最近 32 条个人记录中本段用时最短的一趟；如本趟最快，选第二快来对照。同时检查前后各 100 米的连续用时。时间差很小时不宜认定某个动作更优。

### 驾驶建议

**爱弥斯的赛后小课堂** 会在复盘页按游戏计时联合查看刹车、转向与油门，每次最多展示三个例子。点建议定位到附近约 50 米的输入曲线。双趟只分析共同覆盖的完整百米段，要查看本趟剩余里程可选「单趟分析」。复现次数只比较此前最多五次同车同赛段、覆盖该位置且没有明显跳点的记录，位置容差为 15 米。

本地规则会筛选迅速松刹、重刹和转向持续重叠、带刹急打方向、大角度加油和渐松刹车。它们是复盘线索，不能据此确认转向不足、甩尾、碰撞或路面情况。没有接入在线模型。

开启记录后，桌宠会读取 ACR 共享内存中的车型名，按本地车型表匹配前驱、后驱或四驱。首次识别或换车时，如果仍在起点静止，会发一次 Windows 提示。若系统免打扰隐藏了通知，可在托盘菜单查看车型、驱动和过弯提示。车辆名称无法匹配时显示「驱动待确认」。车型表参考 [ACR 车型与驱动分类](https://solox.gg/assetto-corsa-rally-car-list/)。

复盘里的「急弯练习」筛选两趟中任一趟在 100 米内累计至少 0.35 秒以 5 至 65 km/h 低速大幅转向的路段，转向输入绝对值阈值为 0.45。点击距离查看该段及前后各 100 米。转向也可能来自救车，不能据此判定路书弯号或是否打滑。

在托盘右键勾选 **记录 ACR 赛段**，再从计时起点发车。每次启动桌宠需重新勾选。它单独读取 ACR 的共享遥测，隐藏桌宠也能记录。中途开启会等下一次发车。若同时运行原版 AC 或 ACC，请先退出其他共用接口的游戏。

跑过 100 米后，右键 **拉力教练 · 打开复盘**。重新打开才能看到更新。计时停住约 3 秒、重开赛段、停止记录或正常退出桌宠会保存本趟。记录在本机 `Data/Coach`，每趟一个 JSON，复盘页为独立 HTML，内含最近 32 条记录。分享页面也会分享其中的遥测。旧记录不会自动删除。

在下拉菜单选择同车同赛段的两趟，以同天气同轮胎为佳。图上橙色表示本趟更慢，绿色表示更快。点 100 米色块放大前后路段，左右方向键移动游标。对比按首次越过分界的计时插值，只算共同覆盖的完整百米段。采样约 20 Hz，转向取游戏输入值，刹车时间按超过 10% 计算。复盘不识别罚时、碰撞原因或正式完赛名次。

## 从源码构建

在 Windows x64 上准备 .NET 6 SDK 和下列依赖。

- 将 WebView2 1.0.3537.50 的 `Microsoft.Web.WebView2.Core.dll`、`Microsoft.Web.WebView2.Wpf.dll`、x64 的 `WebView2Loader.dll` 和包内的 `LICENSE.txt` 放进 `Dependencies/`。两个托管 DLL 分别在包内的 `lib_manual/netcoreapp3.0` 和 `lib_manual/net5.0-windows10.0.17763.0`。将 Windows SDK 引用包 `Microsoft.Windows.SDK.NET.Ref` 10.0.17763.28 放进 `Dependencies/Packages/`。 [WebView2 包](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3537.50) · [Windows SDK 引用包](https://www.nuget.org/packages/Microsoft.Windows.SDK.NET.Ref/10.0.17763.28)
- 将 x64 的 `SDL3.dll` 放在项目目录上一级，将 `pixi.min.js` 放进 `Web/vendor/`，并把所用依赖的许可证分别保存为 `Web/vendor/SDL-LICENSE.txt` 和 `Web/vendor/PIXI-LICENSE.txt`。 [SDL3](https://github.com/libsdl-org/SDL/releases) · [PixiJS 6.5.10](https://github.com/pixijs/pixijs/releases/tag/v6.5.10)

```powershell
dotnet publish -c Release -p:IncludePrivateArt=false -o 运行
```

上面的源码构建需要本机的 .NET 6 Desktop Runtime。`--preview` 和 `--preview-neutral` 可在没有方向盘时输出转向和回正预览。`--probe` 与 `--probe-paddles` 可诊断方向盘输入。

仓库和发布包使用原创默认驾驶员。模型、纹理和自用贴图由使用者按原作者的授权自行配置。
