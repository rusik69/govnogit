package auth

import (
	"fmt"
	"os"
	"strconv"
	"time"

	"github.com/rusik69/govnogit/backend/internal/models"

	"github.com/golang-jwt/jwt/v5"
)

// JWT secret key - in production this should be from environment variable
var jwtSecret = []byte(getJWTSecret())

func getJWTSecret() string {
	secret := os.Getenv("JWT_SECRET")
	if secret == "" {
		secret = "your-secret-key" // Default for development
	}
	return secret
}

// getTokenExpiration returns the token expiration duration
func getTokenExpiration() time.Duration {
	expirationStr := os.Getenv("JWT_EXPIRATION")
	if expirationStr == "" {
		return 24 * time.Hour // Default 24 hours
	}
	
	if duration, err := time.ParseDuration(expirationStr); err == nil {
		return duration
	}
	
	// Try parsing as hours
	if hours, err := strconv.Atoi(expirationStr); err == nil {
		return time.Duration(hours) * time.Hour
	}
	
	return 24 * time.Hour // Default fallback
}

// getRefreshTokenExpiration returns the refresh token expiration duration
func getRefreshTokenExpiration() time.Duration {
	expirationStr := os.Getenv("REFRESH_TOKEN_EXPIRATION")
	if expirationStr == "" {
		return 7 * 24 * time.Hour // Default 7 days
	}
	
	if duration, err := time.ParseDuration(expirationStr); err == nil {
		return duration
	}
	
	// Try parsing as days
	if days, err := strconv.Atoi(expirationStr); err == nil {
		return time.Duration(days) * 24 * time.Hour
	}
	
	return 7 * 24 * time.Hour // Default fallback
}

// Claims represents the JWT claims with enhanced user information
type Claims struct {
	UserID    int             `json:"user_id"`
	Username  string          `json:"username"`
	Role      models.UserRole `json:"role"`
	TokenType string          `json:"token_type"` // "access" or "refresh"
	jwt.RegisteredClaims
}

// GenerateJWTToken creates a JWT token for the user with enhanced claims
func GenerateJWTToken(user models.User) (string, error) {
	expiration := getTokenExpiration()
	claims := Claims{
		UserID:    user.ID,
		Username:  user.Username,
		Role:      user.Role,
		TokenType: "access",
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(expiration)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
			NotBefore: jwt.NewNumericDate(time.Now()),
		},
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString(jwtSecret)
}

// GenerateRefreshToken creates a refresh token for the user
func GenerateRefreshToken(user models.User) (string, error) {
	expiration := getRefreshTokenExpiration()
	claims := Claims{
		UserID:    user.ID,
		Username:  user.Username,
		Role:      user.Role,
		TokenType: "refresh",
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(expiration)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
			NotBefore: jwt.NewNumericDate(time.Now()),
		},
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString(jwtSecret)
}

// GenerateTokenPair creates both access and refresh tokens
func GenerateTokenPair(user models.User) (accessToken, refreshToken string, expiresIn int64, err error) {
	accessToken, err = GenerateJWTToken(user)
	if err != nil {
		return "", "", 0, fmt.Errorf("failed to generate access token: %w", err)
	}

	refreshToken, err = GenerateRefreshToken(user)
	if err != nil {
		return "", "", 0, fmt.Errorf("failed to generate refresh token: %w", err)
	}

	expiresIn = int64(getTokenExpiration().Seconds())
	return accessToken, refreshToken, expiresIn, nil
}

// ValidateJWTToken validates a JWT token and returns the claims
func ValidateJWTToken(tokenString string) (*Claims, error) {
	token, err := jwt.ParseWithClaims(tokenString, &Claims{}, func(token *jwt.Token) (interface{}, error) {
		return jwtSecret, nil
	})

	if err != nil {
		return nil, err
	}

	if claims, ok := token.Claims.(*Claims); ok && token.Valid {
		return claims, nil
	}

	return nil, jwt.ErrInvalidKey
}

// ValidateRefreshToken validates a refresh token and returns the claims
func ValidateRefreshToken(tokenString string) (*Claims, error) {
	claims, err := ValidateJWTToken(tokenString)
	if err != nil {
		return nil, err
	}

	// Ensure this is a refresh token
	if claims.TokenType != "refresh" {
		return nil, fmt.Errorf("invalid token type: expected refresh, got %s", claims.TokenType)
	}

	return claims, nil
}
