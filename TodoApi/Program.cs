using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using TodoApi.Data;
using TodoApi.Models;

var builder = WebApplication.CreateBuilder(args);

var jwtKey = builder.Configuration["Jwt:Key"] ?? "SuperSecretKeyThatIsAtLeast32CharactersLong!";
var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? "TodoApi";
var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey));

builder.Services.AddDbContext<TodoDb>(opt => opt.UseSqlite("Data Source=todos.db"));
builder.Services.AddCors(opt => opt.AddDefaultPolicy(p => p.AllowAnyOrigin().AllowAnyMethod().AllowAnyHeader()));
builder.Services.ConfigureHttpJsonOptions(opt => opt.SerializerOptions.ReferenceHandler = System.Text.Json.Serialization.ReferenceHandler.IgnoreCycles);
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(opt => {
        opt.TokenValidationParameters = new TokenValidationParameters {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtIssuer,
            ValidAudience = jwtIssuer,
            IssuerSigningKey = key
        };
    });
builder.Services.AddAuthorization();

var app = builder.Build();
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<TodoDb>();
    db.Database.EnsureCreated();
}

// Helper functions
string GenerateAccessToken(User user) {
    var claims = new[] {
        new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
        new Claim(ClaimTypes.Email, user.Email),
        new Claim(ClaimTypes.Name, user.Name)
    };
    var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
    var token = new JwtSecurityToken(jwtIssuer, jwtIssuer, claims, expires: DateTime.UtcNow.AddMinutes(15), signingCredentials: creds);
    return new JwtSecurityTokenHandler().WriteToken(token);
}

string GenerateRefreshToken() {
    var bytes = new byte[64];
    using var rng = RandomNumberGenerator.Create();
    rng.GetBytes(bytes);
    return Convert.ToBase64String(bytes);
}

int? GetUserId(ClaimsPrincipal user) {
    var id = user.FindFirst(ClaimTypes.NameIdentifier)?.Value;
    return id != null ? int.Parse(id) : null;
}

// Auth API
var auth = app.MapGroup("/api/auth");

auth.MapPost("/register", async (User input, TodoDb db) => {
    if (await db.Users.AnyAsync(u => u.Email == input.Email)) return Results.BadRequest("Email already exists");
    var user = new User { Email = input.Email, Name = input.Name, PasswordHash = BCrypt.Net.BCrypt.HashPassword(input.PasswordHash), CreatedAt = DateTime.UtcNow };
    db.Users.Add(user);
    await db.SaveChangesAsync();
    
    var accessToken = GenerateAccessToken(user);
    var refreshToken = new RefreshToken { Token = GenerateRefreshToken(), UserId = user.Id, ExpiresAt = DateTime.UtcNow.AddDays(7) };
    db.RefreshTokens.Add(refreshToken);
    await db.SaveChangesAsync();
    
    return Results.Ok(new { user.Id, user.Email, user.Name, user.AvatarUrl, accessToken, refreshToken = refreshToken.Token });
});

auth.MapPost("/login", async (User input, TodoDb db) => {
    var user = await db.Users.FirstOrDefaultAsync(u => u.Email == input.Email);
    if (user is null || !BCrypt.Net.BCrypt.Verify(input.PasswordHash, user.PasswordHash)) return Results.Unauthorized();
    
    var accessToken = GenerateAccessToken(user);
    var refreshToken = new RefreshToken { Token = GenerateRefreshToken(), UserId = user.Id, ExpiresAt = DateTime.UtcNow.AddDays(7) };
    db.RefreshTokens.Add(refreshToken);
    await db.SaveChangesAsync();
    
    return Results.Ok(new { user.Id, user.Email, user.Name, user.AvatarUrl, accessToken, refreshToken = refreshToken.Token });
});

auth.MapPost("/refresh", async (RefreshRequest req, TodoDb db) => {
    var token = await db.RefreshTokens.Include(r => r.User).FirstOrDefaultAsync(r => r.Token == req.RefreshToken && !r.IsRevoked && r.ExpiresAt > DateTime.UtcNow);
    if (token?.User is null) return Results.Unauthorized();
    
    token.IsRevoked = true;
    var newRefreshToken = new RefreshToken { Token = GenerateRefreshToken(), UserId = token.UserId, ExpiresAt = DateTime.UtcNow.AddDays(7) };
    db.RefreshTokens.Add(newRefreshToken);
    await db.SaveChangesAsync();
    
    return Results.Ok(new { accessToken = GenerateAccessToken(token.User), refreshToken = newRefreshToken.Token });
});

auth.MapPost("/logout", async (RefreshRequest req, TodoDb db) => {
    var token = await db.RefreshTokens.FirstOrDefaultAsync(r => r.Token == req.RefreshToken);
    if (token != null) { token.IsRevoked = true; await db.SaveChangesAsync(); }
    return Results.Ok();
});

auth.MapGet("/user/{id}", async (int id, TodoDb db) => await db.Users.FindAsync(id) is User u ? Results.Ok(new { u.Id, u.Email, u.Name, u.AvatarUrl }) : Results.NotFound());

auth.MapPut("/user/{id}", async (int id, User input, TodoDb db) => {
    var user = await db.Users.FindAsync(id);
    if (user is null) return Results.NotFound();
    user.Name = input.Name;
    if (!string.IsNullOrEmpty(input.AvatarUrl)) user.AvatarUrl = input.AvatarUrl;
    await db.SaveChangesAsync();
    return Results.Ok(new { user.Id, user.Email, user.Name, user.AvatarUrl });
});

// Tags API (protected)
var tags = app.MapGroup("/api/tags").RequireAuthorization();
tags.MapGet("/", async (ClaimsPrincipal user, TodoDb db) => {
    var userId = GetUserId(user);
    return await db.Tags.Where(t => t.UserId == userId).ToListAsync();
});
tags.MapPost("/", async (Tag tag, ClaimsPrincipal user, TodoDb db) => {
    tag.UserId = GetUserId(user);
    db.Tags.Add(tag);
    await db.SaveChangesAsync();
    return Results.Created($"/api/tags/{tag.Id}", tag);
});
tags.MapPut("/{id}", async (int id, Tag input, TodoDb db) => {
    var tag = await db.Tags.FindAsync(id);
    if (tag is null) return Results.NotFound();
    tag.Name = input.Name;
    tag.Color = input.Color;
    await db.SaveChangesAsync();
    return Results.Ok(tag);
});
tags.MapDelete("/{id}", async (int id, TodoDb db) => {
    var tag = await db.Tags.FindAsync(id);
    if (tag is null) return Results.NotFound();
    db.Tags.Remove(tag);
    await db.SaveChangesAsync();
    return Results.NoContent();
});


// Todos API (protected)
var api = app.MapGroup("/api/todos").RequireAuthorization();
api.MapGet("/", async (ClaimsPrincipal user, TodoDb db) => {
    var userId = GetUserId(user);
    return await db.Todos.Where(t => t.ParentId == null && t.UserId == userId).Include(t => t.Subtasks).Include(t => t.Tag).Include(t => t.Event).ToListAsync();
});
api.MapGet("/{id}", async (int id, TodoDb db) => await db.Todos.Include(t => t.Subtasks).Include(t => t.Tag).Include(t => t.Event).FirstOrDefaultAsync(t => t.Id == id) is TodoItem t ? Results.Ok(t) : Results.NotFound());
api.MapPost("/", async (TodoItem todo, ClaimsPrincipal user, TodoDb db) => {
    todo.UserId = GetUserId(user);
    todo.CreatedAt = DateTime.UtcNow;
    db.Todos.Add(todo);
    await db.SaveChangesAsync();
    return Results.Created($"/api/todos/{todo.Id}", todo);
});
api.MapPut("/{id}", async (int id, TodoItem input, TodoDb db) => {
    var todo = await db.Todos.FindAsync(id);
    if (todo is null) return Results.NotFound();
    todo.Title = input.Title;
    todo.Content = input.Content;
    todo.TagId = input.TagId;
    todo.EventId = input.EventId;
    todo.IsComplete = input.IsComplete;
    todo.IsStarred = input.IsStarred;
    todo.Priority = input.Priority;
    todo.Recurrence = input.Recurrence;
    todo.DueDate = input.DueDate;
    todo.StartTime = input.StartTime;
    todo.Duration = input.Duration;
    todo.Location = input.Location;
    todo.Latitude = input.Latitude;
    todo.Longitude = input.Longitude;
    await db.SaveChangesAsync();
    return Results.Ok(todo);
});
api.MapDelete("/{id}", async (int id, TodoDb db) => {
    var todo = await db.Todos.Include(t => t.Subtasks).FirstOrDefaultAsync(t => t.Id == id);
    if (todo is null) return Results.NotFound();
    db.Todos.Remove(todo);
    await db.SaveChangesAsync();
    return Results.NoContent();
});
api.MapDelete("/group/{groupId}", async (string groupId, ClaimsPrincipal user, TodoDb db) => {
    var userId = GetUserId(user);
    var todos = await db.Todos.Where(t => t.RecurrenceGroupId == groupId && t.UserId == userId).Include(t => t.Subtasks).ToListAsync();
    if (!todos.Any()) return Results.NotFound();
    db.Todos.RemoveRange(todos);
    await db.SaveChangesAsync();
    return Results.NoContent();
});

// Events API (protected)
var events = app.MapGroup("/api/events").RequireAuthorization();
events.MapGet("/", async (ClaimsPrincipal user, TodoDb db) => {
    var userId = GetUserId(user);
    return await db.Events.Where(e => e.UserId == userId).ToListAsync();
});
events.MapPost("/", async (Event ev, ClaimsPrincipal user, TodoDb db) => {
    ev.UserId = GetUserId(user);
    db.Events.Add(ev);
    await db.SaveChangesAsync();
    return Results.Created($"/api/events/{ev.Id}", ev);
});
events.MapPut("/{id}", async (int id, Event input, TodoDb db) => {
    var ev = await db.Events.FindAsync(id);
    if (ev is null) return Results.NotFound();
    ev.Name = input.Name;
    ev.Type = input.Type;
    ev.Color = input.Color;
    ev.Date = input.Date;
    ev.EndDate = input.EndDate;
    ev.IsRecurring = input.IsRecurring;
    await db.SaveChangesAsync();
    return Results.Ok(ev);
});
events.MapDelete("/{id}", async (int id, TodoDb db) => {
    var ev = await db.Events.FindAsync(id);
    if (ev is null) return Results.NotFound();
    db.Events.Remove(ev);
    await db.SaveChangesAsync();
    return Results.NoContent();
});

app.Run();

record RefreshRequest(string RefreshToken);
