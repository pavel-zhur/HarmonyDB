using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace HarmonyDB.Shelf.Database.Migrations
{
    /// <inheritdoc />
    public partial class TrueSite : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "true_requests",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    song = table.Column<string>(type: "text", nullable: false),
                    link = table.Column<string>(type: "text", nullable: true),
                    name = table.Column<string>(type: "text", nullable: true),
                    comment = table.Column<string>(type: "text", nullable: true),
                    state = table.Column<string>(type: "text", nullable: false),
                    shown = table.Column<bool>(type: "boolean", nullable: false),
                    on_home = table.Column<bool>(type: "boolean", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    ip_address = table.Column<string>(type: "text", nullable: true),
                    key_hash = table.Column<byte[]>(type: "bytea", nullable: true),
                    notice_provider = table.Column<string>(type: "text", nullable: true),
                    notice_subject = table.Column<string>(type: "text", nullable: true),
                    notice_display_name = table.Column<string>(type: "text", nullable: true),
                    notice_username = table.Column<string>(type: "text", nullable: true),
                    notice_email = table.Column<string>(type: "text", nullable: true),
                    notice_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_true_requests", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "true_songs",
                columns: table => new
                {
                    song_id = table.Column<Guid>(type: "uuid", nullable: false),
                    visits = table.Column<long>(type: "bigint", nullable: false),
                    on_home = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_true_songs", x => x.song_id);
                    table.ForeignKey(
                        name: "fk_true_songs_playlist_songs_song_id",
                        column: x => x.song_id,
                        principalTable: "playlist_songs",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "true_sign_ins",
                columns: table => new
                {
                    state = table.Column<string>(type: "text", nullable: false),
                    request_id = table.Column<Guid>(type: "uuid", nullable: false),
                    provider = table.Column<string>(type: "text", nullable: false),
                    code_verifier = table.Column<string>(type: "text", nullable: false),
                    nonce = table.Column<string>(type: "text", nullable: false),
                    return_path = table.Column<string>(type: "text", nullable: false),
                    expires_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_true_sign_ins", x => x.state);
                    table.ForeignKey(
                        name: "fk_true_sign_ins_true_requests_request_id",
                        column: x => x.request_id,
                        principalTable: "true_requests",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_true_requests_created_at",
                table: "true_requests",
                column: "created_at");

            migrationBuilder.CreateIndex(
                name: "ix_true_sign_ins_expires_at",
                table: "true_sign_ins",
                column: "expires_at");

            migrationBuilder.CreateIndex(
                name: "ix_true_sign_ins_request_id",
                table: "true_sign_ins",
                column: "request_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "true_sign_ins");

            migrationBuilder.DropTable(
                name: "true_songs");

            migrationBuilder.DropTable(
                name: "true_requests");
        }
    }
}
