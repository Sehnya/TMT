namespace TodoApi.Models;

public class Tag
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Color { get; set; } = "#F6C744";
    public int? UserId { get; set; }
}
