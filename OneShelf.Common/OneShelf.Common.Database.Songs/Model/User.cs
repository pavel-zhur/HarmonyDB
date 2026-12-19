using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace OneShelf.Common.Database.Songs.Model;

public class User
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.None)]
    public long Id { get; set; }

    public int TenantId { get; set; }

    public required Tenant Tenant { get; set; }

    public string Title { get; set; } = null!;

    public ICollection<BillingUsage> BillingUsages { get; set; } = null!;

    public required DateTime CreatedOn { get; init; }
}
