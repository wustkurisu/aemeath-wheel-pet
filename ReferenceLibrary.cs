using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text.Json;

namespace AemeathWheelPet;

// Kept out of the user's timed sessions, including habit/repetition counts.
internal sealed record SharedDrive(string Track, string Car, int Length, double Origin, List<double[]> Points,
    string? Driver, string? Conditions, string? Format)
{
    private const string Version = "Aemeath.ACR.1";
    internal static SharedDrive Read(string file)
    {
        using var stream = File.OpenRead(file);
        if (stream.Length > 4*1024*1024) throw new InvalidDataException("单趟文件上限为 4 MB。");
        var r = JsonSerializer.Deserialize<SharedDrive>(stream);
        if (r == null || (r.Format != null && r.Format != Version) ||
            string.IsNullOrWhiteSpace(r.Track) || string.IsNullOrWhiteSpace(r.Car) ||
            r.Track.Length>80 || r.Car.Length>80 || r.Length is < 100 or > 100000 ||
            Math.Abs(r.Origin)>100000 || r.Driver?.Length>40 || r.Conditions?.Length>80 ||
            r.Points is not { Count: >=10 and <=60000 })
            throw new InvalidDataException("需要爱弥斯导出的单趟 JSON 或原始赛段记录。");
        double prev=-1, distance=0;
        foreach (var p in r.Points)
        {
            if(p is not { Length: 8 } || p.Any(x=>!double.IsFinite(x)) ||
               p[0] < -1000 || p[0] > r.Length+200 || p[1]<=prev || p[1]>7200000 ||
               p[2] is <0 or >600 || p[3] is <0 or >101 || p[4] is <0 or >101 || Math.Abs(p[5])>1.01 ||
               p[6] is <-1 or >8 || p[6]!=Math.Truncate(p[6]) || p[7] is <0 or >100000)
                throw new InvalidDataException("遥测字段或计时异常，请检查原始文件。");
            prev=p[1]; distance=Math.Max(distance,p[0]);
        }
        if(r.Points[0][0]!=0 || r.Points[0][1]!=0 || distance<100)
            throw new InvalidDataException("记录应从起点开始，至少覆盖 100 米。");
        return r with { Driver=string.IsNullOrWhiteSpace(r.Driver)?"未署名":r.Driver.Trim(),
            Conditions=r.Conditions?.Trim()??"", Format=Version };
    }

    internal static string Import(string folder,string file)
    {
        var r=Read(file);
        Directory.CreateDirectory(folder);
        var hash=Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(
            new {r.Track,r.Car,r.Length,r.Origin,r.Points})));
        var dest=Path.Combine(folder,hash+".json");
        if(File.Exists(dest))return "已经收录过这趟，原记录保留。";
        var tmp=dest+".tmp";
        File.WriteAllBytes(tmp,JsonSerializer.SerializeToUtf8Bytes(r));
        File.Move(tmp,dest);
        return $"已收录 {r.Driver} · {r.Car} · {r.Track}。复盘页选同车同赛段后，在「参考趟」里选择。";
    }

    internal static List<SharedDrive> Load(string folder,ref int skipped)
    {
        var all=new List<SharedDrive>();
        if(!Directory.Exists(folder))return all;
        foreach(var file in new DirectoryInfo(folder).GetFiles("*.json").OrderByDescending(f=>f.LastWriteTimeUtc).Take(32))
        {
            try{all.Add(Read(file.FullName));}
            catch(Exception ex) when(ex is JsonException or InvalidDataException or IOException or UnauthorizedAccessException)
            {skipped++;}
        }
        return all;
    }
}
