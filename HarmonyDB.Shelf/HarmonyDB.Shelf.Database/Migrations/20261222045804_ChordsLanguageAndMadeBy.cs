using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace HarmonyDB.Shelf.Database.Migrations
{
    /// <inheritdoc />
    public partial class ChordsLanguageAndMadeBy : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "language",
                table: "chords",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "made_by",
                table: "chords",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "language",
                table: "chords");

            migrationBuilder.DropColumn(
                name: "made_by",
                table: "chords");
        }
    }
}
