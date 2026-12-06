using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace SalesManagement.Api.Controllers;

[ApiController]
[Authorize(Roles = "Admin")]
[Route("api/users")]
public sealed class UsersController(UserManager<IdentityUser> users) : ControllerBase
{
    public sealed record CreateSalesRepRequest(
        [Required, EmailAddress, StringLength(256)] string Email,
        [Required, StringLength(128, MinimumLength = 12)] string Password);

    [HttpGet]
    public async Task<IActionResult> List()
    {
        var result = new List<object>();
        foreach (var user in users.Users.OrderBy(user => user.Email))
            result.Add(new { id = user.Id, email = user.Email, roles = await users.GetRolesAsync(user) });
        return Ok(result);
    }

    [HttpPost("sales-reps")]
    public async Task<IActionResult> CreateSalesRep(CreateSalesRepRequest request)
    {
        var user = new IdentityUser { UserName = request.Email.Trim(), Email = request.Email.Trim(), EmailConfirmed = true };
        var created = await users.CreateAsync(user, request.Password);
        if (!created.Succeeded) return BadRequest(new { message = "Account could not be created. Use a unique email and a strong password." });
        var assigned = await users.AddToRoleAsync(user, "Sales Rep");
        if (!assigned.Succeeded)
        {
            await users.DeleteAsync(user);
            return StatusCode(StatusCodes.Status500InternalServerError, new { message = "Account setup failed." });
        }
        return StatusCode(StatusCodes.Status201Created, new { id = user.Id, email = user.Email, roles = new[] { "Sales Rep" } });
    }
}
