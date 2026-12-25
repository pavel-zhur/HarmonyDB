using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace HarmonyDB.Shelf.Database.Migrations
{
    /// <summary>
    /// The kind "timeline" is no longer one of the contract's: the chords that have it are written without it.
    /// </summary>
    public partial class ChordsWithoutTimeline : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
            => migrationBuilder.Sql("UPDATE chords SET kinds = array_remove(kinds, 'timeline') WHERE 'timeline' = ANY(kinds);");

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
        }
    }
}
