using System.Text;
using System.Text.Json.Serialization;
using OneShelf.Common;

namespace HarmonyDB.Common.Representations.OneShelf;

public class NodeHtml : NodeCollectionBase
{
    public const string PreVariableWidthClass = "pre-variable-width";

    public required string Name { get; init; }

    public string? Classes { get; init; }

    /// <summary>
    /// On the sheet's root: the song's keys, when known, in the order they come (the first is the key the song begins in).
    /// The places where the key changes are marks in the text (<see cref="NodeMark"/>).
    /// </summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public IReadOnlyList<SheetKey>? Keys { get; init; }

    /// <summary>
    /// On the sheet's root: the sheet's own bars, when it has them. Its chords and marks may then stand at places in them
    /// (<see cref="NodeChord.Place"/>, <see cref="NodeMark.Place"/>) instead of at seconds.
    /// </summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public SheetTimes? Times { get; init; }

    [JsonIgnore]
    public bool IsBlock { get; set; }

    [JsonIgnore]
    public bool IsVariableWidth => Classes == PreVariableWidthClass;

    public IEnumerable<NodeChord> GetAllChords(RepresentationSettings representationSettings)
    {
        return CreateFinal(representationSettings).TraverseAllChords();
    }

    public string AsLyrics(bool trim = true)
    {
        var final = CreateFinal(new());
        var builder = new StringBuilder();
        final.AppendLyricsTo(builder);
        if (trim)
        {
            return string.Join(Environment.NewLine,
                builder.ToString().Split(new[] { '\r', '\n' },
                    StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries));
        }

        return builder.ToString();
    }

    public string AsHtml(RepresentationSettings representationSettings)
    {
        var final = CreateFinal(representationSettings);
        var builder = new StringBuilder();
        final.AppendHtmlTo(builder, representationSettings, new() { Times = Times });
        return builder.ToString();
    }

    public List<string> AsChords(RepresentationSettings representationSettings)
    {
        var final = CreateFinal(representationSettings, false, false);
        var destination = new List<string>();
        final.AppendChordsTo(destination, representationSettings);
        return destination;
    }

    public string AsOneShelf(RepresentationSettings representationSettings)
    {
        var final = CreateFinal(representationSettings, false);
        var builder = new StringBuilder();

        foreach (var line in final.Children.Select(c => c.NodeLine!))
        {
            // A line of marks alone is not in the text form.
            if (line.TraverseAll().Any(x => x.element is NodeMark)
                && line.TraverseAll().Skip(1).All(x => x.element is NodeMark || x.element is NodeText text && string.IsNullOrWhiteSpace(text.Text)))
                continue;

            var owesWhitespace = false;
            if (line.TraverseAll().Skip(1).All(x =>
                    x.element is NodeText text && (string.IsNullOrWhiteSpace(text.Text) || x.parentsReverse.Any(x => x is NodeChord))
                    || x.element is NodeChord
                    || x.element is NodeNote)
                && line.TraverseAll().Any(x => x.element is NodeChord))
            {
                builder.Append(">");
                owesWhitespace = true;
                line.AppendOneShelfTo(builder, representationSettings, false, ref owesWhitespace, true);
            }
            else if (line.TraverseAll().Skip(1).All(x => x.element is not (NodeChord or NodeLine))
                     && line.Children is [{ NodeHtml: { Name: "b" } or { Name: "div", Classes: "bold-div" } }])
            {
                builder.Append("[");
                owesWhitespace = true;
                foreach (var lineChild in line.Children)
                {
                    lineChild.AsNode().AppendOneShelfTo(builder, representationSettings, false, ref owesWhitespace, false);
                    builder.AppendLine("]");
                }
            }
            else
            {
                line.AppendOneShelfTo(builder, representationSettings, false, ref owesWhitespace, false);
            }
        }
        
        return builder.ToString();
    }

    private NodeHtml CreateFinal(RepresentationSettings representationSettings, bool create5DoubleLines = true, bool create234 = true)
    {
        var final = (NodeHtml)DeepClone();

        // checked before the lines are made, which let go of the times of texts that are only spaces
        foreach (var text in final.TraverseAll().Select(x => x.element).OfType<NodeText>())
            text.CheckEnd();

        final.Fix1_ExtractChordNotes(representationSettings);

        if (create234)
        {
            final.Fix2_ExtractLines();
            final.Fix3_AssignBlockIds();
            final = final.Fix4_NewLines();

            if (create5DoubleLines)
            {
                final.Fix5_CreateDoubleLines(representationSettings);
            }
        }

        return final;
    }

    private NodeHtml Fix4_NewLines()
    {
        var result = (NodeHtml)ShallowClone();

        while (true)
        {
            var (clone, completed) = CloneFixingNewLines();
            var nodeLine = new NodeLine();
            nodeLine.Children.AddRange(clone.Children);
            result.Children.Add(nodeLine.AsChild());

            if (completed) break;
        }

        return result;
    }

    private void Fix5_CreateDoubleLines(RepresentationSettings representationSettings)
    {
        var lines = Children.Select(x => x.AsNode()).Cast<NodeLine>().ToList();
        for (var i = 0; i < lines.Count - 1; i++)
        {
            lines[i].TryInjectTo(lines[i + 1], representationSettings);
        }
    }

    internal override void AppendHtmlTo(StringBuilder builder, RepresentationSettings representationSettings,
        TraversalContext traversalContext)
    {
        if (!string.IsNullOrWhiteSpace(Classes))
        {
            builder.Append('<');
            builder.Append(Name);
            builder.Append(" class='");
            builder.Append(Classes);
            builder.Append("'>");
        }
        else
        {
            builder.Append('<');
            builder.Append(Name);
            builder.Append('>');
        }

        base.AppendHtmlTo(builder, representationSettings, traversalContext);

        builder.Append("</");
        builder.Append(Name);
        builder.Append('>');
    }

    public override NodeBase ShallowClone() => new NodeHtml
    {
        Name = Name,
        Classes = Classes,
        Keys = Keys,
        Times = Times,
    };

    /// <summary>
    /// The song's keys as the sheet is shown: transposed with it, named as its chords are (<see cref="SheetKey.Shown"/>).
    /// </summary>
    public IReadOnlyList<SheetKey>? GetKeys(RepresentationSettings representationSettings)
        => Keys?.Select(x => x.Shown(representationSettings)).ToList();

    public int? GetChordsCount()
    {
	    return TraverseAll().Count(x => x.element is NodeChord);
    }

    public int? GetNodesCount()
    {
	    return TraverseAll().Count();
    }

    public void Fix0_Compress()
    {
        foreach (var nodeCollectionBase in TraverseAll().Select(x => x.element).OfType<NodeCollectionBase>().ToList())
        {
            // The neighbouring texts are joined, unless the later one has its own time (a word heard at its time).
            var newChildren = new List<NodeChild>();
            foreach (var child in nodeCollectionBase.Children)
            {
                if (child.NodeText is { Time: null } text && newChildren.Count > 0 && newChildren[^1].NodeText is { } previous)
                {
                    newChildren[^1] = new NodeText(previous.Text + text.Text) { Time = previous.Time, End = previous.End }.AsChild();
                }
                else
                {
                    newChildren.Add(child);
                }
            }

            if (newChildren.Count != nodeCollectionBase.Children.Count)
            {
                nodeCollectionBase.Children.Clear();
                nodeCollectionBase.Children.AddRange(newChildren);
            }
        }
    }
}