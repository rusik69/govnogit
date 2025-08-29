# E2E Test Runner Dockerfile
FROM node:18-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci --only=production

# Copy test files
COPY . .

# Install additional testing tools
RUN npm install -g wait-on

# Create entrypoint script
RUN echo '#!/bin/sh' > /entrypoint.sh && \
    echo 'echo "Waiting for services to be ready..."' >> /entrypoint.sh && \
    echo 'wait-on http://backend:8080/health -t 60000' >> /entrypoint.sh && \
    echo 'wait-on http://frontend:80 -t 60000' >> /entrypoint.sh && \
    echo 'echo "Services are ready, running tests..."' >> /entrypoint.sh && \
    echo 'npm test' >> /entrypoint.sh && \
    chmod +x /entrypoint.sh

ENTRYPOINT ["/entrypoint.sh"]