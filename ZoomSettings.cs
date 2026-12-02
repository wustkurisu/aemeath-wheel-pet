using System;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;

namespace AemeathWheelPet;

internal sealed class ZoomSettings : Window
{
    internal ZoomSettings(double percent, double minimum, double maximum, Action<double> preview)
    {
        Title = "桌宠缩放";
        Width = 345;
        SizeToContent = SizeToContent.Height;
        ResizeMode = ResizeMode.NoResize;
        WindowStartupLocation = WindowStartupLocation.Manual;
        ShowInTaskbar = false;
        Topmost = true;

        var layout = new StackPanel { Margin = new Thickness(20) };
        var value = new TextBlock { FontSize = 16, Margin = new Thickness(0, 0, 0, 12) };
        var slider = new Slider
        {
            Minimum = minimum,
            Maximum = maximum,
            Value = Math.Clamp(percent, minimum, maximum),
            SmallChange = 1,
            LargeChange = 10,
            IsMoveToPointEnabled = true
        };
        AutomationProperties.SetName(slider, "桌宠大小百分比");
        layout.Children.Add(value);
        layout.Children.Add(slider);
        value.Text = $"大小  {slider.Value:0}%";
        slider.ValueChanged += (_, args) =>
        {
            value.Text = $"大小  {args.NewValue:0}%";
            preview(args.NewValue);
        };

        var buttons = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right,
            Margin = new Thickness(0, 18, 0, 0) };
        var reset = new Button { Content = "恢复 100%", Padding = new Thickness(10, 5, 10, 5),
            Margin = new Thickness(0, 0, 8, 0) };
        reset.Click += (_, _) => slider.Value = Math.Clamp(100, minimum, maximum);
        buttons.Children.Add(reset);
        buttons.Children.Add(new Button { Content = "取消", IsCancel = true, Padding = new Thickness(14, 5, 14, 5),
            Margin = new Thickness(0, 0, 8, 0) });
        var apply = new Button { Content = "应用", IsDefault = true, Padding = new Thickness(14, 5, 14, 5) };
        apply.Click += (_, _) =>
        {
            preview(slider.Value);
            DialogResult = true;
        };
        buttons.Children.Add(apply);
        layout.Children.Add(buttons);
        Content = layout;
    }
}
