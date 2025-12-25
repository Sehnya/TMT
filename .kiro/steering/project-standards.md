# Todo Task Management - Project Standards

## Tech Stack
- **Backend**: .NET Core 8 Web API
- **Database**: SQLite with Entity Framework Core
- **Frontend**: React with TypeScript
- **Communication**: REST API with JSON

## Code Principles
- Less is more - minimal, concise code
- Clean architecture with clear separation
- Self-documenting code with minimal comments
- No repetition (DRY)
- Single responsibility per file

## Backend Structure
```
TodoApi/
├── Program.cs          # Minimal API setup
├── Data/
│   └── TodoDb.cs       # DbContext
├── Models/
│   └── TodoItem.cs     # Single entity
└── appsettings.json
```

## Frontend Structure
```
todo-client/
├── src/
│   ├── App.tsx         # Main component (Linear-style layout)
│   ├── Editor.tsx      # TipTap rich-text editor
│   ├── api.ts          # API calls
│   ├── types.ts        # TypeScript types
│   └── styles.css      # Editor styles
└── package.json
```

## API Endpoints
- GET    /api/todos      - List all
- POST   /api/todos      - Create
- PUT    /api/todos/{id} - Update
- DELETE /api/todos/{id} - Delete

## Trade-offs
- SQLite for simplicity (swap to PostgreSQL for production)
- Minimal API over controllers (less boilerplate)
- No authentication (add JWT for production)
- In-memory state sync (add SignalR for real-time)

## Future Enhancements
- User authentication
- Task categories/tags
- Due dates and reminders
- Real-time updates
