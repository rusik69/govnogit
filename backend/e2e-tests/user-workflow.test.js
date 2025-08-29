/**
 * End-to-End Test Suite for Complete User Workflows
 * Tests the full user journey from registration to repository management
 */

const { spawn } = require('child_process');
const axios = require('axios');
const path = require('path');

// Test configuration
const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:8080';
const API_BASE_URL = `${BASE_URL}/api`;
const AUTH_BASE_URL = `${BASE_URL}/auth`;

// Test data
const TEST_USER = {
    username: `testuser_${Date.now()}`,
    email: `test_${Date.now()}@example.com`,
    password: 'TestPassword123!'
};

const TEST_REPO = {
    name: `test-repo-${Date.now()}`,
    description: 'Test repository for e2e testing',
    is_public: false
};

// Global test state
let server = null;
let authToken = null;
let userId = null;
let repositoryId = null;

describe('Complete User Workflow E2E Tests', () => {
    beforeAll(async () => {
        // Start the server if not already running
        if (!process.env.SKIP_SERVER_START) {
            await startServer();
            await waitForServer();
        }
    });

    afterAll(async () => {
        // Cleanup and stop server
        if (server && !process.env.SKIP_SERVER_STOP) {
            await cleanupTestData();
            server.kill();
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
    });

    describe('User Registration and Authentication', () => {
        test('should register a new user successfully', async () => {
            const response = await axios.post(`${AUTH_BASE_URL}/register`, {
                username: TEST_USER.username,
                email: TEST_USER.email,
                password: TEST_USER.password
            });

            expect(response.status).toBe(201);
            expect(response.data).toHaveProperty('token');
            expect(response.data).toHaveProperty('user');
            expect(response.data.user.username).toBe(TEST_USER.username);
            expect(response.data.user.email).toBe(TEST_USER.email);
            
            authToken = response.data.token;
            userId = response.data.user.id;
        });

        test('should not register user with duplicate username', async () => {
            await expect(axios.post(`${AUTH_BASE_URL}/register`, {
                username: TEST_USER.username,
                email: 'different@example.com',
                password: 'DifferentPassword123!'
            })).rejects.toMatchObject({
                response: { status: 409 }
            });
        });

        test('should not register user with duplicate email', async () => {
            await expect(axios.post(`${AUTH_BASE_URL}/register`, {
                username: 'differentuser',
                email: TEST_USER.email,
                password: 'DifferentPassword123!'
            })).rejects.toMatchObject({
                response: { status: 409 }
            });
        });

        test('should validate registration input', async () => {
            // Test missing fields
            await expect(axios.post(`${AUTH_BASE_URL}/register`, {
                username: '',
                email: TEST_USER.email,
                password: TEST_USER.password
            })).rejects.toMatchObject({
                response: { status: 400 }
            });

            // Test invalid email
            await expect(axios.post(`${AUTH_BASE_URL}/register`, {
                username: 'validuser',
                email: 'invalid-email',
                password: TEST_USER.password
            })).rejects.toMatchObject({
                response: { status: 400 }
            });

            // Test weak password
            await expect(axios.post(`${AUTH_BASE_URL}/register`, {
                username: 'validuser2',
                email: 'valid@example.com',
                password: '123'
            })).rejects.toMatchObject({
                response: { status: 400 }
            });
        });
    });

    describe('User Login', () => {
        test('should login with valid credentials', async () => {
            const response = await axios.post(`${AUTH_BASE_URL}/login`, {
                username: TEST_USER.username,
                password: TEST_USER.password
            });

            expect(response.status).toBe(200);
            expect(response.data).toHaveProperty('token');
            expect(response.data).toHaveProperty('user');
            expect(response.data.user.username).toBe(TEST_USER.username);
        });

        test('should not login with invalid username', async () => {
            await expect(axios.post(`${AUTH_BASE_URL}/login`, {
                username: 'nonexistentuser',
                password: TEST_USER.password
            })).rejects.toMatchObject({
                response: { status: 401 }
            });
        });

        test('should not login with invalid password', async () => {
            await expect(axios.post(`${AUTH_BASE_URL}/login`, {
                username: TEST_USER.username,
                password: 'wrongpassword'
            })).rejects.toMatchObject({
                response: { status: 401 }
            });
        });

        test('should validate login input', async () => {
            await expect(axios.post(`${AUTH_BASE_URL}/login`, {
                username: '',
                password: TEST_USER.password
            })).rejects.toMatchObject({
                response: { status: 400 }
            });
        });
    });

    describe('Authenticated User Profile', () => {
        test('should access user profile with valid token', async () => {
            const response = await axios.get(`${API_BASE_URL}/profile`, {
                headers: { Authorization: `Bearer ${authToken}` }
            });

            expect(response.status).toBe(200);
            expect(response.data).toHaveProperty('user_id', userId);
            expect(response.data).toHaveProperty('username', TEST_USER.username);
        });

        test('should not access profile without token', async () => {
            await expect(axios.get(`${API_BASE_URL}/profile`)).rejects.toMatchObject({
                response: { status: 401 }
            });
        });

        test('should not access profile with invalid token', async () => {
            await expect(axios.get(`${API_BASE_URL}/profile`, {
                headers: { Authorization: 'Bearer invalid_token' }
            })).rejects.toMatchObject({
                response: { status: 401 }
            });
        });
    });

    describe('Repository Management', () => {
        test('should create a new repository', async () => {
            const response = await axios.post(`${API_BASE_URL}/repositories`, TEST_REPO, {
                headers: { Authorization: `Bearer ${authToken}` }
            });

            expect(response.status).toBe(201);
            expect(response.data).toHaveProperty('id');
            expect(response.data.name).toBe(TEST_REPO.name);
            expect(response.data.description).toBe(TEST_REPO.description);
            expect(response.data.is_public).toBe(TEST_REPO.is_public);
            expect(response.data.owner_id).toBe(userId);
            
            repositoryId = response.data.id;
        });

        test('should not create repository with duplicate name for same user', async () => {
            await expect(axios.post(`${API_BASE_URL}/repositories`, TEST_REPO, {
                headers: { Authorization: `Bearer ${authToken}` }
            })).rejects.toMatchObject({
                response: { status: 409 }
            });
        });

        test('should validate repository creation input', async () => {
            // Test missing name
            await expect(axios.post(`${API_BASE_URL}/repositories`, {
                description: 'Test repo'
            }, {
                headers: { Authorization: `Bearer ${authToken}` }
            })).rejects.toMatchObject({
                response: { status: 400 }
            });

            // Test invalid name
            await expect(axios.post(`${API_BASE_URL}/repositories`, {
                name: 'invalid name with spaces!',
                description: 'Test repo'
            }, {
                headers: { Authorization: `Bearer ${authToken}` }
            })).rejects.toMatchObject({
                response: { status: 400 }
            });
        });

        test('should list user repositories', async () => {
            const response = await axios.get(`${API_BASE_URL}/repositories`, {
                headers: { Authorization: `Bearer ${authToken}` }
            });

            expect(response.status).toBe(200);
            expect(Array.isArray(response.data)).toBe(true);
            expect(response.data.length).toBeGreaterThan(0);
            
            const createdRepo = response.data.find(repo => repo.id === repositoryId);
            expect(createdRepo).toBeDefined();
            expect(createdRepo.name).toBe(TEST_REPO.name);
        });

        test('should get specific repository', async () => {
            const response = await axios.get(`${API_BASE_URL}/repositories/${repositoryId}`, {
                headers: { Authorization: `Bearer ${authToken}` }
            });

            expect(response.status).toBe(200);
            expect(response.data.id).toBe(repositoryId);
            expect(response.data.name).toBe(TEST_REPO.name);
            expect(response.data.description).toBe(TEST_REPO.description);
        });

        test('should not get non-existent repository', async () => {
            await expect(axios.get(`${API_BASE_URL}/repositories/999999`, {
                headers: { Authorization: `Bearer ${authToken}` }
            })).rejects.toMatchObject({
                response: { status: 404 }
            });
        });

        test('should not access repository without authentication', async () => {
            await expect(axios.get(`${API_BASE_URL}/repositories/${repositoryId}`))
            .rejects.toMatchObject({
                response: { status: 401 }
            });
        });
    });

    describe('Repository Browsing', () => {
        test('should handle empty repository file tree request', async () => {
            const response = await axios.get(`${API_BASE_URL}/repositories/${repositoryId}/tree`, {
                headers: { Authorization: `Bearer ${authToken}` }
            });

            expect(response.status).toBe(200);
            // Empty repository should return empty file list
            expect(response.data).toHaveProperty('files');
            expect(Array.isArray(response.data.files)).toBe(true);
        });

        test('should handle empty repository commit history', async () => {
            const response = await axios.get(`${API_BASE_URL}/repositories/${repositoryId}/commits`, {
                headers: { Authorization: `Bearer ${authToken}` }
            });

            expect(response.status).toBe(200);
            expect(response.data).toHaveProperty('commits');
            expect(response.data).toHaveProperty('total', 0);
            expect(response.data).toHaveProperty('has_more', false);
            expect(Array.isArray(response.data.commits)).toBe(true);
            expect(response.data.commits.length).toBe(0);
        });

        test('should handle pagination parameters', async () => {
            const response = await axios.get(`${API_BASE_URL}/repositories/${repositoryId}/commits?limit=10&offset=0`, {
                headers: { Authorization: `Bearer ${authToken}` }
            });

            expect(response.status).toBe(200);
            expect(response.data).toHaveProperty('limit', 10);
            expect(response.data).toHaveProperty('offset', 0);
        });

        test('should validate pagination parameters', async () => {
            // Test invalid limit
            await expect(axios.get(`${API_BASE_URL}/repositories/${repositoryId}/commits?limit=-1`, {
                headers: { Authorization: `Bearer ${authToken}` }
            })).rejects.toMatchObject({
                response: { status: 400 }
            });

            // Test invalid offset
            await expect(axios.get(`${API_BASE_URL}/repositories/${repositoryId}/commits?offset=-1`, {
                headers: { Authorization: `Bearer ${authToken}` }
            })).rejects.toMatchObject({
                response: { status: 400 }
            });
        });
    });

    describe('Error Handling and Security', () => {
        test('should handle malformed JSON requests', async () => {
            await expect(axios.post(`${AUTH_BASE_URL}/register`, 'invalid json', {
                headers: { 'Content-Type': 'application/json' }
            })).rejects.toMatchObject({
                response: { status: 400 }
            });
        });

        test('should handle missing authentication header', async () => {
            await expect(axios.get(`${API_BASE_URL}/repositories`))
            .rejects.toMatchObject({
                response: { status: 401 }
            });
        });

        test('should handle malformed authentication header', async () => {
            await expect(axios.get(`${API_BASE_URL}/repositories`, {
                headers: { Authorization: 'InvalidFormat' }
            })).rejects.toMatchObject({
                response: { status: 401 }
            });
        });

        test('should handle concurrent requests safely', async () => {
            const requests = Array.from({ length: 5 }, (_, i) => 
                axios.get(`${API_BASE_URL}/repositories`, {
                    headers: { Authorization: `Bearer ${authToken}` }
                })
            );

            const responses = await Promise.all(requests);
            responses.forEach(response => {
                expect(response.status).toBe(200);
                expect(Array.isArray(response.data)).toBe(true);
            });
        });

        test('should handle rate limiting gracefully', async () => {
            const rapidRequests = Array.from({ length: 20 }, () => 
                axios.get(`${API_BASE_URL}/profile`, {
                    headers: { Authorization: `Bearer ${authToken}` }
                })
            );

            // Some requests might be rate limited, but the system should handle it gracefully
            const results = await Promise.allSettled(rapidRequests);
            const successful = results.filter(r => r.status === 'fulfilled');
            const rateLimited = results.filter(r => 
                r.status === 'rejected' && 
                r.reason?.response?.status === 429
            );

            expect(successful.length + rateLimited.length).toBe(20);
        });
    });

    describe('Data Cleanup', () => {
        test('should delete test repository', async () => {
            const response = await axios.delete(`${API_BASE_URL}/repositories/${repositoryId}`, {
                headers: { Authorization: `Bearer ${authToken}` }
            });

            expect(response.status).toBe(200);
        });

        test('should verify repository deletion', async () => {
            await expect(axios.get(`${API_BASE_URL}/repositories/${repositoryId}`, {
                headers: { Authorization: `Bearer ${authToken}` }
            })).rejects.toMatchObject({
                response: { status: 404 }
            });
        });
    });
});

// Helper functions
async function startServer() {
    return new Promise((resolve, reject) => {
        const serverPath = path.join(__dirname, '../main.go');
        server = spawn('go', ['run', serverPath], {
            env: { ...process.env, DB_PATH: ':memory:' },
            cwd: path.join(__dirname, '..')
        });

        server.stdout.on('data', (data) => {
            console.log(`Server: ${data}`);
            if (data.toString().includes('Starting server on :8080')) {
                resolve();
            }
        });

        server.stderr.on('data', (data) => {
            console.error(`Server Error: ${data}`);
        });

        server.on('error', reject);

        // Timeout after 30 seconds
        setTimeout(() => reject(new Error('Server start timeout')), 30000);
    });
}

async function waitForServer() {
    const maxRetries = 30;
    let retries = 0;

    while (retries < maxRetries) {
        try {
            await axios.get(`${BASE_URL}/health`);
            console.log('Server is ready');
            return;
        } catch (error) {
            retries++;
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
    }

    throw new Error('Server failed to start within timeout');
}

async function cleanupTestData() {
    try {
        // Try to delete the test repository if it exists
        if (authToken && repositoryId) {
            await axios.delete(`${API_BASE_URL}/repositories/${repositoryId}`, {
                headers: { Authorization: `Bearer ${authToken}` }
            });
        }
    } catch (error) {
        // Ignore cleanup errors
        console.log('Cleanup error (ignored):', error.message);
    }
}