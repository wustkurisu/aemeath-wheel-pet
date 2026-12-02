using System;
using System.IO;
using System.Runtime.InteropServices;

namespace AemeathWheelPet;

internal record Axis(int Index, int Rest, int Full, int Other = -32768)
{
    private double Scale(int value, int endpoint) =>
        endpoint == Rest ? 0 : Math.Clamp((double)(value - Rest) / (endpoint - Rest), 0, 1);

    internal double Pedal(short[]? axes)
    {
        if (!TryRead(axes, out var value)) return 0;
        const double deadzone = .012;
        return Math.Clamp((Scale(value, Full) - deadzone) / (1 - deadzone), 0, 1);
    }

    internal double Steering(short[]? axes)
    {
        if (!TryRead(axes, out var value) || Math.Abs(value - Rest) <= 32) return 0;
        return Scale(value, Full) - Scale(value, Other);
    }

    internal bool TryRead(short[]? axes, out int value)
    {
        bool available = axes is not null && Index >= 0 && Index < axes.Length;
        value = available ? axes![Index] : 0;
        return available;
    }
}

internal record Profile
{
    internal const int DefaultSteeringRange = 540;
    internal const int MinimumSteeringRange = 90;
    internal const int MaximumSteeringRange = 3000;

    public Axis Wheel { get; init; } = new(0, 0, 32767);
    public int SteeringRange { get; set; } = DefaultSteeringRange;
    public Axis Gas { get; init; } = new(2, -32768, 32767);
    public Axis Brake { get; init; } = new(5, -32768, 32767);
    public int ShiftDownButton { get; init; } = 12;
    public int ShiftUpButton { get; init; } = 13;
    public double? X { get; set; }
    public double? Y { get; set; }
    public double Size { get; set; } = 336;
    public bool ClickThrough { get; set; }
    public bool GameRpmEnabled { get; set; } = true;

    internal double ToSteeringDegrees(double axisFraction) => axisFraction * SteeringRange / 2.0;
}

internal readonly record struct InputFrame(bool Connected, double Steering = 0, double Gas = 0,
    double Brake = 0,
    double SteeringDegrees = 0, bool ShiftDown = false, bool ShiftUp = false,
    double? EngineRpm = null, double? EngineMaxRpm = null, double? SpeedKmh = null,
    bool? WheelsUnloaded = null);

internal sealed class Inputs : IDisposable
{
    private const string Sdl = "wheel-sdl";
    private const ushort Moza = 0x346e;
    private IntPtr wheel;
    private long nextScan;
    private short[]? axes;
    private readonly bool initialized;
    internal string? Error { get; }
    internal int WheelButtonCount { get; private set; }

    static Inputs()
    {
        NativeLibrary.SetDllImportResolver(typeof(Inputs).Assembly, (name, _, _) =>
        {
            if (name != Sdl) return IntPtr.Zero;
            var local = Path.Combine(AppContext.BaseDirectory, "SDL3.dll");
            return NativeLibrary.Load(local);
        });
    }

    internal Inputs()
    {
        try
        {
            SDL_SetHint("SDL_JOYSTICK_ALLOW_BACKGROUND_EVENTS", "1");
            initialized = SDL_Init(0x2000);
            if (!initialized) Error = Marshal.PtrToStringUTF8(SDL_GetError()) ?? "SDL 初始化失败";
        }
        catch (Exception ex) when (ex is DllNotFoundException or EntryPointNotFoundException or BadImageFormatException)
        {
            Error = ex.Message;
        }
    }

    internal short[]? ReadAxes()
    {
        Update();
        if (wheel == IntPtr.Zero || axes is null) return null;
        for (int i = 0; i < axes.Length; i++) axes[i] = SDL_GetJoystickAxis(wheel, i);
        return axes;
    }

    internal InputFrame Read(Profile profile)
    {
        var raw = ReadAxes();
        double steering = profile.Wheel.Steering(raw);
        return new(raw is not null, steering, profile.Gas.Pedal(raw), profile.Brake.Pedal(raw),
            SteeringDegrees: profile.ToSteeringDegrees(steering),
            ShiftDown: WheelPressed(profile.ShiftDownButton), ShiftUp: WheelPressed(profile.ShiftUpButton));
    }

    private bool WheelPressed(int button) =>
        wheel != IntPtr.Zero && button >= 0 && button < WheelButtonCount && SDL_GetJoystickButton(wheel, button);

    private void Update()
    {
        if (!initialized) return;
        SDL_UpdateJoysticks();
        if (wheel != IntPtr.Zero && !SDL_JoystickConnected(wheel))
        {
            SDL_CloseJoystick(wheel);
            wheel = IntPtr.Zero;
            axes = null;
            WheelButtonCount = 0;
            nextScan = 0;
        }
        long now = Environment.TickCount64;
        SDL_FlushEvents(0, 0xffff);
        if (now < nextScan || wheel != IntPtr.Zero) return;
        nextScan = now + 850;
        IntPtr list = SDL_GetJoysticks(out int count);
        try
        {
            for (int i = count - 1; i >= 0; i--)
            {
                uint id = unchecked((uint)Marshal.ReadInt32(list, i * sizeof(uint)));
                ushort vendor = SDL_GetJoystickVendorForID(id);
                ushort product = SDL_GetJoystickProductForID(id);
                if (wheel == IntPtr.Zero && vendor == Moza && product is 0x0005 or 0x0015)
                {
                    IntPtr handle = SDL_OpenJoystick(id);
                    if (handle == IntPtr.Zero) continue;
                    int countAxes = SDL_GetNumJoystickAxes(handle);
                    if (countAxes >= 3)
                    {
                        wheel = handle;
                        axes = new short[countAxes];
                        WheelButtonCount = Math.Max(0, SDL_GetNumJoystickButtons(handle));
                        break;
                    }
                    else SDL_CloseJoystick(handle);
                }
            }
        }
        finally { SDL_free(list); }
        SDL_UpdateJoysticks();
    }

    public void Dispose()
    {
        if (!initialized) return;
        if (wheel != IntPtr.Zero) SDL_CloseJoystick(wheel);
        SDL_Quit();
    }

    [DllImport(Sdl)] [return: MarshalAs(UnmanagedType.I1)] private static extern bool SDL_Init(uint flags);
    [DllImport(Sdl)] private static extern IntPtr SDL_GetError();
    [DllImport(Sdl)] private static extern void SDL_Quit();
    [DllImport(Sdl)] [return: MarshalAs(UnmanagedType.I1)] private static extern bool SDL_SetHint(string name, string value);
    [DllImport(Sdl)] private static extern void SDL_UpdateJoysticks();
    [DllImport(Sdl)] private static extern void SDL_FlushEvents(uint minimum, uint maximum);
    [DllImport(Sdl)] private static extern IntPtr SDL_GetJoysticks(out int count);
    [DllImport(Sdl)] private static extern void SDL_free(IntPtr memory);
    [DllImport(Sdl)] private static extern ushort SDL_GetJoystickVendorForID(uint id);
    [DllImport(Sdl)] private static extern ushort SDL_GetJoystickProductForID(uint id);
    [DllImport(Sdl)] private static extern IntPtr SDL_OpenJoystick(uint id);
    [DllImport(Sdl)] private static extern void SDL_CloseJoystick(IntPtr joystick);
    [DllImport(Sdl)] [return: MarshalAs(UnmanagedType.I1)] private static extern bool SDL_JoystickConnected(IntPtr joystick);
    [DllImport(Sdl)] private static extern int SDL_GetNumJoystickAxes(IntPtr joystick);
    [DllImport(Sdl)] private static extern int SDL_GetNumJoystickButtons(IntPtr joystick);
    [DllImport(Sdl)] private static extern short SDL_GetJoystickAxis(IntPtr joystick, int axis);
    [DllImport(Sdl)] [return: MarshalAs(UnmanagedType.I1)] private static extern bool SDL_GetJoystickButton(IntPtr joystick, int button);
}
