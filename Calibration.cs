using System;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Threading;

namespace AemeathWheelPet;

internal sealed class Calibration : Window
{
    private readonly Inputs inputs;
    private readonly Profile profile;
    private readonly TextBlock instructions = new() { TextWrapping = TextWrapping.Wrap, FontSize = 16 };
    private readonly TextBlock axisText = new() { Margin = new Thickness(0, 14, 0, 16), FontSize = 13,
        Foreground = Brushes.DimGray, TextWrapping = TextWrapping.Wrap };
    private readonly Button capture = new() { Content = "记录位置", Padding = new Thickness(16, 7, 16, 7) };
    private readonly DispatcherTimer timer = new() { Interval = TimeSpan.FromMilliseconds(100) };
    private readonly string[] steps =
    {
        "将方向盘回正，松开油门和刹车，再记录位置。",
        "将方向盘转到最右边并保持，再记录位置。",
        "将方向盘转到最左边并保持，再记录位置。",
        "将方向盘回正，踩到底油门并保持，再记录位置。",
        "松开油门，踩到底刹车并保持，再保存校准。"
    };
    private int step;
    private short[]? rest;
    private Axis? steering, gas;
    internal Profile? Result { get; private set; }

    internal Calibration(Inputs inputs, Profile profile)
    {
        this.inputs = inputs;
        this.profile = profile;
        Title = "校准魔爪 R3";
        Width = 465;
        SizeToContent = SizeToContent.Height;
        ResizeMode = ResizeMode.NoResize;
        WindowStartupLocation = WindowStartupLocation.CenterOwner;
        ShowInTaskbar = false;
        Topmost = true;
        var layout = new StackPanel { Margin = new Thickness(24) };
        layout.Children.Add(instructions);
        layout.Children.Add(axisText);
        var footer = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right };
        var cancel = new Button { Content = "取消", Padding = new Thickness(14, 7, 14, 7),
            Margin = new Thickness(0, 0, 8, 0), IsCancel = true };
        footer.Children.Add(cancel);
        footer.Children.Add(capture);
        layout.Children.Add(footer);
        Content = layout;
        capture.Click += (_, _) => Capture();
        timer.Tick += (_, _) => RefreshAxes();
        Closed += (_, _) => timer.Stop();
        ShowStep();
        RefreshAxes();
        timer.Start();
    }

    private void ShowStep()
    {
        instructions.Text = $"{step + 1} / {steps.Length}   {steps[step]}";
        capture.Content = step == steps.Length - 1 ? "保存校准" : "记录位置";
    }

    private void RefreshAxes()
    {
        short[]? raw = inputs.ReadAxes();
        capture.IsEnabled = raw is not null;
        axisText.Text = raw is null
            ? "正在等待魔爪 R3。请连接方向盘并开启底座。"
            : string.Join("   ", raw.Select((value, i) => $"{i}  {value}"));
    }

    private void Capture()
    {
        short[]? raw = inputs.ReadAxes();
        if (raw is null) return;

        switch (step)
        {
            case 0:
                rest = (short[])raw.Clone();
                break;
            case 1:
                steering = FindAxis(raw);
                if (steering is null) { Retry(); return; }
                break;
            case 2:
                if (steering is null || steering.Index >= raw.Length ||
                    Math.Abs(raw[steering.Index] - steering.Rest) < 2500 ||
                    Math.Sign(raw[steering.Index] - steering.Rest) == Math.Sign(steering.Full - steering.Rest))
                {
                    Retry();
                    return;
                }
                steering = steering with { Other = raw[steering.Index] };
                break;
            case 3:
                gas = FindAxis(raw, steering!.Index);
                if (gas is null) { Retry(); return; }
                break;
            case 4:
                var brake = FindAxis(raw, steering!.Index, gas!.Index);
                if (brake is null) { Retry(); return; }
                Result = profile with { Wheel = steering, Gas = gas, Brake = brake };
                DialogResult = true;
                return;
        }
        step++;
        ShowStep();
    }

    private Axis? FindAxis(short[] raw, params int[] excluded)
    {
        if (rest is null || rest.Length != raw.Length) return null;
        int index = -1;
        int delta = 2500;
        for (int i = 0; i < raw.Length; i++)
        {
            if (excluded.Contains(i) || Math.Abs(raw[i] - rest[i]) <= delta) continue;
            index = i;
            delta = Math.Abs(raw[i] - rest[i]);
        }
        return index < 0 ? null : new Axis(index, rest[index], raw[index]);
    }

    private void Retry() => MessageBox.Show(this, "这一步没有读到足够的轴变化。请按提示移动并保持，再点记录。", Title);
}
