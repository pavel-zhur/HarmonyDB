using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace OneShelf.Common.Database.Songs.PostgreSqlMigrations.Migrations
{
    /// <inheritdoc />
    public partial class OldLibraryDropped : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ArtistSong");

            migrationBuilder.DropTable(
                name: "ArtistSynonyms");

            migrationBuilder.DropTable(
                name: "Comments");

            migrationBuilder.DropTable(
                name: "Interactions");

            migrationBuilder.DropTable(
                name: "Likes");

            migrationBuilder.DropTable(
                name: "Messages");

            migrationBuilder.DropTable(
                name: "SongContents");

            migrationBuilder.DropTable(
                name: "VisitedChords");

            migrationBuilder.DropTable(
                name: "VisitedSearches");

            migrationBuilder.DropTable(
                name: "LikeCategories");

            migrationBuilder.DropTable(
                name: "Versions");

            migrationBuilder.DropTable(
                name: "Artists");

            migrationBuilder.DropTable(
                name: "Songs");

            migrationBuilder.DropTable(
                name: "SameSongGroups");

            migrationBuilder.DropColumn(
                name: "AuthorizedToUseIllustrationAlterationsTemporarilySince",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "IsAuthorizedToUseIllustrationAlterationsPermanently",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "IsAuthorizedToUseIllustrations",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "ArePdfsAllowed",
                table: "Tenants");

            migrationBuilder.DropColumn(
                name: "LatestUsedIndex",
                table: "Tenants");

            migrationBuilder.DropColumn(
                name: "Tags",
                table: "Tenants");

            migrationBuilder.DropColumn(
                name: "Title",
                table: "Tenants");

            migrationBuilder.AlterDatabase()
                .OldAnnotation("Npgsql:CollationDefinition:case_insensitive", "und-u-ks-level2,und-u-ks-level2,icu,False");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterDatabase()
                .Annotation("Npgsql:CollationDefinition:case_insensitive", "und-u-ks-level2,und-u-ks-level2,icu,False");

            migrationBuilder.AddColumn<DateTime>(
                name: "AuthorizedToUseIllustrationAlterationsTemporarilySince",
                table: "Users",
                type: "timestamp without time zone",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsAuthorizedToUseIllustrationAlterationsPermanently",
                table: "Users",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "IsAuthorizedToUseIllustrations",
                table: "Users",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "ArePdfsAllowed",
                table: "Tenants",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<int>(
                name: "LatestUsedIndex",
                table: "Tenants",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<List<string>>(
                name: "Tags",
                table: "Tenants",
                type: "text[]",
                nullable: false);

            migrationBuilder.AddColumn<string>(
                name: "Title",
                table: "Tenants",
                type: "text",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "Artists",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    TenantId = table.Column<int>(type: "integer", nullable: false),
                    CategoryOverride = table.Column<string>(type: "text", nullable: true),
                    Name = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Artists", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Artists_Tenants_TenantId",
                        column: x => x.TenantId,
                        principalTable: "Tenants",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateTable(
                name: "Interactions",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    UserId = table.Column<long>(type: "bigint", nullable: false),
                    CreatedOn = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    InteractionType = table.Column<string>(type: "text", nullable: false),
                    Serialized = table.Column<string>(type: "text", nullable: false),
                    ShortInfoSerialized = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Interactions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Interactions_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "LikeCategories",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    TenantId = table.Column<int>(type: "integer", nullable: false),
                    UserId = table.Column<long>(type: "bigint", nullable: false),
                    Access = table.Column<string>(type: "text", nullable: false),
                    CssColor = table.Column<string>(type: "text", nullable: false),
                    CssIcon = table.Column<string>(type: "text", nullable: false),
                    Name = table.Column<string>(type: "text", nullable: false, collation: "case_insensitive"),
                    Order = table.Column<int>(type: "integer", nullable: false),
                    PrivateWeight = table.Column<float>(type: "real", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LikeCategories", x => x.Id);
                    table.ForeignKey(
                        name: "FK_LikeCategories_Tenants_TenantId",
                        column: x => x.TenantId,
                        principalTable: "Tenants",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_LikeCategories_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "SameSongGroups",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SameSongGroups", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "VisitedSearches",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    UserId = table.Column<long>(type: "bigint", nullable: false),
                    Query = table.Column<string>(type: "text", nullable: false),
                    SearchedOn = table.Column<DateTime>(type: "timestamp without time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_VisitedSearches", x => x.Id);
                    table.ForeignKey(
                        name: "FK_VisitedSearches_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ArtistSynonyms",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    ArtistId = table.Column<int>(type: "integer", nullable: false),
                    Title = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ArtistSynonyms", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ArtistSynonyms_Artists_ArtistId",
                        column: x => x.ArtistId,
                        principalTable: "Artists",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Songs",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    CreatedByUserId = table.Column<long>(type: "bigint", nullable: false),
                    RedirectToSongId = table.Column<int>(type: "integer", nullable: true),
                    SameSongGroupId = table.Column<int>(type: "integer", nullable: true),
                    TenantId = table.Column<int>(type: "integer", nullable: false),
                    AdditionalKeywords = table.Column<string>(type: "text", nullable: true),
                    CategoryOverride = table.Column<string>(type: "text", nullable: true),
                    CreatedOn = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    FileId = table.Column<string>(type: "text", nullable: true),
                    Index = table.Column<int>(type: "integer", nullable: false),
                    SourceUniqueIdentifier = table.Column<string>(type: "text", nullable: false),
                    Status = table.Column<string>(type: "text", nullable: false),
                    TemplateRating = table.Column<float>(type: "real", nullable: true),
                    Title = table.Column<string>(type: "text", nullable: false),
                    UnparsedTitle = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Songs", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Songs_SameSongGroups_SameSongGroupId",
                        column: x => x.SameSongGroupId,
                        principalTable: "SameSongGroups",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_Songs_Songs_RedirectToSongId",
                        column: x => x.RedirectToSongId,
                        principalTable: "Songs",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_Songs_Tenants_TenantId",
                        column: x => x.TenantId,
                        principalTable: "Tenants",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_Songs_Users_CreatedByUserId",
                        column: x => x.CreatedByUserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "ArtistSong",
                columns: table => new
                {
                    ArtistsId = table.Column<int>(type: "integer", nullable: false),
                    SongsId = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ArtistSong", x => new { x.ArtistsId, x.SongsId });
                    table.ForeignKey(
                        name: "FK_ArtistSong_Artists_ArtistsId",
                        column: x => x.ArtistsId,
                        principalTable: "Artists",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_ArtistSong_Songs_SongsId",
                        column: x => x.SongsId,
                        principalTable: "Songs",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Messages",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    ArtistId = table.Column<int>(type: "integer", nullable: true),
                    SongId = table.Column<int>(type: "integer", nullable: true),
                    TenantId = table.Column<int>(type: "integer", nullable: false),
                    Category = table.Column<string>(type: "text", nullable: true),
                    FileId = table.Column<string>(type: "text", nullable: true),
                    Hash = table.Column<string>(type: "text", nullable: true),
                    MessageId = table.Column<int>(type: "integer", nullable: false),
                    Part = table.Column<string>(type: "text", nullable: true),
                    Type = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Messages", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Messages_Artists_ArtistId",
                        column: x => x.ArtistId,
                        principalTable: "Artists",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_Messages_Songs_SongId",
                        column: x => x.SongId,
                        principalTable: "Songs",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_Messages_Tenants_TenantId",
                        column: x => x.TenantId,
                        principalTable: "Tenants",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateTable(
                name: "SongContents",
                columns: table => new
                {
                    SongId = table.Column<int>(type: "integer", nullable: false),
                    Content = table.Column<byte[]>(type: "bytea", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SongContents", x => x.SongId);
                    table.ForeignKey(
                        name: "FK_SongContents_Songs_SongId",
                        column: x => x.SongId,
                        principalTable: "Songs",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Versions",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    SongId = table.Column<int>(type: "integer", nullable: false),
                    UserId = table.Column<long>(type: "bigint", nullable: false),
                    CollectiveId = table.Column<Guid>(type: "uuid", nullable: true),
                    CollectiveSearchTag = table.Column<int>(type: "integer", nullable: true),
                    CollectiveType = table.Column<string>(type: "text", nullable: true),
                    CreatedOn = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    IsDefaultTemplate = table.Column<bool>(type: "boolean", nullable: false),
                    PublishedSettings = table.Column<string>(type: "text", nullable: true),
                    Uri = table.Column<string>(type: "character varying(1000)", nullable: false, collation: "case_insensitive")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Versions", x => x.Id);
                    table.UniqueConstraint("AK_Versions_Id_SongId", x => new { x.Id, x.SongId });
                    table.ForeignKey(
                        name: "FK_Versions_Songs_SongId",
                        column: x => x.SongId,
                        principalTable: "Songs",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Versions_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "VisitedChords",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    SongId = table.Column<int>(type: "integer", nullable: true),
                    UserId = table.Column<long>(type: "bigint", nullable: false),
                    Artists = table.Column<string>(type: "text", nullable: false),
                    ExternalId = table.Column<string>(type: "text", nullable: true),
                    SearchQuery = table.Column<string>(type: "text", nullable: true),
                    Source = table.Column<string>(type: "text", nullable: true),
                    Title = table.Column<string>(type: "text", nullable: false),
                    Transpose = table.Column<int>(type: "integer", nullable: true),
                    Uri = table.Column<string>(type: "text", nullable: true),
                    ViewedOn = table.Column<DateTime>(type: "timestamp without time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_VisitedChords", x => x.Id);
                    table.ForeignKey(
                        name: "FK_VisitedChords_Songs_SongId",
                        column: x => x.SongId,
                        principalTable: "Songs",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_VisitedChords_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Comments",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    SongId = table.Column<int>(type: "integer", nullable: false),
                    UserId = table.Column<long>(type: "bigint", nullable: false),
                    VersionId = table.Column<int>(type: "integer", nullable: true),
                    CreatedOn = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    Text = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Comments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Comments_Songs_SongId",
                        column: x => x.SongId,
                        principalTable: "Songs",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Comments_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Comments_Versions_VersionId_SongId",
                        columns: x => new { x.VersionId, x.SongId },
                        principalTable: "Versions",
                        principalColumns: new[] { "Id", "SongId" });
                });

            migrationBuilder.CreateTable(
                name: "Likes",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    LikeCategoryId = table.Column<int>(type: "integer", nullable: true),
                    SongId = table.Column<int>(type: "integer", nullable: false),
                    UserId = table.Column<long>(type: "bigint", nullable: false),
                    VersionId = table.Column<int>(type: "integer", nullable: true),
                    CreatedOn = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    Level = table.Column<byte>(type: "smallint", nullable: false),
                    Transpose = table.Column<int>(type: "integer", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Likes", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Likes_LikeCategories_LikeCategoryId",
                        column: x => x.LikeCategoryId,
                        principalTable: "LikeCategories",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_Likes_Songs_SongId",
                        column: x => x.SongId,
                        principalTable: "Songs",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Likes_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Likes_Versions_VersionId_SongId",
                        columns: x => new { x.VersionId, x.SongId },
                        principalTable: "Versions",
                        principalColumns: new[] { "Id", "SongId" });
                });

            migrationBuilder.CreateIndex(
                name: "IX_Artists_Name_TenantId",
                table: "Artists",
                columns: new[] { "Name", "TenantId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Artists_TenantId",
                table: "Artists",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_ArtistSong_SongsId",
                table: "ArtistSong",
                column: "SongsId");

            migrationBuilder.CreateIndex(
                name: "IX_ArtistSynonyms_ArtistId_Title",
                table: "ArtistSynonyms",
                columns: new[] { "ArtistId", "Title" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Comments_SongId",
                table: "Comments",
                column: "SongId");

            migrationBuilder.CreateIndex(
                name: "IX_Comments_UserId_SongId_VersionId",
                table: "Comments",
                columns: new[] { "UserId", "SongId", "VersionId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Comments_VersionId_SongId",
                table: "Comments",
                columns: new[] { "VersionId", "SongId" });

            migrationBuilder.CreateIndex(
                name: "IX_Interactions_InteractionType_CreatedOn",
                table: "Interactions",
                columns: new[] { "InteractionType", "CreatedOn" });

            migrationBuilder.CreateIndex(
                name: "IX_Interactions_UserId",
                table: "Interactions",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_LikeCategories_TenantId",
                table: "LikeCategories",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_LikeCategories_UserId_Name",
                table: "LikeCategories",
                columns: new[] { "UserId", "Name" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Likes_LikeCategoryId",
                table: "Likes",
                column: "LikeCategoryId");

            migrationBuilder.CreateIndex(
                name: "IX_Likes_SongId",
                table: "Likes",
                column: "SongId");

            migrationBuilder.CreateIndex(
                name: "IX_Likes_SongId_UserId_LikeCategoryId",
                table: "Likes",
                columns: new[] { "SongId", "UserId", "LikeCategoryId" },
                unique: true,
                filter: "\"VersionId\" IS NULL")
                .Annotation("Npgsql:NullsDistinct", false);

            migrationBuilder.CreateIndex(
                name: "IX_Likes_UserId_SongId_VersionId_LikeCategoryId",
                table: "Likes",
                columns: new[] { "UserId", "SongId", "VersionId", "LikeCategoryId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Likes_VersionId_SongId",
                table: "Likes",
                columns: new[] { "VersionId", "SongId" });

            migrationBuilder.CreateIndex(
                name: "IX_Messages_ArtistId",
                table: "Messages",
                column: "ArtistId");

            migrationBuilder.CreateIndex(
                name: "IX_Messages_SongId",
                table: "Messages",
                column: "SongId");

            migrationBuilder.CreateIndex(
                name: "IX_Messages_TenantId",
                table: "Messages",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_Messages_Type_ArtistId_Category_Part_SongId",
                table: "Messages",
                columns: new[] { "Type", "ArtistId", "Category", "Part", "SongId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Songs_CreatedByUserId",
                table: "Songs",
                column: "CreatedByUserId");

            migrationBuilder.CreateIndex(
                name: "IX_Songs_Index",
                table: "Songs",
                column: "Index");

            migrationBuilder.CreateIndex(
                name: "IX_Songs_RedirectToSongId",
                table: "Songs",
                column: "RedirectToSongId");

            migrationBuilder.CreateIndex(
                name: "IX_Songs_SameSongGroupId",
                table: "Songs",
                column: "SameSongGroupId");

            migrationBuilder.CreateIndex(
                name: "IX_Songs_SourceUniqueIdentifier",
                table: "Songs",
                column: "SourceUniqueIdentifier",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Songs_TenantId",
                table: "Songs",
                column: "TenantId");

            migrationBuilder.CreateIndex(
                name: "IX_Versions_CollectiveId",
                table: "Versions",
                column: "CollectiveId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Versions_CollectiveSearchTag",
                table: "Versions",
                column: "CollectiveSearchTag");

            migrationBuilder.CreateIndex(
                name: "IX_Versions_SongId_Uri",
                table: "Versions",
                columns: new[] { "SongId", "Uri" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Versions_Uri",
                table: "Versions",
                column: "Uri");

            migrationBuilder.CreateIndex(
                name: "IX_Versions_UserId",
                table: "Versions",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_VisitedChords_SongId",
                table: "VisitedChords",
                column: "SongId");

            migrationBuilder.CreateIndex(
                name: "IX_VisitedChords_UserId",
                table: "VisitedChords",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_VisitedSearches_UserId",
                table: "VisitedSearches",
                column: "UserId");
        }
    }
}
