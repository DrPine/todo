---
applyTo: '**'
---

# Project Guidelines and Instructions

Provide project context and coding guidelines that AI should follow when generating code, answering questions, or reviewing changes.

## Container Development Workflow

This is a Docker-based Node.js project with MariaDB. After making code changes, you **must rebuild and restart the container** for changes to take effect.

### When to Rebuild the Container

Rebuild the Docker container in these scenarios:

- **Server code changes** (changes to `server.js` or files in `src/`)
- **Frontend changes** (changes to `public/app.js`, `public/index.html`, or `public/styles.css`)
- **Package dependencies** (changes to `package.json`)
- **Database initialization** (changes to `init.sql`)
- **Configuration changes** (changes to `Dockerfile` or `docker-compose.yaml`)

### How to Rebuild

1. Stop the current container:
   ```bash
   docker-compose down
   ```

2. Rebuild the image and start containers:
   ```bash
   docker-compose up --build
   ```

Or in a single command:
   ```bash
   docker-compose down && docker-compose up --build
   ```

### Development Best Practice

Always remember: **Code changes require a container rebuild to be reflected in the running application.** Changes to files will not automatically appear in the containerized environment without rebuilding and restarting.