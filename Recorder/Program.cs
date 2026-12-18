using AemeathWheelPet;
using System.Text;
using System.Text.Json;

Console.OutputEncoding = Encoding.UTF8;
Console.WriteLine("爱弥斯 / ACR 单趟录制器  ·  Windows x64");
Console.WriteLine("仅在本机读取 ACR 驾驶数据。不会联网、录屏或读取玩家姓名。");
Console.WriteLine("从起点发车，跑完切回此窗口按 Enter 保存。按 Q 可放弃。");
Console.WriteLine("录制时请只开 ACR。重开会结束当前记录，短于 100 米自动重试。");
Console.WriteLine("请把程序放在可写文件夹。只分享你愿意公开的 JSON。");
if(args.Contains("--help")) return;
Console.Write("车手昵称（可留空）> ");
var driver=Console.ReadLine()?.Trim();
Console.Write("天气、路况、轮胎等（可留空）> ");
var conditions=Console.ReadLine()?.Trim();
if(driver?.Length>40 || conditions?.Length>80){
    Console.WriteLine("昵称请控制在 40 字以内，备注请控制在 80 字以内。按 Enter 退出。");
    Console.ReadLine(); return;
}
using var source = new AssettoTelemetry();
var capture = new GuestCapture();
Console.WriteLine("等待 ACR 起点，倒计时前请保持本程序运行。");
long next=0;
while(true){
    if(!Console.IsInputRedirected && Console.KeyAvailable){
        var key=Console.ReadKey(true).Key;
        if(key==ConsoleKey.Q) return;
        if(key==ConsoleKey.Enter && capture.Ready) break;
    }
    var sample=source.ReadStage();
    if(sample.HasValue && capture.Accept(sample.Value)) break;
    if(Environment.TickCount64>=next){
        next=Environment.TickCount64+1000;
        Console.Write(("\r"+capture.Status).PadRight(68));
    }
    Thread.Sleep(50);
}
Console.WriteLine("\n"+capture.Status);
var result=capture.Export(driver,conditions);
try{
    var output=Path.Combine(AppContext.BaseDirectory,"ACR-"+Guid.NewGuid().ToString("N")[..10]+".json");
    using(var file=new FileStream(output,FileMode.CreateNew,FileAccess.Write))
        JsonSerializer.Serialize(file,result);
    Console.WriteLine("已保存到 "+output);
}
catch(Exception ex) when (ex is UnauthorizedAccessException or IOException){
    Console.WriteLine("保存失败，请将程序移到可写目录后再试。"+ex.Message);
}
Console.WriteLine("按 Enter 退出。");
Console.ReadLine();
