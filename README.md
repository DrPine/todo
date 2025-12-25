# Todo List Application with Node.js and MariaDB

A containerized to-do list application built with Node.js, Express, and MariaDB, fully configured with Docker and Docker Compose.

## Project Structure

```
.
├── Dockerfile           # Docker configuration for Node.js app
├── docker-compose.yaml  # Docker Compose configuration
├── .env                 # Environment variables
├── package.json         # Node.js dependencies
├── server.js            # Express server and API routes
├── init.sql             # Database initialization script
└── README.md            # This file
```

## Getting Started

### Prerequisites

- Docker
- Docker Compose

### Installation & Running

1. **Clone or navigate to the project directory:**
   ```bash
   cd c:\docker\mariadb-node
   ```

2. **Build and start the containers:**
   ```bash
   docker-compose up --build
   ```

   This will:
   - Build the Node.js Docker image
   - Start MariaDB container
   - Start Node.js application container
   - Initialize the database with sample data

3. **Verify the application is running:**
   ```bash
   curl http://localhost:3000/health
   ```

## Environment Variables

Configure these in the `.env` file:

- `NODE_ENV` - Application environment (development/production)
- `PORT` - Application port (default: 3000)
- `DB_HOST` - Database host (default: mariadb)
- `DB_USER` - Database user
- `DB_PASSWORD` - Database password
- `DB_NAME` - Database name
- `DB_PORT` - Database port (default: 3306)

## API Endpoints

### Get All Todos
```bash
GET /api/todos
```

### Get Todo by ID
```bash
GET /api/todos/:id
```

### Create New Todo
```bash
POST /api/todos
Content-Type: application/json

{
  "title": "Buy groceries",
  "description": "Milk, eggs, bread"
}
```

### Update Todo
```bash
PUT /api/todos/:id
Content-Type: application/json

{
  "title": "Updated title",
  "description": "Updated description",
  "completed": true
}
```

### Delete Todo
```bash
DELETE /api/todos/:id
```

### Health Check
```bash
GET /health
```

## Example Usage

```bash
# Create a todo
curl -X POST http://localhost:3000/api/todos \
  -H "Content-Type: application/json" \
  -d '{"title":"Learn Docker","description":"Master containerization"}'

# Get all todos
curl http://localhost:3000/api/todos

# Update a todo
curl -X PUT http://localhost:3000/api/todos/1 \
  -H "Content-Type: application/json" \
  -d '{"completed":true}'

# Delete a todo
curl -X DELETE http://localhost:3000/api/todos/1
```

## Stopping the Application

```bash
docker-compose down
```

To remove volumes as well (clear database):
```bash
docker-compose down -v
```

## Database Schema

The `todos` table has the following structure:

| Column | Type | Description |
|--------|------|-------------|
| id | INT | Primary key, auto-increment |
| title | VARCHAR(255) | Todo title (required) |
| description | TEXT | Todo description |
| completed | BOOLEAN | Completion status (default: false) |
| created_at | TIMESTAMP | Creation timestamp |
| updated_at | TIMESTAMP | Last update timestamp |

## Development

The application includes:
- **Express.js** - Web framework
- **mysql2** - MariaDB driver with promise support
- **dotenv** - Environment variable management
- **CORS** - Cross-Origin Resource Sharing
- **nodemon** - Auto-reload during development

## Logs

View application logs:
```bash
docker-compose logs node
```

View database logs:
```bash
docker-compose logs mariadb
```

## License

ISC
