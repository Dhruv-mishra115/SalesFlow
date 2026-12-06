
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using SalesManagement.Api.Data;
using Npgsql;
using System.Data;

namespace SalesManagement.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class OrdersController : ControllerBase
{
    private readonly SalesDbContext _context;

    public OrdersController(SalesDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<Order>>> GetOrders()
    {
        return await _context.Orders
            .Include(o => o.Quote)
                .ThenInclude(q => q!.Opportunity)
                    .ThenInclude(op => op!.Customer)
            .Include(o => o.Quote)
                .ThenInclude(q => q!.Opportunity)
                    .ThenInclude(op => op!.Lead)
            .OrderByDescending(o => o.CreatedAt)
            .ToListAsync();
    }

    [HttpPost]
    public async Task<ActionResult<Order>> CreateOrder(Order order)
    {
        try
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            var quote = await _context.Quotes
                .Include(item => item.Opportunity)
                    .ThenInclude(item => item!.Customer)
                .FirstOrDefaultAsync(item => item.Id == order.QuoteId);

            if (quote == null)
                return BadRequest("Selected quote was not found.");
            if (!string.Equals(quote.Status, "Approved", StringComparison.OrdinalIgnoreCase))
                return BadRequest("Only approved quotes can be converted into orders.");
            if (quote.Opportunity?.Customer?.IsArchived == true)
                return Conflict("Archived customers cannot be used for new orders.");
            if (await _context.Orders.AnyAsync(o => o.QuoteId == order.QuoteId))
                return BadRequest("This quote already has an order.");

            order.TotalAmount = quote.Amount;
            // The validated QuoteId is authoritative; ignore any client-supplied Quote graph.
            order.Quote = null;
            order.Id = 0;
            order.OrderNumber = string.IsNullOrWhiteSpace(order.OrderNumber)
                ? $"ORD-{DateTime.UtcNow:yyyyMMddHHmmss}"
                : order.OrderNumber;
            order.CreatedAt = DateTime.UtcNow;
            order.Status = "Pending";

            _context.Orders.Add(order);
            await _context.SaveChangesAsync();
            await transaction.CommitAsync();
            return Ok(order);
        }
        catch (Exception exception) when (IsSerializationFailure(exception))
        {
            return Conflict("An order for this quote was created concurrently. Refresh and try again.");
        }
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateOrder(
        int id, Order updatedOrder)
    {
        try
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            var order = await _context.Orders.FindAsync(id);
            if (order == null)
                return NotFound("Order not found.");

            var quote = await _context.Quotes
                .Include(item => item.Opportunity)
                    .ThenInclude(item => item!.Customer)
                .FirstOrDefaultAsync(item => item.Id == updatedOrder.QuoteId);
            if (quote == null)
                return BadRequest("Selected quote was not found.");
            if (!string.Equals(quote.Status, "Approved", StringComparison.OrdinalIgnoreCase))
                return BadRequest("Only approved quotes can be linked to an order.");
            if (quote.Opportunity?.Customer?.IsArchived == true && updatedOrder.QuoteId != order.QuoteId)
                return Conflict("Archived customers cannot be selected for a different order.");
            if (await _context.Orders.AnyAsync(o => o.QuoteId == updatedOrder.QuoteId && o.Id != id))
                return BadRequest("This quote already has another order.");

            if (!IsValidStatusTransition(order.Status, updatedOrder.Status))
                return BadRequest("Order status transition is not allowed. Confirm the order before fulfillment.");

            order.OrderNumber = updatedOrder.OrderNumber;
            order.QuoteId = updatedOrder.QuoteId;
            order.TotalAmount = quote.Amount;
            order.Status = updatedOrder.Status;
            order.DeliveryDate = updatedOrder.DeliveryDate;

            await _context.SaveChangesAsync();
            await transaction.CommitAsync();
            return NoContent();
        }
        catch (Exception exception) when (IsSerializationFailure(exception))
        {
            return Conflict("Another order change conflicted. Refresh and try again.");
        }
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteOrder(int id)
    {
        var order = await _context.Orders.FindAsync(id);

        if (order == null)
            return NotFound();

        _context.Orders.Remove(order);
        await _context.SaveChangesAsync();

        return NoContent();
    }

    private static bool IsSerializationFailure(Exception exception) => exception switch
    {
        PostgresException postgresException => postgresException.SqlState == PostgresErrorCodes.SerializationFailure,
        DbUpdateException { InnerException: PostgresException postgresException } => postgresException.SqlState == PostgresErrorCodes.SerializationFailure,
        _ => false
    };

    private static bool IsValidStatusTransition(string current, string? next)
    {
        var supported = new[] { "Pending", "Confirmed", "Processing", "Shipped", "Delivered", "Cancelled" };
        if (!supported.Contains(next, StringComparer.OrdinalIgnoreCase)) return false;
        // Creation and confirmation are distinct: a Pending order cannot skip its saved Confirmed state to begin fulfillment.
        if (string.Equals(current, "Pending", StringComparison.OrdinalIgnoreCase))
            return new[] { "Pending", "Confirmed", "Cancelled" }.Contains(next, StringComparer.OrdinalIgnoreCase);
        if (string.Equals(current, "Cancelled", StringComparison.OrdinalIgnoreCase))
            return string.Equals(next, "Cancelled", StringComparison.OrdinalIgnoreCase);
        // Preserve flexible fulfillment updates, while preventing an order from being unconfirmed.
        if (string.Equals(next, "Pending", StringComparison.OrdinalIgnoreCase)) return false;
        return supported.Contains(current, StringComparer.OrdinalIgnoreCase);
    }
}
