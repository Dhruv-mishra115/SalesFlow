
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity;
using SalesManagement.Api.Controllers;
using System.Text.Json.Serialization;

namespace SalesManagement.Api.Data;

public class SalesDbContext : IdentityDbContext<IdentityUser>
{
    public SalesDbContext(DbContextOptions<SalesDbContext> options)
        : base(options)
    {
    }

    public DbSet<Lead> Leads => Set<Lead>();
    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<Opportunity> Opportunities => Set<Opportunity>();
    public DbSet<Quote> Quotes => Set<Quote>();
    public DbSet<Order> Orders => Set<Order>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Customer>()
            .Property(customer => customer.IsArchived)
            .HasDefaultValue(false);

        modelBuilder.Entity<Customer>()
            .HasMany(customer => customer.Opportunities)
            .WithOne(opportunity => opportunity.Customer)
            .HasForeignKey(opportunity => opportunity.CustomerId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<Lead>()
            .HasOne(lead => lead.Customer)
            .WithMany()
            .HasForeignKey(lead => lead.CustomerId)
            .OnDelete(DeleteBehavior.SetNull);

        modelBuilder.Entity<Opportunity>()
            .HasOne(opportunity => opportunity.Lead)
            .WithMany()
            .HasForeignKey(opportunity => opportunity.LeadId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}

public class Customer
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Company { get; set; } = "";
    public string Email { get; set; } = "";
    public string Phone { get; set; } = "";
    public string Industry { get; set; } = "";
    public string Status { get; set; } = "Active";
    public bool IsArchived { get; set; }
    [JsonIgnore]
    public ICollection<Opportunity> Opportunities { get; set; } = new List<Opportunity>();
}

public class Product
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string SKU { get; set; } = "";
    public string Category { get; set; } = "";
    public decimal Price { get; set; }
    public int Stock { get; set; }
    public string Status { get; set; } = "Active";
}

public class Opportunity
{
    public int Id { get; set; }
    public string Name { get; set; } = "";

    public int CustomerId { get; set; }
    public Customer? Customer { get; set; }

    public int? LeadId { get; set; }
    public Lead? Lead { get; set; }

    public decimal Value { get; set; }
    public string Stage { get; set; } = "Qualification";
    public DateTime? ExpectedCloseDate { get; set; }
    public ICollection<Quote> Quotes { get; set; } = new List<Quote>();
}

public class Quote
{
    public int Id { get; set; }

    public string QuoteNumber { get; set; } = "";

    public int OpportunityId { get; set; }
    public Opportunity? Opportunity { get; set; }

    public decimal Amount { get; set; }

    public string Status { get; set; } = "Draft";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? ValidUntil { get; set; }

    public Order? Order { get; set; }
}
public class Order
{
    public int Id { get; set; }

    public string OrderNumber { get; set; } = "";

    public int QuoteId { get; set; }
    public Quote? Quote { get; set; }

    public decimal TotalAmount { get; set; }

    public string Status { get; set; } = "Pending";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? DeliveryDate { get; set; }
}
