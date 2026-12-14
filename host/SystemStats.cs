using static Castaway.Native;

namespace Castaway;

/// <summary>The PC readings the island reacts to.</summary>
internal sealed class SystemStats
{
    private long m_LastIdle, m_LastKernel, m_LastUser;
    private readonly string m_Drive;

    public SystemStats(string drive = "C")
    {
        m_Drive = drive;
        GetSystemTimes(out m_LastIdle, out m_LastKernel, out m_LastUser);
    }

    public double Cpu { get; private set; }
    public double DiskFree { get; private set; } = 0.5;
    public double DiskFreeGB { get; private set; }
    public long BinCount { get; private set; }
    public long BinBytes { get; private set; }
    public double UptimeDays => Environment.TickCount64 / 86_400_000.0;
    public double IdleSec
    {
        get
        {
            var lii = new LASTINPUTINFO { cbSize = 8 };
            if (!GetLastInputInfo(ref lii)) return 0;
            return unchecked((uint)Environment.TickCount - lii.dwTime) / 1000.0;
        }
    }

    public void Sample()
    {
        // CPU: busy share of all cores since the last sample (kernel time includes idle).
        if (GetSystemTimes(out long idle, out long kernel, out long user))
        {
            long di = idle - m_LastIdle, dk = kernel - m_LastKernel, du = user - m_LastUser;
            long total = dk + du;
            if (total > 0) Cpu = Math.Clamp(1.0 - (double)di / total, 0, 1);
            m_LastIdle = idle; m_LastKernel = kernel; m_LastUser = user;
        }
        try
        {
            var d = new DriveInfo(m_Drive);
            if (d.IsReady && d.TotalSize > 0)
            {
                DiskFree = (double)d.AvailableFreeSpace / d.TotalSize;
                DiskFreeGB = d.AvailableFreeSpace / 1073741824.0;
            }
        }
        catch (IOException) { }
        var bin = new SHQUERYRBINFO { cbSize = System.Runtime.InteropServices.Marshal.SizeOf<SHQUERYRBINFO>() };
        if (SHQueryRecycleBin(null, ref bin) == 0)
        {
            BinCount = bin.i64NumItems;
            BinBytes = bin.i64Size;
        }
    }

    public object ToMessage() => new
    {
        type = "stats",
        cpu = Math.Round(Cpu, 3),
        diskFree = Math.Round(DiskFree, 4),
        diskFreeGB = Math.Round(DiskFreeGB, 1),
        binCount = BinCount,
        binBytes = BinBytes,
        uptimeDays = Math.Round(UptimeDays, 3),
        idleSec = Math.Round(IdleSec, 1),
    };
}
