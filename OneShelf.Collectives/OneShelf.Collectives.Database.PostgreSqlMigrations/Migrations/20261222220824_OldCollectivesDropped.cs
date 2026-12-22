using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OneShelf.Collectives.Database.PostgreSqlMigrations.Migrations
{
    /// <inheritdoc />
    public partial class OldCollectivesDropped : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Collectives");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Collectives",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedByUserId = table.Column<long>(type: "bigint", nullable: false),
                    DerivedFromUri = table.Column<string>(type: "text", nullable: true),
                    LatestVisibility = table.Column<int>(type: "integer", nullable: false),
                    Versions = table.Column<string>(type: "jsonb", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Collectives", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Collectives_CreatedByUserId",
                table: "Collectives",
                column: "CreatedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_Collectives_LatestVisibility",
                table: "Collectives",
                column: "LatestVisibility");
        }
    }
}
