using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;
using System;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Threading;
using System.Windows;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Threading;
using Forms = System.Windows.Forms;

namespace AemeathWheelPet;

internal static class Program
{
    [STAThread]
    private static void Main(string[] args)
    {
        if (args.Contains("--probe"))
        {
            using var inputs = new Inputs();
            string[]? raw = inputs.ReadAxes()?.Select(v => v.ToString()).ToArray();
            File.WriteAllText(Path.Combine(AppContext.BaseDirectory, "probe.txt"),
                inputs.Error ?? (raw is null ? "R3 not found" : string.Join(", ", raw)));
            return;
        }
        if (args.Contains("--probe-paddles"))
        {
            using var inputs = new Inputs();
            var profile = new Profile();
            var frame = inputs.Read(profile);
            string result = $"R3 connected: {frame.Connected}; button count: {inputs.WheelButtonCount}\n" +
                $"Down [{profile.ShiftDownButton}]: {frame.ShiftDown}; Up [{profile.ShiftUpButton}]: {frame.ShiftUp}";
            File.WriteAllText(Path.Combine(AppContext.BaseDirectory, "probe-paddles.txt"), inputs.Error ?? result);
            return;
        }

        bool previewNeutral = args.Contains("--preview-neutral");
        bool preview = previewNeutral || args.Contains("--preview");
        using var singleInstance = new Mutex(true, "AemeathWheelPet.R3", out bool acquired);
        if (!acquired && !preview)
        {
            MessageBox.Show("爱弥斯已经在运行。可从 Windows 系统托盘调整设置。", "爱弥斯 · 桌宠");
            return;
        }

        var app = new Application { ShutdownMode = ShutdownMode.OnMainWindowClose };
        app.Run(new PetWindow(preview, previewNeutral));
    }
}

internal sealed class PetWindow : Window
{
    private const int ExtendedStyle = -20;
    private const int TransparentFlag = 0x20;
    private const double DefaultPetSize = 336;
    private const double MinimumPetSize = 220;
    private const double MaximumPetSize = 680;
    private static readonly string Data = Path.Combine(AppContext.BaseDirectory, "Data");
    private static readonly string ProfilePath = Path.Combine(Data, "profile.json");
    private static readonly JsonSerializerOptions Json = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        WriteIndented = false
    };

    private readonly Inputs inputs = new();
    private AssettoTelemetry? telemetry;
    private readonly RallyCoach coach = new(Path.Combine(Data, "Coach"));
    private readonly WebView2CompositionControl web = new()
    {
        DefaultBackgroundColor = System.Drawing.Color.Transparent,
        IsHitTestVisible = false,
        Focusable = false
    };
    private readonly DispatcherTimer timer = new(DispatcherPriority.Render) { Interval = TimeSpan.FromMilliseconds(16) };
    private readonly Forms.NotifyIcon tray;
    private readonly bool preview;
    private readonly bool previewNeutral;
    private Profile profile;
    private IntPtr hwnd;
    private HwndSource? source;
    private bool ready;
    private bool connected;
    private InputFrame? lastFrame;
    private Point? figurinePress;

    internal PetWindow(bool preview, bool previewNeutral)
    {
        this.preview = preview;
        this.previewNeutral = previewNeutral;
        Directory.CreateDirectory(Data);
        profile = preview ? new() : LoadProfile();
        if (profile.SteeringRange is < Profile.MinimumSteeringRange or > Profile.MaximumSteeringRange)
            profile.SteeringRange = Profile.DefaultSteeringRange;
        if (profile.GameRpmEnabled && !preview) telemetry = new AssettoTelemetry();
        Title = "爱弥斯 · 桌宠";
        Width = Height = double.IsFinite(profile.Size)
            ? Math.Clamp(profile.Size, MinimumPetSize, MaximumPetSize)
            : DefaultPetSize;
        var work = SystemParameters.WorkArea;
        Left = profile.X ?? work.Right - Width - 22;
        Top = profile.Y ?? work.Bottom - Height - 22;
        if (!Forms.Screen.AllScreens.Any(screen => screen.Bounds.Contains((int)Left + 24, (int)Top + 24)))
        {
            Left = work.Right - Width - 22;
            Top = work.Bottom - Height - 22;
        }
        WindowStyle = WindowStyle.None;
        AllowsTransparency = true;
        Background = Brushes.Transparent;
        ResizeMode = ResizeMode.NoResize;
        ShowInTaskbar = false;
        ShowActivated = false;
        Topmost = true;
        Content = web;

        tray = new Forms.NotifyIcon
        {
            Icon = System.Drawing.SystemIcons.Application,
            ContextMenuStrip = new Forms.ContextMenuStrip(),
            Visible = !preview
        };
        BuildMenu();
        ContextMenu = new System.Windows.Controls.ContextMenu();
        var exit = new System.Windows.Controls.MenuItem { Header = "退出桌宠" };
        exit.Click += (_, _) => Close();
        ContextMenu.Items.Add(exit);
        MouseLeftButtonDown += (_, e) =>
        {
            if (e.ButtonState != MouseButtonState.Pressed) return;
            Point point = e.GetPosition(this);
            if (ready && IsFigurineHit(point) && CaptureMouse())
            {
                figurinePress = point;
                e.Handled = true;
            }
            else
            {
                DragMove();
                Save();
            }
        };
        MouseMove += (_, e) =>
        {
            if (figurinePress is not Point origin || e.LeftButton != MouseButtonState.Pressed) return;
            Point point = e.GetPosition(this);
            if (Math.Abs(point.X - origin.X) < SystemParameters.MinimumHorizontalDragDistance &&
                Math.Abs(point.Y - origin.Y) < SystemParameters.MinimumVerticalDragDistance) return;
            figurinePress = null;
            ReleaseMouseCapture();
            DragMove();
            Save();
        };
        MouseLeftButtonUp += (_, e) =>
        {
            if (figurinePress is null) return;
            figurinePress = null;
            ReleaseMouseCapture();
            if (IsFigurineHit(e.GetPosition(this)))
                web.CoreWebView2?.PostWebMessageAsJson("{\"action\":\"pokeFigurine\"}");
            e.Handled = true;
        };
        LostMouseCapture += (_, _) => figurinePress = null;
        MouseWheel += (_, e) =>
        {
            if (Keyboard.Modifiers.HasFlag(ModifierKeys.Control)) ResizePet(Math.Sign(e.Delta) * 28);
        };
        IsVisibleChanged += (_, e) =>
        {
            if (!ready || (bool)e.NewValue) return;
            lastFrame = null;
            PostFrame(new InputFrame(false));
        };
        Loaded += async (_, _) => await StartRenderer();
        timer.Tick += (_, _) => Tick();
        Closed += (_, _) => Cleanup();
    }

    protected override void OnSourceInitialized(EventArgs e)
    {
        base.OnSourceInitialized(e);
        hwnd = new WindowInteropHelper(this).Handle;
        source = HwndSource.FromHwnd(hwnd);
        ApplyClickThrough();
    }

    private async System.Threading.Tasks.Task StartRenderer()
    {
        try
        {
            web.CreationProperties = new CoreWebView2CreationProperties
            {
                UserDataFolder = Path.Combine(Data, preview ? "PreviewWebView" : "WebView")
            };
            await web.EnsureCoreWebView2Async();
            var core = web.CoreWebView2;
            core.SetVirtualHostNameToFolderMapping("aemeath.local", Path.Combine(AppContext.BaseDirectory, "Web"),
                CoreWebView2HostResourceAccessKind.DenyCors);
            core.NavigationStarting += (_, eventArgs) =>
            {
                if (!Uri.TryCreate(eventArgs.Uri, UriKind.Absolute, out var uri) ||
                    uri.Scheme != "https" || uri.Host != "aemeath.local") eventArgs.Cancel = true;
            };
            core.NewWindowRequested += (_, eventArgs) => eventArgs.Handled = true;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
            core.WebMessageReceived += (_, eventArgs) =>
            {
                var message = eventArgs.TryGetWebMessageAsString();
                if (message == "ready")
                {
                    ready = true;
                    timer.Start();
                    Tick();
                }
                else if (message.StartsWith("error:", StringComparison.Ordinal))
                {
                    Report(message[6..]);
                }
                else if (preview && message.StartsWith("data:image/png;base64,", StringComparison.Ordinal))
                {
                    string name = previewNeutral ? "preview-wheel-neutral.png" : "preview-wheel.png";
                    File.WriteAllBytes(Path.Combine(AppContext.BaseDirectory, name),
                        Convert.FromBase64String(message[22..]));
                    Close();
                }
            };
            web.Source = new Uri(preview ? "https://aemeath.local/index.html?v=15&preview" : "https://aemeath.local/index.html?v=15");
            if (preview)
            {
                await System.Threading.Tasks.Task.Delay(15000);
                if (IsLoaded) Close();
            }
        }
        catch (Exception ex)
        {
            Report(ex.ToString());
        }
    }

    private void Report(string message)
    {
        File.WriteAllText(Path.Combine(Data, "renderer-error.txt"), message);
        if (!preview)
            MessageBox.Show("桌宠渲染器启动失败。详情见 Data\\renderer-error.txt。\n\n" + message.Split('\n')[0],
                Title, MessageBoxButton.OK, MessageBoxImage.Error);
        Close();
    }

    private void Tick()
    {
        if (!ready || Visibility != Visibility.Visible) return;
        InputFrame frame;
        if (preview)
        {
            frame = previewNeutral ? new(true) : new(true, 1.0 / 3, 1, .36, SteeringDegrees: 90,
                ShiftUp: true, EngineRpm: 6850, EngineMaxRpm: 8200);
        }
        else
        {
            frame = inputs.Read(profile);
            if (telemetry?.Read() is { } rpm)
                frame = frame with { EngineRpm = rpm.Current, EngineMaxRpm = rpm.Maximum,
                    SpeedKmh = rpm.SpeedKmh, WheelsUnloaded = rpm.WheelsUnloaded };
        }
        if (frame.Connected != connected)
        {
            connected = frame.Connected;
            UpdateMenu();
        }
        if (frame == lastFrame) return;
        lastFrame = frame;
        PostFrame(frame);
    }

    private void PostFrame(InputFrame frame)
    {
        web.CoreWebView2?.PostWebMessageAsJson(JsonSerializer.Serialize(new { frame }, Json));
    }

    private bool IsFigurineHit(Point point)
    {
        // The 500 × 532 cockpit is fitted into the square renderer. Match the right-hand figurine.
        double x = 250 + (point.X / ActualWidth - .5) * 532;
        double y = point.Y / ActualHeight * 532;
        return x is >= 327 and <= 375 && y is >= 360 and <= 405;
    }

    private void BuildMenu()
    {
        var menu = tray.ContextMenuStrip!;
        menu.Items.Add("方向盘转角…", null, (_, _) => SetSteeringRange());
        menu.Items.Add("校准方向盘和踏板…", null, (_, _) => Calibrate());
        menu.Items.Add("游戏转速…", null, (_, _) => ShowRpmTelemetrySettings());
        var record = new Forms.ToolStripMenuItem("记录 ACR 赛段");
        var status = new Forms.ToolStripMenuItem { Enabled = false };
        var car = new Forms.ToolStripMenuItem();
        void ShowCar(string name, string tip) =>
            tray.ShowBalloonTip(6000, name, tip, Forms.ToolTipIcon.Info);
        coach.CarAtStart += ShowCar;
        car.Click += (_, _) =>
        {
            if (coach.Model.Name is string name)
                ShowCar(name + " · " + coach.Model.Guide.Drive, coach.Model.Guide.Practice);
        };
        record.Click += (_, _) => coach.Toggle();
        menu.Opening += (_, _) => {
            record.Checked = coach.Enabled;
            status.Text = coach.Status;
            car.Visible = coach.Enabled && coach.Model.Name != null;
            car.Text = $"{coach.Model.Name} · {coach.Model.Guide.Drive}　过弯提示";
            car.ToolTipText = coach.Model.Guide.Tip;
        };
        menu.Items.Add(record);
        menu.Items.Add(status);
        menu.Items.Add(car);
        menu.Items.Add("车手参考库 · 收录单趟…", null, (_, _) =>
        {
            using var picker = new Forms.OpenFileDialog {
                Filter = "爱弥斯单趟记录 (*.json)|*.json", Title = "收录车手参考记录", RestoreDirectory = true
            };
            if (picker.ShowDialog()!=Forms.DialogResult.OK) return;
            try { MessageBox.Show(coach.Import(picker.FileName), "车手参考库"); }
            catch (Exception ex) when (ex is InvalidDataException or JsonException or IOException or UnauthorizedAccessException)
            {
                MessageBox.Show(ex is JsonException ? "文件不是可用的单趟遥测 JSON。" : ex.Message, "未能收录");
            }
        });
        menu.Items.Add("拉力教练 · 打开复盘…", null, (_, _) =>
        {
            try
            {
                System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(coach.Report())
                    { UseShellExecute = true });
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or System.ComponentModel.Win32Exception)
            {
                tray.ShowBalloonTip(3000, "复盘未打开", ex.Message, Forms.ToolTipIcon.Warning);
            }
        });
        menu.Items.Add(new Forms.ToolStripSeparator());
        menu.Items.Add("桌宠缩放…", null, (_, _) => ShowZoomSettings());
        menu.Items.Add("放大", null, (_, _) => ResizePet(34));
        menu.Items.Add("缩小", null, (_, _) => ResizePet(-34));
        menu.Items.Add("切换鼠标穿透", null, (_, _) =>
        {
            profile.ClickThrough = !profile.ClickThrough;
            ApplyClickThrough();
            Save();
        });
        menu.Items.Add("隐藏 / 显示", null, (_, _) =>
        {
            if (IsVisible) Hide();
            else { Show(); lastFrame = null; }
        });
        menu.Items.Add(new Forms.ToolStripSeparator());
        menu.Items.Add("退出", null, (_, _) => Close());
        UpdateMenu();
    }

    private void UpdateMenu()
    {
        tray.Text = connected ? "爱弥斯 · 方向盘" : "爱弥斯 · 方向盘 · 等待设备";
    }

    private void SetSteeringRange()
    {
        var dialog = new SteeringSettings(inputs, profile) { Owner = this };
        if (dialog.ShowDialog() == true && dialog.Result is { } updated)
        {
            profile = updated;
            Tick();
            Save();
        }
    }

    private void Calibrate()
    {
        var dialog = new Calibration(inputs, profile) { Owner = this };
        if (dialog.ShowDialog() == true && dialog.Result is { } calibrated)
        {
            profile = calibrated;
            lastFrame = null;
            Save();
        }
    }

    private void ApplyClickThrough()
    {
        if (hwnd == IntPtr.Zero) return;
        int style = GetWindowLong(hwnd, ExtendedStyle);
        SetWindowLong(hwnd, ExtendedStyle,
            profile.ClickThrough ? style | TransparentFlag : style & ~TransparentFlag);
    }

    private void ResizePet(int change)
    {
        SetPetSize(Width + change, new Rect(Left, Top, Width, Height), GetZoomWorkArea());
        Save();
    }

    private void ShowRpmTelemetrySettings()
    {
        var dialog = new RpmTelemetrySettings(profile.GameRpmEnabled, RpmTelemetryStatus);
        if (IsVisible) dialog.Owner = this;
        if (dialog.ShowDialog() != true) return;
        profile.GameRpmEnabled = dialog.ReceiveRpm;
        if (profile.GameRpmEnabled)
            telemetry ??= new AssettoTelemetry();
        else
        {
            telemetry?.Dispose();
            telemetry = null;
        }
        Save();
        Tick();
    }

    private string RpmTelemetryStatus()
    {
        if (telemetry is null) return "转速遥测已关闭";
        if (telemetry.Read() is { } rpm) return $"{telemetry.Status} · {rpm.Current} / {rpm.Maximum} RPM";
        return telemetry.Status;
    }

    private void ShowZoomSettings()
    {
        bool wasHidden = !IsVisible;
        if (wasHidden)
        {
            Show();
            lastFrame = null;
        }

        var original = new Rect(Left, Top, Width, Height);
        var work = GetZoomWorkArea();
        double maximum = MaximumSizeIn(work);
        var dialog = new ZoomSettings(Width / DefaultPetSize * 100,
            Math.Min(MinimumPetSize, maximum) / DefaultPetSize * 100,
            maximum / DefaultPetSize * 100,
            percent => SetPetSize(DefaultPetSize * percent / 100, original, work)) { Owner = this };
        dialog.Left = original.Left + original.Width / 2 > work.Left + work.Width / 2
            ? work.Left + 12
            : Math.Max(work.Left, work.Right - dialog.Width - 12);
        dialog.Top = work.Top + 12;
        if (dialog.ShowDialog() != true)
        {
            Width = original.Width;
            Height = original.Height;
            Left = original.Left;
            Top = original.Top;
        }
        else
        {
            Save();
        }

        if (wasHidden) Hide();
    }

    private Rect GetZoomWorkArea()
    {
        if (source?.CompositionTarget is not { } target) return SystemParameters.WorkArea;
        var area = Forms.Screen.FromHandle(hwnd).WorkingArea;
        var toDip = target.TransformFromDevice;
        return new Rect(toDip.Transform(new Point(area.Left, area.Top)),
            toDip.Transform(new Point(area.Right, area.Bottom)));
    }

    private static double MaximumSizeIn(Rect work) => Math.Min(MaximumPetSize, Math.Min(work.Width, work.Height));

    private void SetPetSize(double size, Rect anchor, Rect work)
    {
        double maximum = MaximumSizeIn(work);
        double effectiveSize = Math.Clamp(size, Math.Min(MinimumPetSize, maximum), maximum);
        Width = Height = effectiveSize;
        bool anchorRight = anchor.Left - work.Left > work.Right - anchor.Right;
        bool anchorBottom = anchor.Top - work.Top > work.Bottom - anchor.Bottom;
        Left = Math.Clamp(anchorRight ? anchor.Right - effectiveSize : anchor.Left,
            work.Left, Math.Max(work.Left, work.Right - effectiveSize));
        Top = Math.Clamp(anchorBottom ? anchor.Bottom - effectiveSize : anchor.Top,
            work.Top, Math.Max(work.Top, work.Bottom - effectiveSize));
    }

    private static Profile LoadProfile()
    {
        try
        {
            if (File.Exists(ProfilePath)) return JsonSerializer.Deserialize<Profile>(File.ReadAllText(ProfilePath), Json) ?? new();
        }
        catch (Exception ex) when (ex is IOException or JsonException or UnauthorizedAccessException) { }
        return new();
    }

    private void Save()
    {
        if (preview) return;
        profile.X = Left;
        profile.Y = Top;
        profile.Size = Width;
        try
        {
            string temporary = ProfilePath + ".tmp";
            File.WriteAllText(temporary, JsonSerializer.Serialize(profile, Json));
            File.Move(temporary, ProfilePath, overwrite: true);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            tray.ShowBalloonTip(2000, Title, "无法保存桌宠设置。", Forms.ToolTipIcon.Warning);
        }
    }

    private void Cleanup()
    {
        ready = false;
        timer.Stop();
        coach.Dispose();
        Save();
        tray.Visible = false;
        tray.Dispose();
        web.Dispose();
        inputs.Dispose();
        telemetry?.Dispose();
    }

    [DllImport("user32.dll")] private static extern int GetWindowLong(IntPtr window, int index);
    [DllImport("user32.dll")] private static extern int SetWindowLong(IntPtr window, int index, int value);
}
