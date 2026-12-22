namespace OneShelf.Common.Database.Songs.Model;

public class Tenant
{
    public int Id { get; set; }

    public string? PrivateDescription { get; set; }

    public ICollection<User> Users { get; set; } = null!;

    public static string PersonalPrivateDescription(long userId) => $"Personal {userId}";
}
