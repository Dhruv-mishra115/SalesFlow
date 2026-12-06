using Microsoft.EntityFrameworkCore;
using SalesManagement.Api.Data;

namespace SalesManagement.Api.Services;

public sealed record NamedCount(string Name, int Count);
public sealed record OpportunityStageSummary(string Stage, int Count, decimal Value);
public sealed record SalesAssistantSummary(
    int LeadCount,
    int CustomerCount,
    IReadOnlyList<NamedCount> QuoteStatuses,
    IReadOnlyList<OpportunityStageSummary> OpportunityStages,
    IReadOnlyList<NamedCount> OrderStatuses,
    int OrderCount,
    decimal OrderTotal);

public sealed class SalesAssistantSummaryService(SalesDbContext db)
{
    public async Task<SalesAssistantSummary> GetAsync(CancellationToken cancellationToken)
    {
        var leadCount = await db.Leads.CountAsync(cancellationToken);
        var customerCount = await db.Customers.CountAsync(cancellationToken);
        var quoteStatuses = await db.Quotes
            .GroupBy(quote => quote.Status)
            .Select(group => new NamedCount(group.Key, group.Count()))
            .ToListAsync(cancellationToken);
        var opportunityStages = await db.Opportunities
            .GroupBy(opportunity => opportunity.Stage)
            .Select(group => new OpportunityStageSummary(group.Key, group.Count(), group.Sum(opportunity => opportunity.Value)))
            .ToListAsync(cancellationToken);
        var orderStatuses = await db.Orders
            .GroupBy(order => order.Status)
            .Select(group => new NamedCount(group.Key, group.Count()))
            .ToListAsync(cancellationToken);
        var orderCount = await db.Orders.CountAsync(cancellationToken);
        var orderTotal = await db.Orders.Select(order => (decimal?)order.TotalAmount).SumAsync(cancellationToken) ?? 0m;

        return new SalesAssistantSummary(
            leadCount,
            customerCount,
            quoteStatuses,
            opportunityStages,
            orderStatuses,
            orderCount,
            orderTotal);
    }
}
