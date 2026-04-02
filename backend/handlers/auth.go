package handlers

import (
	"net/http"

	"tenant-management/database"
	"tenant-management/models"
	"tenant-management/utils"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
)

// Register — only tenants can self-register
func Register(c *gin.Context) {
	var req models.RegisterRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Only tenants can self-register. Landlords are created via admin.
	if req.Role != "tenant" {
		c.JSON(http.StatusForbidden, gin.H{"error": "Chỉ người thuê mới được tự đăng ký. Chủ trọ được tạo bởi admin."})
		return
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to hash password"})
		return
	}

	result, err := database.DB.Exec(
		"INSERT INTO users (name, phone, password, role) VALUES (?, ?, ?, ?)",
		req.Name, req.Phone, string(hashedPassword), req.Role,
	)
	if err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": "Số điện thoại đã được đăng ký"})
		return
	}

	id, _ := result.LastInsertId()
	token, err := utils.GenerateToken(id, req.Role)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate token"})
		return
	}

	c.JSON(http.StatusCreated, models.LoginResponse{
		Token: token,
		User: models.User{
			ID:    id,
			Name:  req.Name,
			Phone: req.Phone,
			Role:  req.Role,
		},
	})
}

func Login(c *gin.Context) {
	var req models.LoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var user models.User
	err := database.DB.QueryRow(
		"SELECT id, name, phone, password, role FROM users WHERE phone = ?", req.Phone,
	).Scan(&user.ID, &user.Name, &user.Phone, &user.Password, &user.Role)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Sai thông tin đăng nhập"})
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(req.Password)); err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Sai thông tin đăng nhập"})
		return
	}

	token, err := utils.GenerateToken(user.ID, user.Role)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate token"})
		return
	}

	user.Password = ""
	c.JSON(http.StatusOK, models.LoginResponse{Token: token, User: user})
}

func GetMe(c *gin.Context) {
	userID := c.GetInt64("user_id")
	var user models.User
	err := database.DB.QueryRow(
		"SELECT id, name, phone, role, created_at FROM users WHERE id = ?", userID,
	).Scan(&user.ID, &user.Name, &user.Phone, &user.Role, &user.CreatedAt)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}
	c.JSON(http.StatusOK, user)
}
