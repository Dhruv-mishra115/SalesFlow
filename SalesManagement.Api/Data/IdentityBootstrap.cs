using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace SalesManagement.Api.Data;

public static class IdentityBootstrap
{
    public static async Task<int> RunAsync(IServiceProvider services)
    {
        Console.Write("Initial Admin email: ");
        var email = Console.ReadLine()?.Trim();
        if (string.IsNullOrWhiteSpace(email) || email.Length > 256 || !new System.ComponentModel.DataAnnotations.EmailAddressAttribute().IsValid(email))
        {
            Console.Error.WriteLine("A valid email is required.");
            return 1;
        }
        Console.Write("Initial Admin password (input hidden): ");
        var password = ReadPassword();
        Console.WriteLine();
        if (password.Length < 12 || password.Length > 128)
        {
            Console.Error.WriteLine("Use a password between 12 and 128 characters.");
            return 1;
        }

        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalesDbContext>();
        if (!await db.Database.CanConnectAsync())
        {
            Console.Error.WriteLine("Database is unavailable. Apply the reviewed migration before bootstrapping.");
            return 1;
        }
        if ((await db.Database.GetPendingMigrationsAsync()).Any())
        {
            Console.Error.WriteLine("Database migrations are pending. Review and apply them before bootstrapping.");
            return 1;
        }
        var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
        foreach (var role in new[] { "Admin", "Sales Rep" })
            if (!await roleManager.RoleExistsAsync(role))
            {
                var result = await roleManager.CreateAsync(new IdentityRole(role));
                if (!result.Succeeded) { Console.Error.WriteLine("Could not initialize application roles."); return 1; }
            }

        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<IdentityUser>>();
        var existing = await userManager.FindByEmailAsync(email);
        if (existing is not null)
        {
            if (await userManager.IsInRoleAsync(existing, "Admin"))
            {
                Console.WriteLine("That account is already an Admin; no changes were made.");
                return 0;
            }
            Console.Error.WriteLine("That email already belongs to an account. No role or password was changed.");
            return 1;
        }
        var accounts = await userManager.Users.ToListAsync();

        foreach (var account in accounts)
        {
            if (await userManager.IsInRoleAsync(account, "Admin"))
            {
                Console.Error.WriteLine("An Admin already exists. No additional Admin was created.");
                return 1;
            }
        }
        var user = new IdentityUser { UserName = email, Email = email, EmailConfirmed = true };
        var created = await userManager.CreateAsync(user, password);
        if (!created.Succeeded)
        {
            Console.Error.WriteLine("Admin creation failed. Use a stronger password and retry.");
            return 1;
        }
        var added = await userManager.AddToRoleAsync(user, "Admin");
        if (!added.Succeeded)
        {
            await userManager.DeleteAsync(user);
            Console.Error.WriteLine("Admin role assignment failed; the new account was removed.");
            return 1;
        }
        Console.WriteLine("Initial Admin created.");
        return 0;
    }

    private static string ReadPassword()
    {
        var value = new System.Text.StringBuilder();
        while (true)
        {
            var key = Console.ReadKey(intercept: true);
            if (key.Key == ConsoleKey.Enter) break;
            if (key.Key == ConsoleKey.Backspace && value.Length > 0) value.Length--;
            else if (!char.IsControl(key.KeyChar)) value.Append(key.KeyChar);
        }
        return value.ToString();
    }
}
