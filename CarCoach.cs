using System;
using System.Linq;
using System.Text;

namespace AemeathWheelPet;

// Match ACR model names only. Never infer driven wheels from the gear, steering or throttle.
internal sealed record CarCoach(string Drive, string Tip, string Practice)
{
    private static readonly CarCoach Fiat = new("后驱 · RWD",
        "急弯先直线减速，试着用二挡转。方向还打得多时轻点油，回正后再逐渐加深。",
        "菲亚特 131 的后轮既要驱动也要抓地转弯。先减到能一把转过去的速度，试着稍晚打方向。车头指向出口后，边回正边给油。若车尾开始滑，平顺减油、小幅反打，车身摆正就及时回正。");
    private static readonly CarCoach Rear = new("后驱 · RWD",
        "直线完成主要减速，松刹后平稳转入。先轻油稳住车尾，方向回正再加深油门。",
        "如果一给油车尾就往外摆，下一趟把大油门推迟到回正之后。若没给油就开始甩，检查是否在大幅转向时猛收油、重刹或连降挡。");
    private static readonly CarCoach Front = new("前驱 · FWD",
        "急弯先减速让车头转入。推头时少给油、略回方向，指向出口再加速。",
        "前轮同时负责转向和驱动。若加油后直往弯外走，先减一点油门并略回方向，等前轮重新抓住再给油。下一趟提前完成主要减速。");
    private static readonly CarCoach Four = new("四驱 · AWD",
        "急弯前先把速度降下来，车头转向出口后再渐进给油，别靠四驱硬拉过弯。",
        "先让车头对准出口，逐步增加油门。如果车头往弯外跑，下一趟提早减速一点，观察能否少修一次方向、更早回正。");
    private static readonly CarCoach Other = new("驱动待确认",
        "先直线减速，松刹转入，看见出口后回正给油。",
        "车型表暂未匹配这个名称。先练顺畅通过，确认驱动形式后再针对性调整。");

    internal static CarCoach Identify(string? name)
    {
        if (string.IsNullOrWhiteSpace(name)) return Other;
        string id = new string(name.Normalize(NormalizationForm.FormD).Where(char.IsLetterOrDigit).ToArray()).ToLowerInvariant();
        bool Has(params string[] keys) => keys.Any(k => id.Contains(k, StringComparison.Ordinal));
        if (Has("fiat131abarth","fiatabarth131","abarth131")) return Fiat;
        if (Has("alfaromeogta1300","alpinea110","fiat124","lanciastratos","lanciarally037","lancia037")) return Rear;
        if (Has("minicoopers","lanciafulvia","peugeot306maxi","peugeot208rally4")) return Front;
        if (Has("lanciadeltaintegrale","lanciadeltahfintegrale","lanciadeltas4","audiquattro",
            "subaruimpreza","peugeot206wrc","citroenxsarawrc","volkswagenpolo","vwpologtir5",
            "hyundaii20","skodafabia")) return Four;
        return Other;
    }
}

internal sealed class ModelMonitor
{
    private string? candidate;
    private int count;
    private long lastSeen;
    public string? Name { get; private set; }
    public CarCoach Guide { get; private set; } = CarCoach.Identify(null);
    public string? Observe(StageSample? sample, long now)
    {
        if (sample == null)
        {
            if (now - lastSeen > 2500) { Name = candidate = null; count = 0; }
            return null;
        }
        lastSeen = now;
        string car = sample.Value.Car;
        if (car != candidate) { candidate = car; count = 0; }
        if (car == Name || ++count < 3) return null;
        Name = car;
        Guide = CarCoach.Identify(car);
        // Don't send a Windows notification mid-corner when recording starts late.
        return sample.Value.Ms < 1000 && sample.Value.Speed < 5 ? car + " · " + Guide.Drive : null;
    }
}
