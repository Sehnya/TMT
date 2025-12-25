using System;
using System.Collections.Generic;

namespace TodoApi.Models;

public class TodoItem
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public int? TagId { get; set; }
    public Tag? Tag { get; set; }
    public bool IsComplete { get; set; }
    public bool IsStarred { get; set; }
    public int Priority { get; set; } = 0; // 0=none, 1=low, 2=medium, 3=high
    public string? Recurrence { get; set; } // daily, weekly, monthly, yearly
    public string? RecurrenceGroupId { get; set; } // Groups recurring task instances
    public int? EventId { get; set; }
    public Event? Event { get; set; }
    public DateTime? DueDate { get; set; }
    public string? StartTime { get; set; }
    public int Duration { get; set; } = 30;
    public string? Location { get; set; } // Address or place name
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    public int? ParentId { get; set; }
    public TodoItem? Parent { get; set; }
    public List<TodoItem> Subtasks { get; set; } = new();
    public int? UserId { get; set; }
    public User? User { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
