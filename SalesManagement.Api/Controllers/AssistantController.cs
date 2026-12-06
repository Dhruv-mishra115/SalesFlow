using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SalesManagement.Api.Services;

namespace SalesManagement.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/assistant")]
public sealed class AssistantController(
    GeminiAssistantService gemini,
    SalesAssistantSummaryService summaryService) : ControllerBase
{
    public sealed record ConversationMessage(string Role, string Content);
    public sealed record AskRequest(
        [Required, StringLength(1000)] string Question,
        IReadOnlyList<ConversationMessage>? History = null);

    private const int MaximumHistoryMessages = 8;
    private const int MaximumHistoryMessageCharacters = 2000;
    private const int MaximumHistoryCharacters = 8000;
    private static readonly System.Text.RegularExpressions.Regex GreetingPattern = new(
        @"^(hi|hello|hey|good morning|good afternoon|good evening)[!.,\s]*$",
        System.Text.RegularExpressions.RegexOptions.IgnoreCase |
        System.Text.RegularExpressions.RegexOptions.CultureInvariant);
    private static readonly System.Text.RegularExpressions.Regex NameIntroductionPattern = new(
        @"^my name is\s+([A-Za-z][A-Za-z .'-]{0,59}?)[.!?]*$",
        System.Text.RegularExpressions.RegexOptions.IgnoreCase |
        System.Text.RegularExpressions.RegexOptions.CultureInvariant);

    [HttpPost("ask"), EnableRateLimiting("assistant"), RequestSizeLimit(65536)]
    public async Task<IActionResult> Ask(AskRequest request, CancellationToken cancellationToken)
    {
        var question = request.Question?.Trim();
        if (string.IsNullOrWhiteSpace(question))
            return BadRequest(new { message = "Enter a question to continue." });
        if (question.Length > 1000)
            return BadRequest(new { message = "Questions must be 1,000 characters or fewer." });

        var history = request.History ?? Array.Empty<ConversationMessage>();
        if (history.Count > MaximumHistoryMessages || history.Count % 2 != 0 || history.Any(message =>
                message is null ||
                (message.Role != "user" && message.Role != "model") ||
                string.IsNullOrWhiteSpace(message.Content) ||
                message.Content.Length > MaximumHistoryMessageCharacters) ||
            history.Where((message, index) => message.Role != (index % 2 == 0 ? "user" : "model")).Any() ||
            history.Sum(message => message.Content.Length) > MaximumHistoryCharacters)
            return BadRequest(new { message = "Conversation context is invalid or too long. Start a new conversation and try again." });

        if (TryCreateLocalReply(question, out var localAnswer))
            return Ok(new { answer = localAnswer, source = "local" });

        try
        {
            var summary = await summaryService.GetAsync(cancellationToken);
            var conversation = history
                .Select(message => new GeminiConversationMessage(message.Role, message.Content))
                .ToArray();
            var answer = await gemini.GenerateAnswerAsync(question, summary, conversation, cancellationToken);
            return Ok(new { answer, source = "gemini" });
        }
        catch (GeminiRateLimitException)
        {
            return StatusCode(StatusCodes.Status503ServiceUnavailable,
                new { message = "The AI service is busy. Please try again shortly." });
        }
        catch (GeminiServiceException)
        {
            return StatusCode(StatusCodes.Status503ServiceUnavailable,
                new { message = "The AI service is temporarily unavailable. Please try again shortly." });
        }
    }

    private static bool TryCreateLocalReply(string question, out string answer)
    {
        if (GreetingPattern.IsMatch(question))
        {
            answer = "Hi! I can help with your sales overview, or answer general questions. What would you like to know?";
            return true;
        }

        var nameMatch = NameIntroductionPattern.Match(question);
        if (nameMatch.Success)
        {
            var name = nameMatch.Groups[1].Value.Trim().TrimEnd('.', ',', '!', '?');
            if (name.Length > 0)
            {
                answer = $"Nice to meet you, {name}! How can I help you today?";
                return true;
            }
        }

        answer = string.Empty;
        return false;
    }
}
