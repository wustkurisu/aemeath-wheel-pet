using System;
using System.Collections.Generic;
using AemeathWheelPet;
internal sealed class GuestCapture
{
    private StageSample? grid;
    private readonly List<double[]> points=new();
    private double maxDistance;
    public bool Ready=>points.Count>=10 && maxDistance>=100;
    public string Status=>grid is StageSample g
        ? $"{g.Car}  /  {g.Track}  ·  {maxDistance:F0} m  ·  {points.Count} 帧"
        : "等待起点 · 若已在途中，请从起点重新发车";
    public bool Accept(StageSample s)
    {
        if(grid is StageSample prev && (prev.Track!=s.Track || prev.Car!=s.Car ||
            Math.Abs(s.Length-prev.Length)>2 || (points.Count>1 && (s.Ms==0 || s.Ms+250<points[^1][1])))){
            if(Ready)return true;
            grid=null;points.Clear();maxDistance=0;
        }
        if(s.Ms==0){grid=s;return false;}
        if(grid is not StageSample start)return false;
        if(points.Count==0){
            if(s.Ms>350){grid=null;return false;}
            points.Add(start.Point(start.Position,0));
        }
        if(s.Ms<=points[^1][1])return false;
        points.Add(s.Point(start.Position,s.Ms));
        maxDistance=Math.Max(maxDistance,points[^1][0]);
        return points.Count>=60000 && Ready;
    }
    public SharedDrive Export(string? driver,string? conditions)
    {
        if(grid is not StageSample start || !Ready)throw new InvalidOperationException();
        return new(start.Track,start.Car,(int)Math.Round(start.Length),start.Position,points,
            string.IsNullOrWhiteSpace(driver)?"未署名":driver,conditions,"Aemeath.ACR.1");
    }
}
