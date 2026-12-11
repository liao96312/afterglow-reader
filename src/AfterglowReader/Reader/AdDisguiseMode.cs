namespace AfterglowReader.Reader;

internal sealed record AdCreative(
    string Source,
    string Badge,
    string Title,
    string Subtitle,
    string Cta,
    string Dismiss,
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
    // Compact corner popup size, close to common adware docks (~460×320) with a bit more
    // height so reading text still fits under the chrome.
    public const double PopupWidth = 460;
    public const double PopupHeight = 360;

    public const string ChromeStylePromo = "promo";
    public const string ChromeStyleHotnews = "hotnews";

    public static IReadOnlyList<string> ChromeStyles { get; } =
    [
        ChromeStylePromo,
        ChromeStyleHotnews
    ];

    public static IReadOnlyList<AdCreative> Catalog { get; } =
    [
        new(
            Source: "热点资讯",
            Badge: "广告",
            Title: "限时秒杀 · 仅剩 2 小时",
            Subtitle: "爆款办公椅低至 3 折，手慢无",
            Cta: "立即抢购",
            Dismiss: "今日不再显示",
            Background: "#c41e3a",
            CtaBackground: "#ffd24a",
            CtaForeground: "#7a3e00"),
        new(
            Source: "今日推荐",
            Badge: "推广",
            Title: "新客专享红包",
            Subtitle: "最高 88 元，今日名额有限",
            Cta: "马上领取",
            Dismiss: "不再提示",
            Background: "#1a6b4a",
            CtaBackground: "#ffffff",
            CtaForeground: "#1a6b4a"),
        new(
            Source: "精选优惠",
            Badge: "广告",
            Title: "免费领 7 天会员",
            Subtitle: "学习 / 影视 / 音乐套餐任选",
            Cta: "免费领取",
            Dismiss: "今日不再显示",
            Background: "#1e3a8a",
            CtaBackground: "#f97316",
            CtaForeground: "#ffffff")
    ];

    private int _adIndex;
    private int _chromeStyleIndex;

    public bool IsActive { get; private set; }

    public int AdIndex => _adIndex;

    public int ChromeStyleIndex => _chromeStyleIndex;

    public AdCreative CurrentAd => Catalog[_adIndex];

    public string CurrentChromeStyle => ChromeStyles[_chromeStyleIndex];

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

    public string CycleChromeStyle()
    {
        _chromeStyleIndex = (_chromeStyleIndex + 1) % ChromeStyles.Count;
        return CurrentChromeStyle;
    }

    public object ToScriptPayload()
        => new
        {
            active = IsActive,
            chromeStyle = CurrentChromeStyle,
            source = CurrentAd.Source,
            badge = CurrentAd.Badge,
            title = CurrentAd.Title,
            subtitle = CurrentAd.Subtitle,
            cta = CurrentAd.Cta,
            dismiss = CurrentAd.Dismiss,
            background = CurrentAd.Background,
            ctaBackground = CurrentAd.CtaBackground,
            ctaForeground = CurrentAd.CtaForeground
        };
}
