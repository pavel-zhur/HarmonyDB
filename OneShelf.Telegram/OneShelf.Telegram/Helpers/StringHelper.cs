using OneShelf.Telegram.Model;

namespace OneShelf.Telegram.Helpers;

public static class StringHelper
{
    public static Markdown ToMarkdown(this string text) => Markdown.UnsafeFromMarkdownString("\\|#-!.()>+=_[]^~{}".Aggregate(text, (current, character) => current.Replace(character.ToString(), $"\\{character}")));

    public static Markdown Bold(this Markdown text) => Markdown.UnsafeFromMarkdownString($"*{text}*");
    
    public static Markdown Bold(this string text) => text.ToMarkdown().Bold();
}