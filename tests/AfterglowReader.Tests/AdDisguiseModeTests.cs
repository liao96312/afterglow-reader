using System.Text.Json;
using AfterglowReader.Reader;

namespace AfterglowReader.Tests;

public sealed class AdDisguiseModeTests
{
    [Fact]
    public void Toggle_EntersAndBlocksSettings()
    {
        var mode = new AdDisguiseMode();

        Assert.False(mode.IsActive);
        Assert.True(mode.CanOpenSettings);
        Assert.True(mode.CanChangeSettings);

        Assert.True(mode.Toggle());

        Assert.True(mode.IsActive);
        Assert.False(mode.CanOpenSettings);
        Assert.False(mode.CanChangeSettings);

        Assert.False(mode.Toggle());

        Assert.False(mode.IsActive);
        Assert.True(mode.CanChangeSettings);
    }

    [Fact]
    public void Enter_Exit_RestoresSnapshotAndKeepsSettingsLockedOnlyWhileActive()
    {
        var mode = new AdDisguiseMode();
        var snapshot = new WindowGeometrySnapshot(12, 34, 480, 320, Topmost: false);

        mode.Enter(snapshot);

        Assert.True(mode.IsActive);
        Assert.False(mode.CanChangeSettings);
        Assert.Equal(snapshot, mode.Snapshot);

        var restored = mode.Exit();

        Assert.Equal(snapshot, restored);
        Assert.False(mode.IsActive);
        Assert.Null(mode.Snapshot);
        Assert.True(mode.CanOpenSettings);
    }

    [Fact]
    public void AdvanceAd_CyclesThroughCatalog()
    {
        var mode = new AdDisguiseMode();
        var first = mode.CurrentAd;

        Assert.Equal("限时秒杀 · 仅剩 2 小时", first.Title);
        Assert.Equal(3, AdDisguiseMode.Catalog.Count);

        var second = mode.AdvanceAd();
        var third = mode.AdvanceAd();
        var wrapped = mode.AdvanceAd();

        Assert.Equal("新客专享红包", second.Title);
        Assert.Equal("免费领 7 天会员", third.Title);
        Assert.Equal(first, wrapped);
    }

    [Fact]
    public void CycleChromeStyle_SwitchesBetweenPromoAndHotnews()
    {
        var mode = new AdDisguiseMode();

        Assert.Equal(AdDisguiseMode.ChromeStylePromo, mode.CurrentChromeStyle);
        Assert.Equal(new[] { AdDisguiseMode.ChromeStylePromo, AdDisguiseMode.ChromeStyleHotnews },
            AdDisguiseMode.ChromeStyles.ToArray());

        Assert.Equal(AdDisguiseMode.ChromeStyleHotnews, mode.CycleChromeStyle());
        Assert.Equal(AdDisguiseMode.ChromeStylePromo, mode.CycleChromeStyle());
    }

    [Fact]
    public void ToScriptPayload_ReflectsActiveStateAndCurrentCreative()
    {
        var mode = new AdDisguiseMode();
        mode.Enter(new WindowGeometrySnapshot(0, 0, 400, 300, true));

        using var document = JsonDocument.Parse(
            JsonSerializer.Serialize(mode.ToScriptPayload(), new JsonSerializerOptions(JsonSerializerDefaults.Web)));
        var root = document.RootElement;

        Assert.True(root.GetProperty("active").GetBoolean());
        Assert.Equal("promo", root.GetProperty("chromeStyle").GetString());
        Assert.Equal("限时秒杀 · 仅剩 2 小时", root.GetProperty("title").GetString());
        Assert.Equal("热点资讯", root.GetProperty("source").GetString());
        Assert.Equal("广告", root.GetProperty("badge").GetString());
        Assert.Equal("今日不再显示", root.GetProperty("dismiss").GetString());
        Assert.Equal("#c41e3a", root.GetProperty("background").GetString());

        mode.CycleChromeStyle();
        using var hotnews = JsonDocument.Parse(
            JsonSerializer.Serialize(mode.ToScriptPayload(), new JsonSerializerOptions(JsonSerializerDefaults.Web)));
        Assert.Equal("hotnews", hotnews.RootElement.GetProperty("chromeStyle").GetString());
    }

    [Fact]
    public void Catalog_UsesCornerPopupSourceNames()
    {
        Assert.Equal(new[] { "热点资讯", "今日推荐", "精选优惠" },
            AdDisguiseMode.Catalog.Select(ad => ad.Source).ToArray());
        Assert.Equal(460, AdDisguiseMode.PopupWidth);
        Assert.Equal(360, AdDisguiseMode.PopupHeight);
    }
}
