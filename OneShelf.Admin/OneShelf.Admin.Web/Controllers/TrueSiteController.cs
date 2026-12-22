using HarmonyDB.Shelf.Model.Admin;
using HarmonyDB.Shelf.Model.True;
using Microsoft.AspNetCore.Mvc;
using OneShelf.Admin.Web.ShelfAdmin;

namespace OneShelf.Admin.Web.Controllers;

/// <summary>
/// The site True: its requests for songs, and the songs of its home page, through the shelf's internal admin API.
/// </summary>
[ShelfUnavailable]
public class TrueSiteController(ShelfAdminClient shelf) : Controller
{
    private const string MessageKey = "ShelfMessage";
    private const string ErrorKey = "ShelfError";

    public async Task<IActionResult> Requests(CancellationToken cancellationToken)
        => View(await shelf.GetTrueRequestsAsync(cancellationToken));

    [HttpPost]
    [ValidateAntiForgeryToken]
    public Task<IActionResult> Create(string? song, string? link, string? name, string? comment, AdminTrueRequestState state, bool shown, bool onHome, CancellationToken cancellationToken)
        => ChangeAsync("Added.", () => shelf.CreateTrueRequestAsync(Fields(song, link, name, comment, state, shown, onHome), cancellationToken));

    [HttpPost]
    [ValidateAntiForgeryToken]
    public Task<IActionResult> Save(Guid id, string? song, string? link, string? name, string? comment, AdminTrueRequestState state, bool shown, bool onHome, CancellationToken cancellationToken)
        => ChangeAsync("Saved.", () => shelf.SetTrueRequestAsync(id, Fields(song, link, name, comment, state, shown, onHome), cancellationToken));

    [HttpPost]
    [ValidateAntiForgeryToken]
    public Task<IActionResult> Remove(Guid id, CancellationToken cancellationToken)
        => ChangeAsync("Removed.", () => shelf.RemoveTrueRequestAsync(id, cancellationToken));

    public async Task<IActionResult> Songs(CancellationToken cancellationToken)
        => View(await shelf.GetTrueSongsAsync(cancellationToken));

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Songs(Guid[]? home, CancellationToken cancellationToken)
    {
        try
        {
            await shelf.SetTrueHomeSongsAsync(new() { SongIds = home ?? [] }, cancellationToken);
            TempData[MessageKey] = "Saved.";
        }
        catch (ShelfAdminException e) when (e.Code == TrueErrorCodes.NoSuchSong)
        {
            TempData[ErrorKey] = "Not saved: one of the songs is no longer in the showcase. Here they are as they stand now; tick again.";
        }

        return RedirectToAction(nameof(Songs));
    }

    private static AdminTrueRequestFields Fields(string? song, string? link, string? name, string? comment, AdminTrueRequestState state, bool shown, bool onHome)
        => new() { Song = song ?? string.Empty, Link = link, Name = name, Comment = comment, State = state, Shown = shown, OnHome = onHome };

    private async Task<IActionResult> ChangeAsync(string done, Func<Task> change)
    {
        try
        {
            await change();
            TempData[MessageKey] = done;
        }
        catch (ShelfAdminException e) when (e.Code == TrueErrorCodes.NoSuchRequest)
        {
            TempData[ErrorKey] = "Not done: this request was removed meanwhile.";
        }
        catch (ShelfAdminException e) when (e.Code == TrueErrorCodes.TextMissing)
        {
            TempData[ErrorKey] = "Not saved: the song is empty.";
        }
        catch (ShelfAdminException e) when (e.Code == TrueErrorCodes.TextTooLong)
        {
            TempData[ErrorKey] = $"Not saved: the {e.Details?.GetValueOrDefault("field")} is longer than {e.Details?.GetValueOrDefault("max")} characters.";
        }

        return RedirectToAction(nameof(Requests));
    }
}
