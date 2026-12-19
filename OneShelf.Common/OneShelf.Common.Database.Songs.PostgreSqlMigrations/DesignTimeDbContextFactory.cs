using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Microsoft.Extensions.DependencyInjection;

namespace OneShelf.Common.Database.Songs.PostgreSqlMigrations;

/// <summary>
/// For dotnet ef: the context on PostgreSQL, with no database behind it.
/// </summary>
public class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<SongsDatabase>
{
    public SongsDatabase CreateDbContext(string[] args)
    {
        var options = new DbContextOptionsBuilder<SongsDatabase>()
            .UseDatabase(DatabaseProvider.PostgreSql, null, SongsDatabase.PostgreSqlMigrationsAssembly)
            .Options;

        var services = new ServiceCollection()
            .AddLogging()
            .BuildServiceProvider();

        return ActivatorUtilities.CreateInstance<SongsDatabase>(services, options);
    }
}
