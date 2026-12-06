using System.ComponentModel.DataAnnotations;
using System.IdentityModel.Tokens.Jwt;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SalesManagement.Api.Services;

namespace SalesManagement.Api.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(UserManager<IdentityUser> users, SignInManager<IdentityUser> signIn, AuthTokenService tokens) : ControllerBase
{
    public sealed record LoginRequest([Required, EmailAddress, StringLength(256)] string Email, [Required, StringLength(128, MinimumLength = 1)] string Password);

    [AllowAnonymous, EnableRateLimiting("login"), HttpPost("login")]
    public async Task<IActionResult> Login(LoginRequest request)
    {
        var user = await users.FindByEmailAsync(request.Email.Trim());
        if (user is null || !(await signIn.CheckPasswordSignInAsync(user, request.Password, lockoutOnFailure: true)).Succeeded)
            return Unauthorized(new { message = "Invalid email or password." });
        var (token, expiresAt) = await tokens.CreateAsync(user);
        return Ok(new { accessToken = token, expiresAt });
    }

    [Authorize, HttpGet("me")]
    public async Task<IActionResult> Me()
    {
        var userId = User.FindFirst(JwtRegisteredClaimNames.Sub)?.Value;
        if (string.IsNullOrEmpty(userId)) return Unauthorized();
        var user = await users.FindByIdAsync(userId);
        if (user is null) return Unauthorized();
        return Ok(new { id = user.Id, email = user.Email, roles = await users.GetRolesAsync(user) });
    }

    [Authorize, HttpPost("logout")]
    public IActionResult Logout() => NoContent();
}
