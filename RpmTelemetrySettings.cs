using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Threading;

namespace AemeathWheelPet;

internal sealed class RpmTelemetrySettings : Window
{
    internal bool ReceiveRpm { get; private set; }

    internal RpmTelemetrySettings(bool receiveRpm, Func<string> readStatus)
    {
        Title = "游戏转速";
        Width = 375;
        SizeToContent = SizeToContent.Height;
        ResizeMode = ResizeMode.NoResize;
        WindowStartupLocation = WindowStartupLocation.CenterScreen;
        ShowInTaskbar = false;
        Topmost = true;
        ReceiveRpm = receiveRpm;

        var layout = new StackPanel { Margin = new Thickness(22) };
        var enabled = new CheckBox { Content = "自动读取游戏转速", IsChecked = receiveRpm };
        layout.Children.Add(enabled);
        layout.Children.Add(new TextBlock
        {
            Text = "支持神力科莎和神力科莎拉力。进入驾驶后自动读取本机遥测。",
            TextWrapping = TextWrapping.Wrap,
            Foreground = Brushes.DimGray,
            Margin = new Thickness(0, 10, 0, 0)
        });
        var status = new TextBlock { Text = readStatus(), Margin = new Thickness(0, 15, 0, 4),
            TextWrapping = TextWrapping.Wrap };
        layout.Children.Add(status);

        var buttons = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right,
            Margin = new Thickness(0, 12, 0, 0) };
        buttons.Children.Add(new Button { Content = "取消", IsCancel = true, Padding = new Thickness(14, 5, 14, 5),
            Margin = new Thickness(0, 0, 8, 0) });
        var apply = new Button { Content = "应用", IsDefault = true, Padding = new Thickness(14, 5, 14, 5) };
        apply.Click += (_, _) =>
        {
            ReceiveRpm = enabled.IsChecked == true;
            DialogResult = true;
        };
        buttons.Children.Add(apply);
        layout.Children.Add(buttons);
        Content = layout;

        var timer = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(250) };
        timer.Tick += (_, _) => status.Text = readStatus();
        Loaded += (_, _) => timer.Start();
        Closed += (_, _) => timer.Stop();
    }
}
