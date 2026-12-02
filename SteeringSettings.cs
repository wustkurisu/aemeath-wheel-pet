using System;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Threading;

namespace AemeathWheelPet;

internal sealed class SteeringSettings : Window
{
    private readonly Inputs inputs;
    private readonly Profile profile;
    private Axis wheel;
    private readonly ComboBox range = new() { IsEditable = true, Width = 130, HorizontalAlignment = HorizontalAlignment.Left };
    private readonly TextBlock angle = new() { Margin = new Thickness(0, 16, 0, 8), FontSize = 16 };
    private readonly Button center = new() { Content = "将当前位置设为正中", Padding = new Thickness(12, 5, 12, 5),
        HorizontalAlignment = HorizontalAlignment.Left };
    private readonly DispatcherTimer timer = new() { Interval = TimeSpan.FromMilliseconds(80) };
    internal Profile? Result { get; private set; }

    internal SteeringSettings(Inputs inputs, Profile profile)
    {
        this.inputs = inputs;
        this.profile = profile;
        wheel = profile.Wheel;
        Title = "方向盘转角";
        Width = 405;
        SizeToContent = SizeToContent.Height;
        ResizeMode = ResizeMode.NoResize;
        WindowStartupLocation = WindowStartupLocation.CenterOwner;
        ShowInTaskbar = false;
        Topmost = true;

        range.ItemsSource = new[] { "360", "540", "720", "900", "1080" };
        range.Text = profile.SteeringRange.ToString();
        AutomationProperties.SetName(range, "最大转向角（度）");
        var layout = new StackPanel { Margin = new Thickness(24) };
        layout.Children.Add(new TextBlock { Text = "最大转向角（从左打满到右打满，单位为度）", Margin = new Thickness(0, 0, 0, 6) });
        layout.Children.Add(range);
        layout.Children.Add(new TextBlock { Text = "填写与 MOZA Pit House 相同的数值。", Margin = new Thickness(0, 6, 0, 0),
            Foreground = Brushes.DimGray });
        layout.Children.Add(angle);
        layout.Children.Add(center);
        var buttons = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right,
            Margin = new Thickness(0, 18, 0, 0) };
        buttons.Children.Add(new Button { Content = "取消", IsCancel = true, Padding = new Thickness(14, 6, 14, 6),
            Margin = new Thickness(0, 0, 8, 0) });
        var save = new Button { Content = "应用", IsDefault = true, Padding = new Thickness(14, 6, 14, 6) };
        buttons.Children.Add(save);
        layout.Children.Add(buttons);
        Content = layout;

        center.Click += (_, _) =>
        {
            var raw = inputs.ReadAxes();
            if (wheel.TryRead(raw, out int value) && Math.Abs(wheel.Steering(raw)) <= .25)
                wheel = wheel with { Rest = value };
            Refresh();
        };
        save.Click += (_, _) =>
        {
            if (!TryReadRange(out int degrees))
            {
                MessageBox.Show(this, $"请输入 {Profile.MinimumSteeringRange} 到 {Profile.MaximumSteeringRange} 之间的整数。", Title);
                range.Focus();
                return;
            }
            Result = profile with { Wheel = wheel, SteeringRange = degrees };
            DialogResult = true;
        };
        timer.Tick += (_, _) => Refresh();
        Closed += (_, _) => timer.Stop();
        Refresh();
        timer.Start();
    }

    private bool TryReadRange(out int degrees) =>
        int.TryParse(range.Text, out degrees) &&
        degrees is >= Profile.MinimumSteeringRange and <= Profile.MaximumSteeringRange;

    private void Refresh()
    {
        var raw = inputs.ReadAxes();
        bool available = wheel.TryRead(raw, out _);
        double steering = wheel.Steering(raw);
        center.IsEnabled = available && Math.Abs(steering) <= .25;
        angle.Text = available
            ? $"实盘转角  {steering * (TryReadRange(out var degrees) ? degrees : profile.SteeringRange) / 2:+0.0;-0.0;0.0}°"
            : "正在等待魔爪 R3";
    }
}
