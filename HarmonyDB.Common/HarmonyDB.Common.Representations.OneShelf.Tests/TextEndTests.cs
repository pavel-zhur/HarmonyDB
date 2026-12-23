using System.Text.Json;
using System.Text.RegularExpressions;

namespace HarmonyDB.Common.Representations.OneShelf.Tests;

/// <summary>
/// A text's end (until when it is sung) and a word sung in syllables: several texts with no space between them, each
/// with its own time and end.
/// </summary>
public class TextEndTests
{
    private static NodeHtml Sheet(params NodeBase[] nodes)
    {
        var sheet = new NodeHtml { Name = "pre" };
        sheet.Children.AddRange(nodes.Select(x => x.AsChild()));
        return sheet;
    }

    private static NodeChord Chord(string text, double? time = null) => new() { Children = { new NodeText(text).AsChild() }, Time = time };

    private static NodeText Text(string text, double? time = null, double? end = null) => new(text) { Time = time, End = end };

    private static string Visible(string html) => System.Net.WebUtility.HtmlDecode(Regex.Replace(html, "<[^>]+>", string.Empty));

    /// <summary>
    /// "Superman", sung in three syllables, under a chord standing <paramref name="indent"/> characters from the line's start.
    /// </summary>
    private static NodeHtml Superman(int indent) => Sheet(
        Text(new string(' ', indent)), Chord("C", 10.2), Text("\n"),
        Text("Su", 10, 10.2), Text("per", 10.2, 10.5), Text("man", 10.5, 11), Text(" "), Text("flies", 11.5));

    [Fact]
    public void EndRoundTrips()
    {
        const string json = """{"name":"pre","classes":null,"children":[{"nodeText":{"text":"love","time":12.31,"end":12.9}},{"nodeText":{"text":" you","time":13}}]}""";
        var options = new JsonSerializerOptions(JsonSerializerDefaults.Web);
        var sheet = JsonSerializer.Deserialize<NodeHtml>(json, options)!;
        Assert.Equal((12.31, 12.9), (sheet.Children[0].NodeText!.Time, sheet.Children[0].NodeText!.End));
        Assert.Null(sheet.Children[1].NodeText!.End);
        Assert.Equal(json, JsonSerializer.Serialize(sheet, options));
        Assert.Equal(json, JsonSerializer.Serialize((NodeHtml)sheet.DeepClone(), options));
    }

    [Fact]
    public void EndIsDrawnBesideTheTime()
    {
        var html = Sheet(Text("love", 12.31, 12.9), Text(" you", 13)).AsHtml(new());
        Assert.Contains("<span data-time='12.31' data-end='12.9'>love</span>", html);
        Assert.Contains("<span data-time='13'> you</span>", html);
    }

    [Fact]
    public void EndGoesWithItsTextIntoLinesAndJoins()
    {
        var html = Sheet(Text("\nla", 1, 2)).AsHtml(new());
        Assert.Contains("<span data-time='1' data-end='2'>la</span>", html);

        var sheet = Sheet(Text("la", 1, 2), Text(" "), Text("li", 3, 4));
        sheet.Fix0_Compress();
        Assert.Equal([("la ", (double?)1, (double?)2), ("li", 3, 4)], sheet.Children.Select(x => (x.NodeText!.Text, x.NodeText.Time, x.NodeText.End)));
    }

    [Fact]
    public void SyllablesStayOneWord()
    {
        var sheet = Superman(0);
        var html = sheet.AsHtml(new());

        // nothing stands between the syllables where a line could break
        Assert.Contains("<span data-time='10.2' data-end='10.5'>per</span><span data-time='10.5' data-end='11'>man</span>", html);
        Assert.Equal("CSuperman flies", Visible(html));
        Assert.Equal("Superman flies", sheet.AsLyrics());
        Assert.Contains("Superman flies", sheet.AsOneShelf(new()));
    }

    [Fact]
    public void AChordStandsOverAMiddleSyllable()
    {
        var html = Superman(2).AsHtml(new());
        Assert.Contains(
            "<span data-time='10' data-end='10.2'>Su</span><span class='flying'><span class='flying2'><b class='chord' chord-index='0' chord-custom='' chord-data='[!3!]' data-time='10.2'>C</b></span></span><span data-time='10.2' data-end='10.5'>per</span><span data-time='10.5' data-end='11'>man</span>",
            html);
        Assert.Equal("SuCperman flies", Visible(html));
    }

    [Fact]
    public void AChordInsideASyllableLeavesItsTimeWithItsBeginning()
    {
        var html = Superman(3).AsHtml(new());
        Assert.Contains(
            "<span data-time='10' data-end='10.2'>Su</span><span data-time='10.2' data-end='10.5'>p</span><span class='flying'><span class='flying2'><b class='chord' chord-index='0' chord-custom='' chord-data='[!3!]' data-time='10.2'>C</b></span></span>er<span data-time='10.5' data-end='11'>man</span>",
            html);
    }

    /// <summary>
    /// Refused for any text, also one of spaces alone, whose time the lines let go of.
    /// </summary>
    [Theory]
    [InlineData("la", null, 1.0)]
    [InlineData("la", 2.0, 1.0)]
    [InlineData(" ", null, 1.0)]
    [InlineData("\n", 3.0, 2.0)]
    public void AnEndWithoutItsTimeOrBeforeItIsRefused(string text, double? time, double end)
    {
        var sheet = Sheet(Text(text, time, end));
        Assert.ThrowsAny<Exception>(() => sheet.AsHtml(new()));
        Assert.ThrowsAny<Exception>(() => sheet.AsLyrics());
        Assert.ThrowsAny<Exception>(() => sheet.AsOneShelf(new()));
    }

    [Fact]
    public void AnEndAtItsTimeIsTaken()
    {
        Assert.Contains("<span data-time='2' data-end='2'>la</span>", Sheet(Text("la", 2, 2)).AsHtml(new()));
    }
}
