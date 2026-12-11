namespace AfterglowReader.Reader;

internal sealed record AdCreative(
    string Badge,
    string Title,
    string Subtitle,
    string Cta,
    string Background,
    string CtaBackground,
    string CtaForeground);

internal sealed record WindowGeometrySnapshot(
    double Left,
    double Top,
    double Width,
    double Height,
    bool Topmost);

/// <summary>
/// In-memory ad-disguise session. Not persisted with reader settings.
/// </summary>
internal sealed class AdDisguiseMode
{
    public static IReadOnlyList<AdCreative> Catalog { get; } =
    [
        new(
            Badge: "广告",
            Title: "限时秒杀 · 仅剩 2 小时",
            Subtitle: "爆款办公椅低至 3 折，手慢无",
            Cta: "立即抢购",
            Background: "#c41e3a",
            CtaBackground: "#ffd24a",
            CtaForeground: "#7a3e00"),
        new(
            Badge: "推广",
            Title: "新客专享红包",
            Subtitle: "最高 88 元，今日名额有限",
            Cta: "马上领取",
            Background: "#1a6b4a",
            CtaBackground: "#ffffff",
            CtaForeground: "#1a6b4a"),
        new(
            Badge: "广告",
            Title: "免费领 7 天会员",
            Subtitle: "学习 / 影视 / 音乐套餐任选",
            Cta: "免费领取",
            Background: "#1e3a8a",
            CtaBackground: "#f97316",
            CtaForeground: "#ffffff")
    ];

    private int _adIndex;

    public bool IsActive { get; private set; }

    public int AdIndex => _adIndex;

    public AdCreative CurrentAd => Catalog[_adIndex];

    public bool CanOpenSettings => !IsActive;

    public bool CanChangeSettings => !IsActive;

    public WindowGeometrySnapshot? Snapshot { get; private set; }

    public bool Toggle()
    {
        IsActive = !IsActive;
        if (!IsActive)
        {
            Snapshot = null;
        }

        return IsActive;
    }

    public void Enter(WindowGeometrySnapshot snapshot)
    {
        Snapshot = snapshot;
        IsActive = true;
    }

    public WindowGeometrySnapshot? Exit()
    {
        var snapshot = Snapshot;
        Snapshot = null;
        IsActive = false;
        return snapshot;
    }

    public AdCreative AdvanceAd()
    {
        _adIndex = (_adIndex + 1) % Catalog.Count;
        return CurrentAd;
    }

    public object ToScriptPayload()
        => new
        {
            active = IsActive,
            badge = CurrentAd.Badge,
            title = CurrentAd.Title,
            subtitle = CurrentAd.Subtitle,
            cta = CurrentAd.Cta,
            background = CurrentAd.Background,
            ctaBackground = CurrentAd.CtaBackground,
            ctaForeground = CurrentAd.CtaForeground
        };
}
