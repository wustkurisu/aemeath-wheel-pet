using System;
using System.Diagnostics;
using System.IO;
using System.IO.MemoryMappedFiles;

namespace AemeathWheelPet;

internal readonly record struct DrivingTelemetry(int Current, int Maximum, double? SpeedKmh, bool? WheelsUnloaded);

internal sealed class AssettoTelemetry : IDisposable
{
    // These games share the acpmf mapping names and the first physics/graphics fields.
    private const int PacketIdOffset = 0;
    private const int CurrentRpmOffset = 20;
    private const int SpeedOffset = 28;
    private const int WheelLoadsOffset = 72;
    private const int WheelCount = 4;
    private const int GraphicsStatusOffset = 4;
    private const int LiveStatus = 2;
    private const int StaticMaxRpmOffset = 412;
    private const int RallyCurrentMaxRpmOffset = 588;
    private const long SampleLifetimeMs = 850;
    private const long DiscoveryIntervalMs = 750;
    private const string Waiting = "等待神力科莎或神力科莎拉力进入驾驶";

    private readonly record struct Session(int ProcessId, bool Rally)
    {
        internal string Name => Rally ? "神力科莎拉力" : "神力科莎";
    }

    private Session session;
    private MemoryMappedViewAccessor? physics;
    private MemoryMappedViewAccessor? graphics;
    private MemoryMappedViewAccessor? specs;
    private long nextDiscovery;
    private int? lastPacketId;
    private long? lastAdvance;

    internal string Status { get; private set; } = Waiting;

    internal DrivingTelemetry? Read()
    {
        long now = Environment.TickCount64;
        if (now >= nextDiscovery)
        {
            nextDiscovery = now + DiscoveryIntervalMs;
            Discover();
        }
        if (physics is null || graphics is null || specs is null) return null;

        int graphicsStatus = graphics.ReadInt32(GraphicsStatusOffset);
        // Rally can report AC_OFF while actively publishing physics. The packet watchdog still applies.
        if (graphicsStatus != LiveStatus && !(session.Rally && graphicsStatus == 0))
        {
            lastAdvance = null;
            Status = $"{session.Name} · 等待进入驾驶";
            return null;
        }

        int packet = physics.ReadInt32(PacketIdOffset);
        int rpm = physics.ReadInt32(CurrentRpmOffset);
        int maximum = session.Rally ? physics.ReadInt32(RallyCurrentMaxRpmOffset) : 0;
        if (!ValidMaximum(maximum)) maximum = specs.ReadInt32(StaticMaxRpmOffset);
        if (lastPacketId != packet)
        {
            if (lastPacketId.HasValue) lastAdvance = now;
            lastPacketId = packet;
        }
        if (lastAdvance is not long publishedAt || now - publishedAt >= SampleLifetimeMs)
        {
            Status = $"{session.Name} · 等待实时数据";
            return null;
        }
        if (!ValidMaximum(maximum) || rpm < 0 || rpm > maximum * 1.5)
        {
            Status = $"{session.Name} · 等待车辆转速";
            return null;
        }
        Status = session.Name;
        float speed = physics.ReadSingle(SpeedOffset);
        return new DrivingTelemetry(rpm, maximum, speed is >= 0 and <= 1000 ? speed : null, ReadWheelLoads(physics));
    }

    private void Discover()
    {
        int original = FindProcess("acs");
        if (original == 0) original = FindProcess("acs_x86");
        int rally = FindProcess("acr");
        if (original == 0 && rally == 0)
        {
            CloseMappings();
            session = default;
            Status = Waiting;
            return;
        }
        // Competing games can own the same Windows mappings.
        if ((original != 0 && rally != 0) || FindProcess("acc") != 0 || FindProcess("AC2-Win64-Shipping") != 0)
        {
            CloseMappings();
            session = default;
            Status = "检测到多个共用遥测接口的游戏，请只运行其中一个。";
            return;
        }

        var discovered = new Session(rally != 0 ? rally : original, rally != 0);
        if (session != discovered)
        {
            CloseMappings();
            session = discovered;
        }
        if (physics is not null) return;

        try
        {
            int physicsLength = session.Rally ? RallyCurrentMaxRpmOffset + sizeof(int)
                : WheelLoadsOffset + WheelCount * sizeof(float);
            physics = OpenPage("physics", physicsLength);
            graphics = OpenPage("graphics", GraphicsStatusOffset + sizeof(int));
            specs = OpenPage("static", StaticMaxRpmOffset + sizeof(int));
        }
        catch (FileNotFoundException)
        {
            CloseMappings();
            Status = $"{session.Name} · 等待进入驾驶";
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException or ArgumentException)
        {
            CloseMappings();
            Status = $"{session.Name} · 无法读取共享遥测";
        }
    }

    private static bool ValidMaximum(int rpm) => rpm is >= 100 and <= 100000;

    private static bool? ReadWheelLoads(MemoryMappedViewAccessor view)
    {
        bool unloaded = true;
        for (int wheel = 0; wheel < WheelCount; wheel++)
        {
            float load = view.ReadSingle(WheelLoadsOffset + wheel * sizeof(float));
            if (load is not (>= 0 and <= 120000)) return null;
            unloaded &= load < 70;
        }
        return unloaded;
    }

    private static MemoryMappedViewAccessor OpenPage(string page, int length)
    {
        using var mapping = MemoryMappedFile.OpenExisting($@"Local\acpmf_{page}", MemoryMappedFileRights.Read);
        return mapping.CreateViewAccessor(0, length, MemoryMappedFileAccess.Read);
    }

    private static int FindProcess(string name)
    {
        Process[] processes = Process.GetProcessesByName(name);
        try
        {
            return processes.Length == 0 ? 0 : processes[0].Id;
        }
        finally
        {
            foreach (Process process in processes) process.Dispose();
        }
    }

    private void CloseMappings()
    {
        physics?.Dispose();
        graphics?.Dispose();
        specs?.Dispose();
        physics = graphics = specs = null;
        lastPacketId = null;
        lastAdvance = null;
    }

    public void Dispose()
    {
        CloseMappings();
        session = default;
        nextDiscovery = 0;
        Status = Waiting;
    }
}
