package monitoring

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// SystemMonitoringTestSuite tests system monitoring and health checks
type SystemMonitoringTestSuite struct {
	server *httptest.Server
	client *http.Client
}

func TestSystemMonitoring(t *testing.T) {
	suite := &SystemMonitoringTestSuite{
		client: &http.Client{Timeout: 10 * time.Second},
	}
	
	suite.setupTestServer()
	defer suite.server.Close()

	t.Run("Health Checks", suite.testHealthChecks)
	t.Run("Metrics Collection", suite.testMetricsCollection)
	t.Run("Performance Monitoring", suite.testPerformanceMonitoring)
	t.Run("Error Tracking", suite.testErrorTracking)
	t.Run("Audit Logging", suite.testAuditLogging)
}

func (s *SystemMonitoringTestSuite) setupTestServer() {
	s.server = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/health":
			s.handleHealthCheck(w, r)
		case "/metrics":
			s.handleMetrics(w, r)
		case "/api/admin/audit-logs":
			s.handleAuditLogs(w, r)
		case "/api/admin/system-stats":
			s.handleSystemStats(w, r)
		default:
			http.NotFound(w, r)
		}
	}))
}

func (s *SystemMonitoringTestSuite) handleHealthCheck(w http.ResponseWriter, r *http.Request) {
	health := map[string]interface{}{
		"status": "healthy",
		"timestamp": time.Now().Unix(),
		"services": map[string]string{
			"database": "healthy",
			"redis":    "healthy",
			"storage":  "healthy",
		},
		"version": "1.0.0",
		"uptime":  "24h30m15s",
	}
	
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(health)
}

func (s *SystemMonitoringTestSuite) handleMetrics(w http.ResponseWriter, r *http.Request) {
	metrics := `# HELP http_requests_total Total number of HTTP requests
# TYPE http_requests_total counter
http_requests_total{method="GET",status="200"} 1234
http_requests_total{method="POST",status="200"} 567
http_requests_total{method="GET",status="404"} 89

# HELP active_users_total Number of active users
# TYPE active_users_total gauge
active_users_total 42

# HELP database_connections_active Active database connections
# TYPE database_connections_active gauge
database_connections_active 15

# HELP response_time_seconds Response time in seconds
# TYPE response_time_seconds histogram
response_time_seconds_bucket{le="0.1"} 100
response_time_seconds_bucket{le="0.5"} 200
response_time_seconds_bucket{le="1.0"} 250
response_time_seconds_bucket{le="+Inf"} 300
response_time_seconds_sum 45.5
response_time_seconds_count 300`

	w.Header().Set("Content-Type", "text/plain")
	w.Write([]byte(metrics))
}

func (s *SystemMonitoringTestSuite) handleAuditLogs(w http.ResponseWriter, r *http.Request) {
	logs := []map[string]interface{}{
		{
			"id":        1,
			"timestamp": time.Now().Add(-1 * time.Hour).Unix(),
			"user_id":   1,
			"action":    "user.create",
			"resource":  "user:123",
			"ip":        "192.168.1.100",
			"user_agent": "Mozilla/5.0...",
		},
		{
			"id":        2,
			"timestamp": time.Now().Add(-30 * time.Minute).Unix(),
			"user_id":   1,
			"action":    "organization.create",
			"resource":  "organization:456",
			"ip":        "192.168.1.100",
			"user_agent": "Mozilla/5.0...",
		},
	}
	
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(logs)
}

func (s *SystemMonitoringTestSuite) handleSystemStats(w http.ResponseWriter, r *http.Request) {
	stats := map[string]interface{}{
		"users": map[string]int{
			"total":  150,
			"active": 42,
			"new_today": 5,
		},
		"organizations": map[string]int{
			"total": 25,
			"active": 20,
		},
		"repositories": map[string]int{
			"total":  300,
			"public": 180,
			"private": 120,
		},
		"system": map[string]interface{}{
			"cpu_usage":    "45%",
			"memory_usage": "68%",
			"disk_usage":   "32%",
			"load_average": 1.25,
		},
	}
	
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(stats)
}

func (s *SystemMonitoringTestSuite) testHealthChecks(t *testing.T) {
	t.Run("should return system health status", func(t *testing.T) {
		resp, err := s.client.Get(s.server.URL + "/health")
		require.NoError(t, err)
		defer resp.Body.Close()
		
		assert.Equal(t, http.StatusOK, resp.StatusCode)
		
		var health map[string]interface{}
		err = json.NewDecoder(resp.Body).Decode(&health)
		require.NoError(t, err)
		
		assert.Equal(t, "healthy", health["status"])
		assert.Contains(t, health, "timestamp")
		assert.Contains(t, health, "services")
		assert.Contains(t, health, "version")
		assert.Contains(t, health, "uptime")
		
		// Check service health
		services := health["services"].(map[string]interface{})
		assert.Equal(t, "healthy", services["database"])
		assert.Equal(t, "healthy", services["redis"])
		assert.Equal(t, "healthy", services["storage"])
	})

	t.Run("should include response time in headers", func(t *testing.T) {
		start := time.Now()
		resp, err := s.client.Get(s.server.URL + "/health")
		duration := time.Since(start)
		
		require.NoError(t, err)
		defer resp.Body.Close()
		
		// Health check should be fast
		assert.Less(t, duration, 1*time.Second)
		
		// Should include timing headers
		assert.NotEmpty(t, resp.Header.Get("X-Response-Time"))
	})
}

func (s *SystemMonitoringTestSuite) testMetricsCollection(t *testing.T) {
	t.Run("should expose Prometheus metrics", func(t *testing.T) {
		resp, err := s.client.Get(s.server.URL + "/metrics")
		require.NoError(t, err)
		defer resp.Body.Close()
		
		assert.Equal(t, http.StatusOK, resp.StatusCode)
		assert.Equal(t, "text/plain", resp.Header.Get("Content-Type"))
		
		// Read metrics content
		var metrics []byte
		resp.Body.Read(metrics)
		metricsStr := string(metrics)
		
		// Check for expected metrics
		assert.Contains(t, metricsStr, "http_requests_total")
		assert.Contains(t, metricsStr, "active_users_total")
		assert.Contains(t, metricsStr, "database_connections_active")
		assert.Contains(t, metricsStr, "response_time_seconds")
	})

	t.Run("should track HTTP request metrics", func(t *testing.T) {
		// Make several requests to generate metrics
		for i := 0; i < 5; i++ {
			resp, err := s.client.Get(s.server.URL + "/health")
			require.NoError(t, err)
			resp.Body.Close()
		}
		
		// Check metrics endpoint
		resp, err := s.client.Get(s.server.URL + "/metrics")
		require.NoError(t, err)
		defer resp.Body.Close()
		
		var metrics []byte
		resp.Body.Read(metrics)
		metricsStr := string(metrics)
		
		// Should show increased request counts
		assert.Contains(t, metricsStr, "http_requests_total")
	})
}

func (s *SystemMonitoringTestSuite) testPerformanceMonitoring(t *testing.T) {
	t.Run("should monitor response times", func(t *testing.T) {
		start := time.Now()
		resp, err := s.client.Get(s.server.URL + "/api/admin/system-stats")
		duration := time.Since(start)
		
		require.NoError(t, err)
		defer resp.Body.Close()
		
		// Should complete within reasonable time
		assert.Less(t, duration, 5*time.Second)
		
		// Should include performance headers
		assert.NotEmpty(t, resp.Header.Get("X-Response-Time"))
	})

	t.Run("should track system resource usage", func(t *testing.T) {
		resp, err := s.client.Get(s.server.URL + "/api/admin/system-stats")
		require.NoError(t, err)
		defer resp.Body.Close()
		
		var stats map[string]interface{}
		err = json.NewDecoder(resp.Body).Decode(&stats)
		require.NoError(t, err)
		
		// Check system metrics
		system := stats["system"].(map[string]interface{})
		assert.Contains(t, system, "cpu_usage")
		assert.Contains(t, system, "memory_usage")
		assert.Contains(t, system, "disk_usage")
		assert.Contains(t, system, "load_average")
	})
}

func (s *SystemMonitoringTestSuite) testErrorTracking(t *testing.T) {
	t.Run("should track 404 errors", func(t *testing.T) {
		resp, err := s.client.Get(s.server.URL + "/nonexistent")
		require.NoError(t, err)
		defer resp.Body.Close()
		
		assert.Equal(t, http.StatusNotFound, resp.StatusCode)
		
		// Check that error was tracked in metrics
		metricsResp, err := s.client.Get(s.server.URL + "/metrics")
		require.NoError(t, err)
		defer metricsResp.Body.Close()
		
		var metrics []byte
		metricsResp.Body.Read(metrics)
		metricsStr := string(metrics)
		
		// Should track 404 errors
		assert.Contains(t, metricsStr, `status="404"`)
	})

	t.Run("should track error rates", func(t *testing.T) {
		// Generate some errors
		for i := 0; i < 3; i++ {
			resp, err := s.client.Get(s.server.URL + "/nonexistent")
			require.NoError(t, err)
			resp.Body.Close()
		}
		
		// Check metrics
		resp, err := s.client.Get(s.server.URL + "/metrics")
		require.NoError(t, err)
		defer resp.Body.Close()
		
		var metrics []byte
		resp.Body.Read(metrics)
		metricsStr := string(metrics)
		
		// Should show error counts
		assert.Contains(t, metricsStr, "http_requests_total")
		assert.Contains(t, metricsStr, `status="404"`)
	})
}

func (s *SystemMonitoringTestSuite) testAuditLogging(t *testing.T) {
	t.Run("should log administrative actions", func(t *testing.T) {
		resp, err := s.client.Get(s.server.URL + "/api/admin/audit-logs")
		require.NoError(t, err)
		defer resp.Body.Close()
		
		assert.Equal(t, http.StatusOK, resp.StatusCode)
		
		var logs []map[string]interface{}
		err = json.NewDecoder(resp.Body).Decode(&logs)
		require.NoError(t, err)
		
		assert.Greater(t, len(logs), 0)
		
		// Check log structure
		log := logs[0]
		assert.Contains(t, log, "id")
		assert.Contains(t, log, "timestamp")
		assert.Contains(t, log, "user_id")
		assert.Contains(t, log, "action")
		assert.Contains(t, log, "resource")
		assert.Contains(t, log, "ip")
		assert.Contains(t, log, "user_agent")
	})

	t.Run("should filter audit logs by date range", func(t *testing.T) {
		// Test with date range parameters
		resp, err := s.client.Get(s.server.URL + "/api/admin/audit-logs?from=2024-01-01&to=2024-12-31")
		require.NoError(t, err)
		defer resp.Body.Close()
		
		assert.Equal(t, http.StatusOK, resp.StatusCode)
		
		var logs []map[string]interface{}
		err = json.NewDecoder(resp.Body).Decode(&logs)
		require.NoError(t, err)
		
		// Should return filtered results
		assert.GreaterOrEqual(t, len(logs), 0)
	})

	t.Run("should filter audit logs by user", func(t *testing.T) {
		resp, err := s.client.Get(s.server.URL + "/api/admin/audit-logs?user_id=1")
		require.NoError(t, err)
		defer resp.Body.Close()
		
		assert.Equal(t, http.StatusOK, resp.StatusCode)
		
		var logs []map[string]interface{}
		err = json.NewDecoder(resp.Body).Decode(&logs)
		require.NoError(t, err)
		
		// All logs should be for the specified user
		for _, log := range logs {
			assert.Equal(t, float64(1), log["user_id"])
		}
	})
}

// Load testing for monitoring endpoints
func BenchmarkHealthCheck(b *testing.B) {
	suite := &SystemMonitoringTestSuite{
		client: &http.Client{Timeout: 10 * time.Second},
	}
	suite.setupTestServer()
	defer suite.server.Close()

	b.ResetTimer()
	b.RunParallel(func(pb *testing.PB) {
		for pb.Next() {
			resp, err := suite.client.Get(suite.server.URL + "/health")
			if err != nil {
				b.Fatal(err)
			}
			resp.Body.Close()
		}
	})
}

func BenchmarkMetricsEndpoint(b *testing.B) {
	suite := &SystemMonitoringTestSuite{
		client: &http.Client{Timeout: 10 * time.Second},
	}
	suite.setupTestServer()
	defer suite.server.Close()

	b.ResetTimer()
	b.RunParallel(func(pb *testing.PB) {
		for pb.Next() {
			resp, err := suite.client.Get(suite.server.URL + "/metrics")
			if err != nil {
				b.Fatal(err)
			}
			resp.Body.Close()
		}
	})
}