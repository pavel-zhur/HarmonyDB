using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OneShelf.Illustrations.Database.PostgreSqlMigrations.Migrations
{
    /// <summary>
    /// The illustrations kept under an old address are re-keyed to the chords' id that address is the alias of, and the
    /// aliases go. An address of one key: its prompts and images take the key. An address of several keys: the first of
    /// them (in ordinal order) takes its rows, each other gets a copy of every prompts and image row, with its copies,
    /// under ids made from the original's id and the key (so a copied image points at the copied prompts). Addresses no
    /// key stands for are left as they are; nothing is deleted. A key with illustrations of its own besides its alias
    /// stops the migration: the shelf never draws under such a key, and merging them could give it two sets of one preset.
    /// Down brings back the empty table only: the re-key is not undone.
    /// </summary>
    public partial class RekeyedToChordsIds : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF EXISTS (
                        SELECT 1 FROM "ShelfAliases" a
                        WHERE EXISTS (SELECT 1 FROM "IllustrationsPrompts" p WHERE p."Url" = a."Key")
                           OR EXISTS (SELECT 1 FROM "Illustrations" i WHERE i."Url" = a."Key")) THEN
                        RAISE EXCEPTION 'A key with an alias has illustrations of its own.';
                    END IF;
                END $$;
                """);

            // an alias whose address has an alias of a key before its own (in ordinal order): its key gets copies
            const string notFirst = """
                EXISTS (SELECT 1 FROM "ShelfAliases" b WHERE b."Url" = a."Url" AND b."Key" COLLATE "C" < a."Key" COLLATE "C")
                """;

            // the copies first, while the rows are still under the address
            migrationBuilder.Sql($"""
                INSERT INTO "IllustrationsPrompts" ("Id", "Url", "Lyrics", "Prompts", "Version", "CreatedOn", "Trace", "SpecialSystemMessage", "CustomSystemMessage", "AlterationKey")
                SELECT md5(p."Id"::text || a."Key")::uuid, a."Key", p."Lyrics", p."Prompts", p."Version", p."CreatedOn", p."Trace", p."SpecialSystemMessage", p."CustomSystemMessage", p."AlterationKey"
                FROM "IllustrationsPrompts" p JOIN "ShelfAliases" a ON a."Url" = p."Url"
                WHERE {notFirst};

                INSERT INTO "Illustrations" ("Id", "Image", "Version", "AttemptIndex", "PhotoIndex", "CreatedOn", "PromptsId", "Url")
                SELECT md5(i."Id"::text || a."Key")::uuid, i."Image", i."Version", i."AttemptIndex", i."PhotoIndex", i."CreatedOn", md5(i."PromptsId"::text || a."Key")::uuid, a."Key"
                FROM "Illustrations" i JOIN "ShelfAliases" a ON a."Url" = i."Url"
                WHERE {notFirst};

                INSERT INTO "IllustrationCopies" ("IllustrationId", "Size", "Image")
                SELECT md5(c."IllustrationId"::text || a."Key")::uuid, c."Size", c."Image"
                FROM "IllustrationCopies" c JOIN "Illustrations" i ON i."Id" = c."IllustrationId" JOIN "ShelfAliases" a ON a."Url" = i."Url"
                WHERE {notFirst};
                """);

            // then the first key of each address takes its rows
            migrationBuilder.Sql($"""
                UPDATE "IllustrationsPrompts" p SET "Url" = a."Key" FROM "ShelfAliases" a
                WHERE a."Url" = p."Url" AND NOT {notFirst};

                UPDATE "Illustrations" i SET "Url" = a."Key" FROM "ShelfAliases" a
                WHERE a."Url" = i."Url" AND NOT {notFirst};
                """);

            migrationBuilder.DropTable(
                name: "ShelfAliases");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ShelfAliases",
                columns: table => new
                {
                    Key = table.Column<string>(type: "text", nullable: false),
                    Url = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ShelfAliases", x => x.Key);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ShelfAliases_Url",
                table: "ShelfAliases",
                column: "Url");
        }
    }
}
