namespace TodoApi.Models;

public class Event
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty; // birthday, holiday, travel, off-day, other
    public string Color { get; set; } = "#60A5FA";
    public DateTime Date { get; set; }
    public DateTime? EndDate { get; set; } // for multi-day events like travel
    public bool IsRecurring { get; set; } // for annual events like birthdays
    public int? UserId { get; set; }
}
