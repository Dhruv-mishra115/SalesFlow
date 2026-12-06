
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using SalesManagement.Api.Data;

namespace SalesManagement.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class QuotesController : ControllerBase
{
    private readonly SalesDbContext _context;

    public QuotesController(SalesDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<Quote>>> GetQuotes()
    {
        var quotes = await _context.Quotes
            .Include(q => q.Opportunity)
            .ThenInclude(o => o!.Customer)
            .ToListAsync();

        return Ok(quotes);
    }

    [HttpPost]
    public async Task<ActionResult<Quote>> CreateQuote(Quote quote)
    {
        if (!new[] { "Draft", "Pending" }.Contains(quote.Status, StringComparer.OrdinalIgnoreCase))
        {
            return BadRequest("New quotes must start as Draft or Pending. Admin approval or rejection is a separate action.");
        }

        var opportunity = await _context.Opportunities
            .Include(item => item.Customer)
            .SingleOrDefaultAsync(item => item.Id == quote.OpportunityId);

        if (opportunity == null)
        {
            return BadRequest("The selected opportunity does not exist.");
        }
        if (opportunity.Customer?.IsArchived == true)
            return Conflict("Archived customers cannot be used for new quotes.");

        quote.Opportunity = null;
        quote.Order = null;
        quote.Id = 0;
        quote.CreatedAt = DateTime.UtcNow;

        _context.Quotes.Add(quote);
        await _context.SaveChangesAsync();

        return Ok(quote);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateQuote(int id, Quote updatedQuote)
    {
        var quote = await _context.Quotes.FindAsync(id);

        if (quote == null)
        {
            return NotFound();
        }

        var statusChanged = !string.Equals(quote.Status, updatedQuote.Status, StringComparison.OrdinalIgnoreCase);
        if (statusChanged)
        {
            if (!User.IsInRole("Admin")) return Forbid();
            if (!new[] { "Draft", "Pending" }.Contains(quote.Status, StringComparer.OrdinalIgnoreCase) ||
                !new[] { "Approved", "Rejected" }.Contains(updatedQuote.Status, StringComparer.OrdinalIgnoreCase))
                return BadRequest("Quotes may only move from Draft or Pending to Approved or Rejected.");
        }
        else if (!new[] { "Draft", "Pending", "Approved", "Rejected" }.Contains(updatedQuote.Status, StringComparer.OrdinalIgnoreCase))
        {
            return BadRequest("The quote status is not supported.");
        }

        var isFinalized = new[] { "Approved", "Rejected" }.Contains(quote.Status, StringComparer.OrdinalIgnoreCase);
        if (isFinalized &&
            (quote.QuoteNumber != updatedQuote.QuoteNumber ||
             quote.OpportunityId != updatedQuote.OpportunityId ||
             quote.Amount != updatedQuote.Amount ||
             quote.ValidUntil != updatedQuote.ValidUntil))
        {
            return BadRequest("Approved or rejected quotes cannot be edited.");
        }

        var opportunity = await _context.Opportunities
            .Include(item => item.Customer)
            .SingleOrDefaultAsync(item => item.Id == updatedQuote.OpportunityId);

        if (opportunity == null)
        {
            return BadRequest("The selected opportunity does not exist.");
        }
        if (opportunity.Customer?.IsArchived == true && updatedQuote.OpportunityId != quote.OpportunityId)
            return Conflict("Archived customers cannot be selected for a different quote.");

        quote.QuoteNumber = updatedQuote.QuoteNumber;
        quote.OpportunityId = updatedQuote.OpportunityId;
        quote.Amount = updatedQuote.Amount;
        quote.Status = updatedQuote.Status;
        quote.ValidUntil = updatedQuote.ValidUntil;

        await _context.SaveChangesAsync();

        return Ok(quote);
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteQuote(int id)
    {
        var quote = await _context.Quotes.FindAsync(id);

        if (quote == null)
        {
            return NotFound();
        }

        _context.Quotes.Remove(quote);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}
