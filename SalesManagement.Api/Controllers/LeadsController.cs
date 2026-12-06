
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using SalesManagement.Api.Data;
using System.Data;
using Npgsql;

namespace SalesManagement.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class LeadsController : ControllerBase
{
    private readonly SalesDbContext _context;

    public LeadsController(SalesDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<Lead>>> GetLeads()
    {
        var leads = await _context.Leads.ToListAsync();
        return Ok(leads);
    }

    [HttpPost]
    public async Task<ActionResult<Lead>> CreateLead(Lead lead)
    {
        if (!IsEditableLeadStatus(lead.Status)) return BadRequest("The lead status is not supported.");
        // IDs are database-owned; never honor a client supplied primary key.
        lead.Id = 0;
        lead.CustomerId = null;
        lead.Customer = null;
        _context.Leads.Add(lead);
        await _context.SaveChangesAsync();

        return CreatedAtAction(nameof(GetLeads), new { id = lead.Id }, lead);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateLead(int id, Lead updatedLead)
    {
        var lead = await _context.Leads.FindAsync(id);
/* #inside the controller this code retrieves records _context.lead shows acces to the lead enitity tolis...c execute the data base query */
        if (lead == null)
        {
            return NotFound();
        }

        if (string.Equals(lead.Status, "Converted", StringComparison.OrdinalIgnoreCase))
            return BadRequest("Converted leads cannot be edited.");
        if (!IsEditableLeadStatus(updatedLead.Status)) return BadRequest("Lead status is not supported.");

        lead.Name = updatedLead.Name;
        lead.Company = updatedLead.Company;
        lead.Email = updatedLead.Email;
        lead.Source = updatedLead.Source;
        lead.Status = updatedLead.Status;

        await _context.SaveChangesAsync();

        return Ok(lead);
    }

    [HttpPost("{id:int}/convert")]
    public async Task<ActionResult<LeadConversionResponse>> ConvertLead(int id, ConvertLeadRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.OpportunityName) || request.OpportunityName.Length > 160 ||
            request.Value < 0 || request.Value > 1000000000000m ||
            !new[] { "Qualification", "Proposal", "Negotiation", "Won", "Lost" }.Contains(request.Stage, StringComparer.OrdinalIgnoreCase))
            return BadRequest("Provide a valid opportunity name, value, and stage.");

        try
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(IsolationLevel.Serializable);
            var lead = await _context.Leads.SingleOrDefaultAsync(item => item.Id == id);
            if (lead == null) return NotFound();
            if (!string.Equals(lead.Status, "Qualified", StringComparison.OrdinalIgnoreCase))
                return Conflict("Only Qualified leads can be converted.");
            if (lead.CustomerId.HasValue || await _context.Opportunities.AnyAsync(item => item.LeadId == lead.Id))
                return Conflict("This lead already has a conversion. Refresh the record before continuing.");

            Customer customer;
            var email = lead.Email.Trim().ToUpperInvariant();
            var company = lead.Company.Trim().ToUpperInvariant();
            var matches = await _context.Customers
                .Where(item => item.Email.ToUpper() == email && item.Company.ToUpper() == company)
                .ToListAsync();
            var activeMatches = matches.Where(item => !item.IsArchived).ToList();
            if (request.CustomerId.HasValue)
            {
                customer = matches.SingleOrDefault(item => item.Id == request.CustomerId.Value)!;
                if (customer == null) return BadRequest("The selected customer is not an exact email and company match for this lead.");
                if (customer.IsArchived) return Conflict("The matching customer is archived. Ask an Admin to restore it before converting this Lead.");
            }
            else if (activeMatches.Count > 1)
            {
                return Conflict("Multiple exact customer matches exist. Select the intended customer and retry.");
            }
            else if (activeMatches.Count == 1)
            {
                customer = activeMatches[0];
            }
            else if (matches.Count > 0)
            {
                return Conflict("An exact matching customer is archived. Ask an Admin to restore it before converting this Lead.");
            }
            else
            {
                customer = new Customer { Name = lead.Name.Trim(), Company = lead.Company.Trim(), Email = lead.Email.Trim(), Status = "Active" };
                _context.Customers.Add(customer);
                await _context.SaveChangesAsync();
            }

            lead.CustomerId = customer.Id;
            lead.Status = "Converted";
            var opportunity = new Opportunity
            {
                Name = request.OpportunityName.Trim(), CustomerId = customer.Id, LeadId = lead.Id,
                Value = request.Value, Stage = request.Stage, ExpectedCloseDate = request.ExpectedCloseDate
            };
            _context.Opportunities.Add(opportunity);
            await _context.SaveChangesAsync();
            await transaction.CommitAsync();
            return Ok(new LeadConversionResponse(lead, customer, opportunity));
        }
        catch (Exception exception) when (IsSerializationFailure(exception))
        {
            return Conflict("This lead was converted concurrently. Refresh the records and try again.");
        }
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeleteLead(int id)
    {
        var lead = await _context.Leads.FindAsync(id);

        if (lead == null)
        {
            return NotFound();
        }

        _context.Leads.Remove(lead);
        await _context.SaveChangesAsync();

        return NoContent();
    }

    private static bool IsEditableLeadStatus(string? status) =>
        new[] { "New", "Contacted", "Qualified", "Disqualified" }
            .Contains(status, StringComparer.OrdinalIgnoreCase);

    private static bool IsSerializationFailure(Exception exception) => exception switch
    {
        PostgresException postgresException => postgresException.SqlState == PostgresErrorCodes.SerializationFailure,
        DbUpdateException { InnerException: PostgresException postgresException } => postgresException.SqlState == PostgresErrorCodes.SerializationFailure,
        _ => false
    };
}

public sealed record ConvertLeadRequest(string OpportunityName, decimal Value, string Stage, DateTime? ExpectedCloseDate, int? CustomerId = null);
public sealed record LeadConversionResponse(Lead Lead, Customer Customer, Opportunity Opportunity);

public class Lead
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Company { get; set; } = "";
    public string Email { get; set; } = "";
    public string Source { get; set; } = "";
    public string Status { get; set; } = "New";
    public int? CustomerId { get; set; }
    public Customer? Customer { get; set; }
}
