#!/bin/bash
# API Test for Recurring Tasks
# Run: bash tests/api-recurring.test.sh

API="http://localhost:5001/api"

echo "=== API Recurring Tasks Test ==="
echo ""

# Register/Login
echo "1. Registering test user..."
AUTH=$(curl -s -X POST "$API/auth/register" \
  -H "Content-Type: application/json" \
  -d '{"email":"test'$(date +%s)'@test.com","passwordHash":"test123","name":"Test"}')

TOKEN=$(echo $AUTH | grep -o '"accessToken":"[^"]*' | cut -d'"' -f4)

if [ -z "$TOKEN" ]; then
  echo "   Trying login instead..."
  AUTH=$(curl -s -X POST "$API/auth/login" \
    -H "Content-Type: application/json" \
    -d '{"email":"test@test.com","passwordHash":"test123"}')
  TOKEN=$(echo $AUTH | grep -o '"accessToken":"[^"]*' | cut -d'"' -f4)
fi

echo "   Token: ${TOKEN:0:20}..."
echo ""

# Create recurring task
echo "2. Creating daily recurring task..."
TASK=$(curl -s -X POST "$API/todos" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "title": "Daily Test Task",
    "content": "",
    "tagId": null,
    "eventId": null,
    "isComplete": false,
    "priority": 0,
    "recurrence": "daily",
    "recurrenceGroupId": "test-group-123",
    "dueDate": "2024-12-25T00:00:00Z",
    "startTime": null,
    "duration": 30
  }')

echo "   Response: $TASK"
echo ""

# Get all todos
echo "3. Fetching all todos..."
TODOS=$(curl -s "$API/todos" \
  -H "Authorization: Bearer $TOKEN")

echo "   Todos: $TODOS"
echo ""

echo "=== Test Complete ==="
