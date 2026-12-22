using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace HarmonyDB.Analyses.Database.Migrations
{
    /// <inheritdoc />
    public partial class AnalysisMadeByAndLanguage : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "language",
                table: "analyses",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "made_by",
                table: "analyses",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "language",
                table: "analyses");

            migrationBuilder.DropColumn(
                name: "made_by",
                table: "analyses");
        }
    }
}
