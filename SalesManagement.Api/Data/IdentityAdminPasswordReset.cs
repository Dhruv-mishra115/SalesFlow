using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace SalesManagement.Api.Data;

public static class IdentityAdminPasswordReset
{
    public static async Task<int> RunAsync(IServiceProvider services)
    {
        Console.Write("Existing Admin email (exact): ");
        var email = Console.ReadLine();
        if (string.IsNullOrWhiteSpace(email) || email.Length > 256 || email != email.Trim() ||
            !new System.ComponentModel.DataAnnotations.EmailAddressAttribute().IsValid(email))
        {
            Console.Error.WriteLine("Enter the exact email address for the existing Admin account.");
            return 1;
        }

        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SalesDbContext>();
        if (!await db.Database.CanConnectAsync())
        {
            Console.Error.WriteLine("Database is unavailable. No changes were made.");
            return 1;
        }

        if ((await db.Database.GetPendingMigrationsAsync()).Any())
        {
            Console.Error.WriteLine("Database migrations are pending. No changes were made.");
            return 1;
        }

        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<IdentityUser>>();
        var user = await userManager.FindByEmailAsync(email);
        if (user is null || !string.Equals(user.Email, email, StringComparison.Ordinal))
        {
            Console.Error.WriteLine("No account exists with that exact email. No changes were made.");
            return 1;
        }

        if (!await userManager.IsInRoleAsync(user, "Admin"))
        {
            Console.Error.WriteLine("That account is not an Admin. No changes were made.");
            return 1;
        }

        Console.Write("New Admin password (input hidden): ");
        var password = ReadPassword();
        Console.WriteLine();
        Console.Write("Confirm new password (input hidden): ");
        var confirmation = ReadPassword();
        Console.WriteLine();

        if (!string.Equals(password, confirmation, StringComparison.Ordinal))
        {
            Console.Error.WriteLine("Passwords do not match. No changes were made.");
            return 1;
        }

        var token = await userManager.GeneratePasswordResetTokenAsync(user);
        var result = await userManager.ResetPasswordAsync(user, token, password);
        if (!result.Succeeded)
        {
            Console.Error.WriteLine("Password reset failed. Ensure the password meets the configured Identity policy. No changes were made.");
            return 1;
        }

        Console.WriteLine("The existing Admin password was reset successfully.");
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
