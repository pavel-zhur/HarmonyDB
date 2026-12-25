using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace HarmonyDB.Shelf.Database.Migrations
{
    /// <summary>
    /// The kind "timeline" is no longer one of the contract's: what had it has "arrangement" in its place.
    /// </summary>
    public partial class ChordsWithoutTimeline : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
            => migrationBuilder.Sql("UPDATE chords SET kinds = array_remove(array_remove(kinds, 'timeline'), 'arrangement') || '{arrangement}' WHERE 'timeline' = ANY(kinds);");

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
        }
    }
}
