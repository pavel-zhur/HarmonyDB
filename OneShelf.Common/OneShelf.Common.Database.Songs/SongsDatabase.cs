using Microsoft.EntityFrameworkCore;
using OneShelf.Common.Database.Songs.Model;

namespace OneShelf.Common.Database.Songs;

public class SongsDatabase : DbContext
{
    public const string PostgreSqlMigrationsAssembly = "OneShelf.Common.Database.Songs.PostgreSqlMigrations";

    public SongsDatabase(DbContextOptions<SongsDatabase> options) : base(options)
    {
    }

    public required DbSet<Tenant> Tenants { get; set; }

    public required DbSet<User> Users { get; set; }

    public required DbSet<BillingUsage> BillingUsages { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Tenant>()
            .HasMany(x => x.Users)
            .WithOne(x => x.Tenant)
            .OnDelete(DeleteBehavior.NoAction);

        if (Database.IsNpgsql())
        {
            modelBuilder.ApplyPostgreSqlStoreTypes();
        }
    }
}
