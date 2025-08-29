# Multi-stage build for Govnogit backend
FROM golang:1.23-alpine AS builder

# Set working directory
WORKDIR /app

# Install build dependencies
RUN apk add --no-cache git ca-certificates tzdata gcc musl-dev

# Copy go mod and sum files
COPY go.mod go.sum ./

# Download dependencies
RUN go mod download && go mod verify

# Copy source code
COPY . .

# Build the application with optimizations
RUN CGO_ENABLED=1 GOOS=linux go build -a -ldflags '-linkmode external -extldflags "-static"' -o govnogit ./cmd/server

# Development stage
FROM golang:1.23-alpine AS development

WORKDIR /app

# Install development tools
RUN apk add --no-cache git ca-certificates tzdata gcc musl-dev curl wget

# Install air for hot reloading (compatible with Go 1.23)
RUN go install github.com/air-verse/air@v1.60.0

# Copy go mod files
COPY go.mod go.sum ./
RUN go mod download

# Copy source code
COPY . .

# Expose port
EXPOSE 8080

# Default command for development
CMD ["air"]

# Production stage - minimal image
FROM alpine:latest AS production

# Install runtime dependencies
RUN apk add --no-cache ca-certificates tzdata git curl wget

# Create app user for security
RUN addgroup -g 1001 app && \
    adduser -D -s /bin/sh -u 1001 -G app app

# Set working directory
WORKDIR /app

# Copy binary from builder stage
COPY --from=builder /app/govnogit .

# Copy static assets and templates
COPY --from=builder /app/static ./static
COPY --from=builder /app/templates ./templates

# Create directories for repositories and data
RUN mkdir -p /app/data /app/repositories && \
    chown -R app:app /app

# Switch to non-root user
USER app

# Expose port
EXPOSE 8080

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:8080/health || exit 1

# Default environment variables
ENV GIN_MODE=release
ENV DB_DRIVER=postgres
ENV DB_HOST=db
ENV DB_PORT=5432
ENV DB_USER=postgres
ENV DB_PASSWORD=password
ENV DB_NAME=govnogit
ENV DB_SSLMODE=disable

# Run the application
CMD ["./govnogit"]