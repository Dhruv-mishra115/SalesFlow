using Microsoft.EntityFrameworkCore;
using SalesManagement.Api.Controllers;

namespace SalesManagement.Api.Data;

public static class DemoDataSeeder
{
    public static async Task SeedAsync(SalesDbContext db)
    {
        // Idempotent seed: only records with DEMO markers are inserted; existing records are preserved.
        var customers = new[]
        {
            ("Aarav Sharma", "Northstar Technologies", "demo.customer01@example.com", "+91-90000-10001", "Technology"),
            ("Ananya Verma", "BluePeak Retail", "demo.customer02@example.com", "+91-90000-10002", "Retail"),
            ("Rohan Mehta", "Vertex Logistics", "demo.customer03@example.com", "+91-90000-10003", "Logistics"),
            ("Priya Nair", "GreenGrid Energy", "demo.customer04@example.com", "+91-90000-10004", "Energy"),
            ("Kabir Singh", "UrbanNest Realty", "demo.customer05@example.com", "+91-90000-10005", "Real Estate"),
            ("Isha Patel", "BrightPath Education", "demo.customer06@example.com", "+91-90000-10006", "Education"),
            ("Arjun Rao", "CloudHarbor Systems", "demo.customer07@example.com", "+91-90000-10007", "Technology"),
            ("Meera Joshi", "FreshCart Foods", "demo.customer08@example.com", "+91-90000-10008", "Food"),
            ("Vihaan Gupta", "Apex Manufacturing", "demo.customer09@example.com", "+91-90000-10009", "Manufacturing"),
            ("Saanvi Kapoor", "Silverline Healthcare", "demo.customer10@example.com", "+91-90000-10010", "Healthcare"),
            ("Aditya Das", "MetroWave Media", "demo.customer11@example.com", "+91-90000-10011", "Media"),
            ("Diya Iyer", "Summit Finance", "demo.customer12@example.com", "+91-90000-10012", "Finance"),
            ("Kunal Shah", "TerraWorks Consulting", "demo.customer13@example.com", "+91-90000-10013", "Consulting"),
            ("Aditi Mishra", "NovaFleet Mobility", "demo.customer14@example.com", "+91-90000-10014", "Automotive"),
            ("Reyansh Kulkarni", "Cedar & Stone", "demo.customer15@example.com", "+91-90000-10015", "Construction")
        };

        foreach (var x in customers)
            if (!await db.Customers.AnyAsync(c => c.Email == x.Item3))
                db.Customers.Add(new Customer { Name = x.Item1, Company = x.Item2, Email = x.Item3, Phone = x.Item4, Industry = x.Item5, Status = "Active" });
        await db.SaveChangesAsync();

        var products = new[]
        {
            ("SalesFlow CRM License", "DEMO-SKU-001", "Software", 12500m, 120),
            ("Analytics Pro License", "DEMO-SKU-002", "Software", 18500m, 85),
            ("Cloud Backup 1TB", "DEMO-SKU-003", "Cloud Services", 4200m, 200),
            ("Network Security Suite", "DEMO-SKU-004", "Security", 24500m, 45),
            ("Business Laptop", "DEMO-SKU-005", "Hardware", 68500m, 30),
            ("Wireless Access Point", "DEMO-SKU-006", "Networking", 7800m, 60),
            ("Managed Support - Basic", "DEMO-SKU-007", "Support", 9500m, 100),
            ("Managed Support - Premium", "DEMO-SKU-008", "Support", 22500m, 40),
            ("Data Migration Package", "DEMO-SKU-009", "Services", 32000m, 25),
            ("Power BI Enablement", "DEMO-SKU-010", "Analytics", 27500m, 35),
            ("Workflow Automation Pack", "DEMO-SKU-011", "Automation", 16500m, 55),
            ("Endpoint Protection", "DEMO-SKU-012", "Security", 6400m, 150),
            ("Cloud Hosting - Standard", "DEMO-SKU-013", "Cloud Services", 11200m, 75),
            ("Training Workshop", "DEMO-SKU-014", "Training", 14500m, 20),
            ("Implementation Bundle", "DEMO-SKU-015", "Services", 52000m, 15)
        };
        foreach (var x in products)
            if (!await db.Products.AnyAsync(p => p.SKU == x.Item2))
                db.Products.Add(new Product { Name = x.Item1, SKU = x.Item2, Category = x.Item3, Price = x.Item4, Stock = x.Item5, Status = "Active" });
        await db.SaveChangesAsync();

        var leads = new[]
        {
            ("Nikhil Jain", "Orbit Digital", "demo.lead01@example.com", "Website", "New"),
            ("Tara Menon", "Pioneer Stores", "demo.lead02@example.com", "Referral", "Contacted"),
            ("Manav Bansal", "SwiftRoute", "demo.lead03@example.com", "LinkedIn", "Qualified"),
            ("Kavya Reddy", "Sunfield Power", "demo.lead04@example.com", "Website", "New"),
            ("Yash Thakur", "Horizon Homes", "demo.lead05@example.com", "Event", "Contacted"),
            ("Ritika Soni", "LearnSpring", "demo.lead06@example.com", "Referral", "Qualified"),
            ("Siddharth Roy", "PixelForge", "demo.lead07@example.com", "LinkedIn", "New"),
            ("Pooja Kulkarni", "DailyHarvest", "demo.lead08@example.com", "Website", "Contacted"),
            ("Harsh Vardhan", "IronGate Works", "demo.lead09@example.com", "Event", "Qualified"),
            ("Neha Pillai", "CareBridge", "demo.lead10@example.com", "Referral", "New"),
            ("Rahul Sethi", "Wavefront Studios", "demo.lead11@example.com", "Website", "Contacted"),
            ("Simran Kaur", "Pinnacle Credit", "demo.lead12@example.com", "LinkedIn", "Qualified"),
            ("Dev Malhotra", "Fieldstone Advisors", "demo.lead13@example.com", "Event", "New"),
            ("Manya Dubey", "EvoMotion", "demo.lead14@example.com", "Referral", "Contacted"),
            ("Om Prakash", "Crestline Build", "demo.lead15@example.com", "Website", "Qualified")
        };
        foreach (var x in leads)
            if (!await db.Leads.AnyAsync(l => l.Email == x.Item3))
                db.Leads.Add(new Lead { Name = x.Item1, Company = x.Item2, Email = x.Item3, Source = x.Item4, Status = x.Item5 });
        await db.SaveChangesAsync();

        var customerByEmail = (await db.Customers
            .Where(c => c.Email.StartsWith("demo.customer"))
            .ToListAsync()).ToDictionary(c => c.Email);

        var opportunities = new[]
        {
            ("DEMO-OPP-001", "CRM Rollout", "demo.customer01@example.com", 125000m, "Proposal"),
            ("DEMO-OPP-002", "Retail Analytics Upgrade", "demo.customer02@example.com", 85000m, "Negotiation"),
            ("DEMO-OPP-003", "Fleet Tracking Platform", "demo.customer03@example.com", 165000m, "Proposal"),
            ("DEMO-OPP-004", "Energy Reporting Portal", "demo.customer04@example.com", 98000m, "Qualification"),
            ("DEMO-OPP-005", "Property Sales Automation", "demo.customer05@example.com", 142000m, "Negotiation"),
            ("DEMO-OPP-006", "Learning Management Upgrade", "demo.customer06@example.com", 76000m, "Proposal"),
            ("DEMO-OPP-007", "Cloud Infrastructure Setup", "demo.customer07@example.com", 210000m, "Negotiation"),
            ("DEMO-OPP-008", "Inventory Forecasting", "demo.customer08@example.com", 67000m, "Qualification"),
            ("DEMO-OPP-009", "Factory Operations Dashboard", "demo.customer09@example.com", 188000m, "Proposal"),
            ("DEMO-OPP-010", "Clinic Workflow System", "demo.customer10@example.com", 115000m, "Negotiation"),
            ("DEMO-OPP-011", "Media Subscription Platform", "demo.customer11@example.com", 93000m, "Qualification"),
            ("DEMO-OPP-012", "Finance Reporting Suite", "demo.customer12@example.com", 155000m, "Proposal"),
            ("DEMO-OPP-013", "Consulting Resource Planner", "demo.customer13@example.com", 72000m, "Negotiation"),
            ("DEMO-OPP-014", "Mobility Service Portal", "demo.customer14@example.com", 132000m, "Proposal"),
            ("DEMO-OPP-015", "Construction Project Tracker", "demo.customer15@example.com", 108000m, "Qualification")
        };
        foreach (var x in opportunities)
            if (!await db.Opportunities.AnyAsync(o => o.Name.StartsWith(x.Item1)))
                db.Opportunities.Add(new Opportunity
                {
                    Name = $"{x.Item1} - {x.Item2}",
                    CustomerId = customerByEmail[x.Item3].Id,
                    Value = x.Item4,
                    Stage = x.Item5,
                    ExpectedCloseDate = DateTime.UtcNow.Date.AddDays(15 + int.Parse(x.Item1[^3..]) * 2)
                });
        await db.SaveChangesAsync();

        var opportunityByName = (await db.Opportunities
            .Where(o => o.Name.StartsWith("DEMO-OPP-"))
            .ToListAsync()).ToDictionary(o => o.Name[..12]);

        for (var i = 1; i <= 15; i++)
        {
            var quoteNumber = $"DEMO-QT-{i:000}";
            if (!await db.Quotes.AnyAsync(q => q.QuoteNumber == quoteNumber))
            {
                var opportunity = opportunityByName[$"DEMO-OPP-{i:000}"];
                db.Quotes.Add(new Quote
                {
                    QuoteNumber = quoteNumber,
                    OpportunityId = opportunity.Id,
                    Amount = Math.Round(opportunity.Value * (0.82m + (i % 4) * 0.04m), 2),
                    Status = "Approved",
                    CreatedAt = DateTime.UtcNow.AddDays(-i),
                    ValidUntil = DateTime.UtcNow.Date.AddDays(30 + i)
                });
            }
        }
        await db.SaveChangesAsync();

        var quoteByNumber = (await db.Quotes
            .Where(q => q.QuoteNumber.StartsWith("DEMO-QT-"))
            .ToListAsync()).ToDictionary(q => q.QuoteNumber);

        for (var i = 1; i <= 15; i++)
        {
            var orderNumber = $"DEMO-ORD-{i:000}";
            var quote = quoteByNumber[$"DEMO-QT-{i:000}"];
            if (!string.Equals(quote.Status, "Approved", StringComparison.OrdinalIgnoreCase))
                continue;

            var alreadyOrdered = await db.Orders.AnyAsync(o => o.QuoteId == quote.Id);
            var demoOrderExists = await db.Orders.AnyAsync(o => o.OrderNumber == orderNumber);
            if (!alreadyOrdered && !demoOrderExists)
                db.Orders.Add(new Order
                {
                    OrderNumber = orderNumber,
                    QuoteId = quote.Id,
                    TotalAmount = quote.Amount,
                    Status = i % 3 == 0 ? "Confirmed" : "Pending",
                    CreatedAt = DateTime.UtcNow.AddDays(-Math.Max(0, i / 2)),
                    DeliveryDate = DateTime.UtcNow.Date.AddDays(7 + i)
                });
        }
        await db.SaveChangesAsync();

        Console.WriteLine("Demo data seeding finished.");
        Console.WriteLine($"Demo customers: {await db.Customers.CountAsync(c => c.Email.StartsWith("demo.customer"))}");
        Console.WriteLine($"Demo leads: {await db.Leads.CountAsync(l => l.Email.StartsWith("demo.lead"))}");
        Console.WriteLine($"Demo products: {await db.Products.CountAsync(p => p.SKU.StartsWith("DEMO-SKU-"))}");
        Console.WriteLine($"Demo opportunities: {await db.Opportunities.CountAsync(o => o.Name.StartsWith("DEMO-OPP-"))}");
        Console.WriteLine($"Demo quotes: {await db.Quotes.CountAsync(q => q.QuoteNumber.StartsWith("DEMO-QT-"))}");
        Console.WriteLine($"Demo orders: {await db.Orders.CountAsync(o => o.OrderNumber.StartsWith("DEMO-ORD-"))}");
    }
}
