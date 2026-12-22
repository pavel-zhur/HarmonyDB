namespace HarmonyDB.Shelf.Model.True;

/// <summary>
/// The error codes of the site True.
/// </summary>
public static class TrueErrorCodes
{
    /// <summary>400: a required text is empty (details: <c>field</c>).</summary>
    public const string TextMissing = "text_missing";

    /// <summary>400: a text is longer than allowed (details: <c>field</c>, <c>max</c>).</summary>
    public const string TextTooLong = "text_too_long";

    /// <summary>400: not an e-mail address.</summary>
    public const string EmailInvalid = "email_invalid";

    /// <summary>404: no such request, or the key is not its.</summary>
    public const string NoSuchRequest = "no_such_request";

    /// <summary>404: no such song in the showcase.</summary>
    public const string NoSuchSong = "no_such_song";
}
