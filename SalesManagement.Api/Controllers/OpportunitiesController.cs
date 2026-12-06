
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using SalesManagement.Api.Data;

namespace SalesManagement.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class OpportunitiesController : ControllerBase
{
    private readonly SalesDbContext _context;

    public OpportunitiesController(SalesDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<Opportunity>>> GetOpportunities()
    {
        var opportunities = await _context.Opportunities
            .Include(o => o.Customer)
            .Include(o => o.Lead)
            .ToListAsync();

        return Ok(opportunities);
    }

    [HttpPost]
    public async Task<ActionResult<Opportunity>> CreateOpportunity(Opportunity opportunity)
    {
        var customer = await _context.Customers
            .SingleOrDefaultAsync(c => c.Id == opportunity.CustomerId);

        if (customer == null)
        {
            return BadRequest("The selected customer does not exist.");
        }
        if (customer.IsArchived)
            return Conflict("Archived customers cannot be used for new opportunities.");

        if (!await IsValidLeadLink(opportunity.LeadId, opportunity.CustomerId))
            return BadRequest("The originating lead must be converted and linked to the selected customer.");

        opportunity.Customer = null;
        opportunity.Lead = null;
        opportunity.Id = 0;
        // Do not let a submitted opportunity graph create quotes or orders.
        opportunity.Quotes = new List<Quote>();

        _context.Opportunities.Add(opportunity);
        await _context.SaveChangesAsync();

        return Ok(opportunity);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateOpportunity(int id, Opportunity updatedOpportunity)
    {
        var opportunity = await _context.Opportunities.FindAsync(id);

        if (opportunity == null)
        {
            return NotFound();
        }

        var customer = await _context.Customers
            .SingleOrDefaultAsync(c => c.Id == updatedOpportunity.CustomerId);

        if (customer == null)
        {
            return BadRequest("The selected customer does not exist.");
        }
        if (customer.IsArchived && updatedOpportunity.CustomerId != opportunity.CustomerId)
            return Conflict("Archived customers cannot be selected for a different opportunity.");

        if (opportunity.LeadId.HasValue && opportunity.LeadId != updatedOpportunity.LeadId)
            return BadRequest("An opportunity's originating lead cannot be changed after it is recorded.");
        if (!await IsValidLeadLink(updatedOpportunity.LeadId, updatedOpportunity.CustomerId))
            return BadRequest("The originating lead must be converted and linked to the selected customer.");

        opportunity.Name = updatedOpportunity.Name;
        opportunity.CustomerId = updatedOpportunity.CustomerId;
        opportunity.LeadId = updatedOpportunity.LeadId;
        opportunity.Value = updatedOpportunity.Value;
        opportunity.Stage = updatedOpportunity.Stage;
        opportunity.ExpectedCloseDate = updatedOpportunity.ExpectedCloseDate;

        await _context.SaveChangesAsync();

        return Ok(opportunity);
    }

    private async Task<bool> IsValidLeadLink(int? leadId, int customerId)
    {
        if (!leadId.HasValue) return true;
        return await _context.Leads.AnyAsync(lead => lead.Id == leadId.Value &&
            lead.CustomerId == customerId && lead.Status == "Converted");
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteOpportunity(int id)
    {
        var opportunity = await _context.Opportunities.FindAsync(id);

        if (opportunity == null)
        {
            return NotFound();
        }

        _context.Opportunities.Remove(opportunity);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}
