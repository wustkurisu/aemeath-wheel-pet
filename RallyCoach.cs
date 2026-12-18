using System;
using System.IO;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Reflection;
using System.Windows.Threading;

namespace AemeathWheelPet;

internal sealed record StageRun(string Track, string Car, int Length, string Started, double Origin,
    List<double[]> Points);

internal sealed class StageRecorder
{
    private readonly string folder;
    private StageRun? run;
    private string? file;
    private StageSample? previous;
    private int savedCount;
    private long lastAdvance;
    public string Status { get; private set; } = "等待从起点发车";
    public StageRecorder(string path) => folder = path;
    internal string Library => Path.Combine(folder, "References");

    public void Poll(StageSample? input, DateTime now)
    {
        long tick = Environment.TickCount64;
        if (input is not StageSample s)
        {
            if (tick - lastAdvance > 3000) Checkpoint();
            return;
        }
        var last = previous;
        if (last is StageSample prior && (s.Track != prior.Track || s.Car != prior.Car ||
            Math.Abs(s.Length - prior.Length) > 2 || s.Ms < prior.Ms - 250 || (s.Ms == 0 && prior.Ms > 0)))
        {
            Checkpoint();
            run = null;
            last = previous = null;
            savedCount = 0;
        }
        if (s.Ms == 0)
        {
            previous = s;
            Status = "起点就绪 · 等待发车";
            return;
        }
        if (last.HasValue && s.Ms <= last.Value.Ms)
        {
            if (tick - lastAdvance > 3000) Checkpoint();
            return;
        }
        previous = s;
        lastAdvance = tick;
        if (run == null)
        {
            if (s.Ms > 350 || (last == null && s.Ms > 120))
            {
                Status = "已在赛段中 · 下次从起点开始记录";
                return;
            }
            var initial = last ?? s;
            DateTime start = now.AddMilliseconds(-s.Ms);
            file = Path.Combine(folder, start.ToString("yyyyMMdd-HHmmss-fff") + "-" + Guid.NewGuid().ToString("N")[..6] + ".json");
            run = new(s.Track, s.Car, (int)Math.Round(s.Length), start.ToString("yyyy-MM-dd HH:mm:ss"),
                initial.Position, new());
            run.Points.Add(initial.Point(run.Origin, 0));
        }
        // Keep the original spline position during spins/reversing. The report uses first crossings.
        double meters = s.Position - run.Origin;
        run.Points.Add(s.Point(run.Origin, s.Ms));
        Status = $"记录中 · {run.Track} · {meters / 1000:0.00} km";
    }

    public void Finish()
    {
        Checkpoint();
        run = null;
        previous = null;
        savedCount = 0;
        Status = "等待从起点发车";
    }

    public void Checkpoint()
    {
        if (run == null || file == null || savedCount == run.Points.Count ||
            run.Points.Count < 10 || run.Points.Max(x => x[0]) < 100) return;
        Directory.CreateDirectory(folder);
        File.WriteAllText(file + ".tmp", JsonSerializer.Serialize(run));
        File.Move(file + ".tmp", file, true);
        savedCount = run.Points.Count;
        Status = $"已保存 · {run.Track} · {run.Points.Max(x => x[0])/1000:0.00} km";
    }

    public string Report()
    {
        Checkpoint();
        Directory.CreateDirectory(folder);
        var runs = new List<StageRun>();
        int skipped = 0;
        foreach (var path in Directory.EnumerateFiles(folder, "*.json").OrderByDescending(x => x).Take(32))
        {
            try
            {
                var entry = JsonSerializer.Deserialize<StageRun>(File.ReadAllText(path));
                if (entry?.Points is { Count: > 1 } && entry.Track != null && entry.Car != null &&
                    entry.Points.All(p => p is { Length: 8 })) runs.Add(entry);
                else skipped++;
            }
            catch (JsonException) { skipped++; }
        }
        using var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("Coach.html")!;
        using var reader = new StreamReader(stream);
        using var notes = new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream("CoachInputs.js")!);
        var annotated = runs.Select(r => new { r.Track, r.Car, r.Length, r.Started, r.Origin, r.Points, Guide = CarCoach.Identify(r.Car) });
        var references = SharedDrive.Load(Library,ref skipped);
        string html = reader.ReadToEnd().Replace("/*INPUT_COACH*/", notes.ReadToEnd())
            .Replace("/*LIBRARY*/[]",JsonSerializer.Serialize(references))
            .Replace("/*DATA*/[]", JsonSerializer.Serialize(annotated))
            .Replace("/*SKIPPED*/0", skipped.ToString());
        var output = Path.Combine(folder, "拉力复盘.html");
        File.WriteAllText(output + ".tmp", html);
        File.Move(output + ".tmp", output, true);
        return output;
    }
}

// Independent of the pet's render loop, simulated inputs and visibility.
internal sealed class RallyCoach : IDisposable
{
    private readonly DispatcherTimer timer = new(DispatcherPriority.Background) { Interval = TimeSpan.FromMilliseconds(50) };
    private readonly AssettoTelemetry source = new();
    private readonly StageRecorder recorder;
    internal ModelMonitor Model { get; private set; } = new();
    internal event Action<string, string>? CarAtStart;
    private string? error;
    internal bool Enabled => timer.IsEnabled;
    internal string Status => error ?? (!Enabled ? "未开启记录" : recorder.Status);
    internal RallyCoach(string folder)
    {
        recorder = new(folder);
        timer.Tick += (_, _) =>
        {
            try
            {
                var sample = source.ReadStage();
                if (Model.Observe(sample, Environment.TickCount64) is string title)
                    CarAtStart?.Invoke(title, Model.Guide.Tip);
                recorder.Poll(sample, DateTime.Now);
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or ArgumentException)
            {
                timer.Stop();
                error = "记录暂停 · " + ex.Message;
            }
        };
    }

    internal void Toggle()
    {
        if (Enabled) { Dispose(); return; }
        error = null;
        timer.Start();
    }

    internal string Report() => recorder.Report();
    internal string Import(string file) => SharedDrive.Import(recorder.Library,file);
    public void Dispose()
    {
        timer.Stop();
        Model = new();
        source.Dispose();
        try { recorder.Finish(); }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException) { error = "保存失败 · " + ex.Message; }
    }
}
