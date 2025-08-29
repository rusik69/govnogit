-- Database initialization script for PostgreSQL
-- This script is executed when the PostgreSQL container starts for the first time

-- Ensure the database exists
SELECT 'CREATE DATABASE govnogit'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'govnogit')\gexec

-- Connect to the govnogit database
\c govnogit;

-- Create extensions if needed
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- The application will handle table creation through migrations
-- This file is here for any additional setup that might be needed