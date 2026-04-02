package handlers

import (
	"net/http"
	"strconv"

	"tenant-management/database"
	"tenant-management/models"

	"github.com/gin-gonic/gin"
)

func AssignTenant(c *gin.Context) {
	var req models.TenantRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	landlordID := c.GetInt64("user_id")

	// Verify room belongs to landlord and get price
	var roomPrice float64
	err := database.DB.QueryRow("SELECT price FROM rooms WHERE id = ? AND landlord_id = ?", req.RoomID, landlordID).Scan(&roomPrice)
	if err != nil {
		c.JSON(http.StatusForbidden, gin.H{"error": "Phòng không tồn tại hoặc không thuộc về bạn"})
		return
	}

	// Verify user exists and is a tenant
	var role string
	err = database.DB.QueryRow("SELECT role FROM users WHERE id = ?", req.UserID).Scan(&role)
	if err != nil || role != "tenant" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Người dùng không tồn tại hoặc không phải người thuê"})
		return
	}

	// Check tenant doesn't already rent another room
	var existingCount int
	database.DB.QueryRow("SELECT COUNT(*) FROM tenants WHERE user_id = ?", req.UserID).Scan(&existingCount)
	if existingCount > 0 {
		c.JSON(http.StatusConflict, gin.H{"error": "Người này đã thuê phòng rồi. Mỗi người chỉ được thuê 1 phòng."})
		return
	}

	result, err := database.DB.Exec(
		"INSERT INTO tenants (user_id, room_id, cccd_number, agreed_price) VALUES (?, ?, ?, ?)",
		req.UserID, req.RoomID, req.CCCDNumber, roomPrice,
	)
	if err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": "Không thể gán người thuê"})
		return
	}

	id, _ := result.LastInsertId()
	c.JSON(http.StatusCreated, models.Tenant{
		ID: id, UserID: req.UserID, RoomID: req.RoomID, CCCDNumber: req.CCCDNumber, AgreedPrice: roomPrice,
	})
}

func GetTenantsByRoom(c *gin.Context) {
	roomID, err := strconv.ParseInt(c.Param("room_id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid room ID"})
		return
	}

	rows, err := database.DB.Query(
		`SELECT t.id, t.user_id, t.room_id, t.cccd_number, t.agreed_price, t.created_at, u.name, u.phone
		 FROM tenants t JOIN users u ON u.id = t.user_id
		 WHERE t.room_id = ?`, roomID,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch tenants"})
		return
	}
	defer rows.Close()

	var tenants []models.Tenant
	for rows.Next() {
		var t models.Tenant
		rows.Scan(&t.ID, &t.UserID, &t.RoomID, &t.CCCDNumber, &t.AgreedPrice, &t.CreatedAt, &t.UserName, &t.UserPhone)
		tenants = append(tenants, t)
	}
	if tenants == nil {
		tenants = []models.Tenant{}
	}
	c.JSON(http.StatusOK, tenants)
}

func RemoveTenant(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid tenant ID"})
		return
	}

	landlordID := c.GetInt64("user_id")
	result, err := database.DB.Exec(
		`DELETE FROM tenants WHERE id = ? AND room_id IN (
			SELECT id FROM rooms WHERE landlord_id = ?
		)`, id, landlordID,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to remove tenant"})
		return
	}

	affected, _ := result.RowsAffected()
	if affected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Không tìm thấy người thuê"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Đã hủy cho thuê"})
}

// UpdateTenantPrice — landlord updates agreed price for a tenant (applies from next bill)
func UpdateTenantPrice(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid tenant ID"})
		return
	}

	var req struct {
		AgreedPrice float64 `json:"agreed_price" binding:"required,gt=0"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	landlordID := c.GetInt64("user_id")
	result, err := database.DB.Exec(
		`UPDATE tenants SET agreed_price = ? WHERE id = ? AND room_id IN (
			SELECT id FROM rooms WHERE landlord_id = ?
		)`, req.AgreedPrice, id, landlordID,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Không thể cập nhật giá"})
		return
	}

	affected, _ := result.RowsAffected()
	if affected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Không tìm thấy người thuê"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Đã cập nhật giá thuê mới"})
}

func GetAllTenantUsers(c *gin.Context) {
	rows, err := database.DB.Query("SELECT id, name, phone, role FROM users WHERE role = 'tenant'")
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch tenants"})
		return
	}
	defer rows.Close()

	var users []models.User
	for rows.Next() {
		var u models.User
		rows.Scan(&u.ID, &u.Name, &u.Phone, &u.Role)
		users = append(users, u)
	}
	if users == nil {
		users = []models.User{}
	}
	c.JSON(http.StatusOK, users)
}
