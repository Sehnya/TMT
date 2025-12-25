# TMT - Task Management Tool

A full-stack todo task management application built with .NET Core and React.

## Tech Stack

- **Backend**: .NET Core 9 Minimal API
- **Database**: SQLite with Entity Framework Core
- **Frontend**: React 18 + TypeScript + Vite
- **Auth**: JWT tokens with BCrypt password hashing
- **UI**: Custom components with drag-and-drop (dnd-kit)

## Features

### Core
- Create, read, update, delete tasks
- Rich text descriptions (TipTap editor)
- Subtasks with completion tracking
- Tags with custom colors
- Priority levels (None, Low, Medium, High)

### Scheduling
- Due dates with calendar view
- Time slots with schedule view (15-min increments)
- Recurring tasks (daily, weekly, monthly, yearly)
- Auto-population of recurring task instances

### Organization
- Events (birthdays, holidays, travel, off-days)
- Location/geolocation with Google Maps integration
- Drag-and-drop between days/time slots
- Multiple views: Days, Schedule, Calendar

### Authentication
- User registration and login
- JWT access tokens (15-min expiry)
- Refresh tokens (7-day expiry)
- BCrypt password hashing
- Multi-tenant data isolation

## Setup

### Prerequisites
- .NET 9 SDK
- Node.js 18+
- (Optional) Google Maps API key for location features

### Quick Start
```bash
npm run setup    # Install all dependencies
npm run dev      # Start API + Frontend + Health Monitor
```

### Available Commands
| Command | Description |
|---------|-------------|
| `npm run setup` | Install backend and frontend dependencies |
| `npm run dev` | Start all services concurrently |
| `npm run api` | Start only the backend (port 5001) |
| `npm run client` | Start only the frontend (port 5173) |
| `npm run test` | Run the test suite |
| `npm run check` | Run a one-time health check |

### Manual Setup (Alternative)

**Backend:**
```bash
cd TodoApi
dotnet restore
dotnet watch run --urls "http://localhost:5001"
```

**Frontend:**
```bash
cd todo-client
npm install
npm run dev
```

### Environment Variables
The `.env` file is included in the repo. To configure:
```
VITE_GOOGLE_MAPS_KEY=your_google_maps_api_key
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login, returns JWT + refresh token
- `POST /api/auth/refresh` - Refresh access token
- `POST /api/auth/logout` - Revoke refresh token

### Todos (Protected)
- `GET /api/todos` - List user's tasks
- `POST /api/todos` - Create task
- `PUT /api/todos/{id}` - Update task
- `DELETE /api/todos/{id}` - Delete task
- `DELETE /api/todos/group/{groupId}` - Delete recurring task group

### Tags (Protected)
- `GET /api/tags` - List user's tags
- `POST /api/tags` - Create tag
- `PUT /api/tags/{id}` - Update tag
- `DELETE /api/tags/{id}` - Delete tag

### Events (Protected)
- `GET /api/events` - List user's events
- `POST /api/events` - Create event
- `PUT /api/events/{id}` - Update event
- `DELETE /api/events/{id}` - Delete event

## Architecture

```
TodoApi/
├── Program.cs          # Minimal API endpoints + JWT config
├── Data/TodoDb.cs      # EF Core DbContext
├── Models/
│   ├── TodoItem.cs     # Task entity
│   ├── Tag.cs          # Tag entity
│   ├── Event.cs        # Event entity
│   ├── User.cs         # User entity
│   └── RefreshToken.cs # JWT refresh tokens

todo-client/
├── src/
│   ├── App.tsx         # Main component (views, modals, state)
│   ├── Editor.tsx      # TipTap rich-text editor
│   ├── api.ts          # API client with token refresh
│   ├── types.ts        # TypeScript interfaces
│   └── styles.css      # Global styles
```

## Design Decisions & Trade-offs

### Minimal API vs Controllers
Chose Minimal API for less boilerplate. Trade-off: harder to add per-endpoint middleware, but cleaner for this scale.

### SQLite vs PostgreSQL
SQLite for zero-config development. Trade-off: limited concurrency, but sufficient for MVP. Easy to swap connection string for production.

### Single App.tsx vs Component Split
Kept in single file for faster iteration. Trade-off: ~900 lines is at the limit. Would split into components (TaskCard, Modal, Sidebar) for team development.

### JWT in localStorage vs HttpOnly Cookies
localStorage for simplicity. Trade-off: XSS vulnerable. Production should use HttpOnly cookies with CSRF protection.

### Client-side Filtering vs Server Pagination
All tasks loaded at once. Trade-off: won't scale past ~1000 tasks. Add server-side pagination + search for production.

### Recurring Task Pre-generation
Creates 10 future instances upfront. Trade-off: more DB rows, but simpler than on-the-fly generation. Could add background job to extend series.

## Assumptions

1. Single user per browser session (no multi-account switching)
2. Tasks are personal (no sharing/collaboration yet)
3. Timezone is browser-local (no explicit timezone storage)
4. Google Maps API key provided by user for location features
5. Moderate task volume (<1000 per user)

## Future Enhancements

### Security
- [ ] HttpOnly cookies for tokens
- [ ] Rate limiting
- [ ] Input sanitization for rich text
- [ ] HTTPS enforcement

### Scalability
- [ ] Server-side pagination
- [ ] Redis caching
- [ ] Background job for recurring task generation
- [ ] Database indexing optimization

### Features
- [ ] Teams/workspaces
- [ ] Task assignment
- [ ] Comments/activity feed
- [ ] Real-time updates (SignalR)
- [ ] Email notifications
- [ ] Mobile responsive design
- [ ] Offline support (PWA)
- [ ] Import/export (CSV, iCal)

### Code Quality
- [ ] Unit tests (xUnit, Jest)
- [ ] Integration tests
- [ ] Component library extraction
- [ ] OpenAPI/Swagger documentation

## License

MIT
