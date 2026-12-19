using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;
using OneShelf.Common.Database;
using OneShelf.Illustrations.Database.Models;
using OneShelf.Illustrations.Database.Services;

namespace OneShelf.Illustrations.Database;

/// <summary>
/// The prompts and the illustrations made by them: each illustration's JPEG and its resized copies, served to browsers.
/// The nested lists and the trace of the prompts are kept in jsonb columns. PostgreSQL only.
/// </summary>
public class IllustrationsDatabase(DbContextOptions<IllustrationsDatabase> options, ImagesProcessor imagesProcessor) : DbContext(options)
{
    public const string PostgreSqlMigrationsAssembly = "OneShelf.Illustrations.Database.PostgreSqlMigrations";

    /// <summary>
    /// The sides of the square copies every illustration has.
    /// </summary>
    public static readonly IReadOnlyList<int> CopySizes = [1024, 512, 256, 128];

    public required DbSet<IllustrationsPrompts> Prompts { get; set; }

    public required DbSet<Illustration> Illustrations { get; set; }

    public required DbSet<IllustrationCopy> IllustrationCopies { get; set; }

    /// <summary>
    /// For each of the new shelf's keys that has illustrations, the first of them (the earliest, as <c>ShelfRead</c> orders
    /// them): one query.
    /// </summary>
    public async Task<List<ShelfCoverRow>> GetShelfCovers(IReadOnlyCollection<string> keys)
    {
        var distinct = keys.Distinct().ToArray();
        return await Database.SqlQuery<ShelfCoverRow>($"""
            SELECT k.key AS "Key", c."Id" AS "Id"
            FROM unnest({distinct}) AS k(key)
            CROSS JOIN LATERAL (
                SELECT i."Id" FROM "Illustrations" i
                WHERE i."Url" = k.key
                ORDER BY i."CreatedOn", i."AttemptIndex", i."PhotoIndex"
                LIMIT 1) c
            """).ToListAsync();
    }

    public sealed class ShelfCoverRow
    {
        public required string Key { get; init; }

        public Guid Id { get; init; }
    }

    public async Task<List<IllustrationsPrompts>> GetPrompts(string? url = null)
    {
        var prompts = Prompts.AsNoTracking();
        if (url != null) prompts = prompts.Where(x => x.Url == url);
        return await prompts.ToListAsync();
    }

    public async Task<List<IllustrationHeader>> GetIllustrationHeaders(string? url = null)
    {
        var illustrations = Illustrations.AsQueryable();
        if (url != null) illustrations = illustrations.Where(x => x.Url == url);
        return await illustrations
            .Select(x => new IllustrationHeader
            {
                CreatedOn = x.CreatedOn,
                AttemptIndex = x.AttemptIndex,
                Id = x.Id,
                PhotoIndex = x.PhotoIndex,
                Url = x.Url,
                PromptsId = x.PromptsId,
            })
            .ToListAsync();
    }

    public async Task<Illustration?> GetIllustration(Guid id)
        => await Illustrations.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id);

    /// <summary>
    /// The JPEG of a copy, null when there is no such illustration or size.
    /// </summary>
    public async Task<byte[]?> GetIllustrationCopy(Guid id, int size)
        => await IllustrationCopies
            .Where(x => x.IllustrationId == id && x.Size == size)
            .Select(x => x.Image)
            .SingleOrDefaultAsync();

    public async Task AddPrompts(IllustrationsPrompts illustrationsPrompts)
    {
        Validator.ValidateObject(illustrationsPrompts, new(illustrationsPrompts));
        Prompts.Add(illustrationsPrompts);
        await SaveChangesAsync();

        // the store hands out snapshots and keeps nothing tracked
        Entry(illustrationsPrompts).State = EntityState.Detached;
    }

    /// <summary>
    /// Adds the illustration with its copies, made here from its image.
    /// </summary>
    public async Task AddIllustration(Illustration illustration)
    {
        Validator.ValidateObject(illustration, new(illustration));

        var copies = CopySizes.Zip(imagesProcessor.Resize(illustration.Image, CopySizes))
            .Select(x => new IllustrationCopy
            {
                IllustrationId = illustration.Id,
                Size = x.First,
                Image = x.Second,
            })
            .ToList();

        Illustrations.Add(illustration);
        IllustrationCopies.AddRange(copies);
        await SaveChangesAsync();

        Entry(illustration).State = EntityState.Detached;
        copies.ForEach(x => Entry(x).State = EntityState.Detached);
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<IllustrationsPrompts>(x =>
        {
            x.ToTable(nameof(IllustrationsPrompts));
            x.Property(x => x.Id).ValueGeneratedNever();
            x.Property(x => x.Prompts).HasJsonbConversion();
            x.Property(x => x.Trace).HasJsonbConversion();
            x.HasIndex(x => x.Url);
        });

        modelBuilder.Entity<Illustration>(x =>
        {
            x.Property(x => x.Id).ValueGeneratedNever();
            x.HasIndex(x => x.Url);
        });

        modelBuilder.Entity<IllustrationCopy>(x =>
        {
            x.HasKey(x => new { x.IllustrationId, x.Size });
            x.HasOne<Illustration>().WithMany().HasForeignKey(x => x.IllustrationId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.ApplyPostgreSqlStoreTypes();
    }
}
