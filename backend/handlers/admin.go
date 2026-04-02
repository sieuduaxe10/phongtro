package handlers

import (
	"net/http"
	"time"

	"tenant-management/database"
	"tenant-management/models"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
)

// AdminCreateUser — landlord creates users (other landlords or tenants)
func AdminCreateUser(c *gin.Context) {
	var req models.RegisterRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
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
	c.JSON(http.StatusCreated, models.User{
		ID:    id,
		Name:  req.Name,
		Phone: req.Phone,
		Role:  req.Role,
	})
}

// AdminGetAllUsers — landlord views all users
func AdminGetAllUsers(c *gin.Context) {
	rows, err := database.DB.Query("SELECT id, name, phone, role, created_at FROM users ORDER BY created_at DESC")
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch users"})
		return
	}
	defer rows.Close()

	var users []models.User
	for rows.Next() {
		var u models.User
		rows.Scan(&u.ID, &u.Name, &u.Phone, &u.Role, &u.CreatedAt)
		users = append(users, u)
	}
	if users == nil {
		users = []models.User{}
	}
	c.JSON(http.StatusOK, users)
}

// AdminDeleteUser — landlord can delete a user
func AdminDeleteUser(c *gin.Context) {
	id := c.Param("id")
	userID := c.GetInt64("user_id")

	// Can't delete yourself
	if id == string(rune(userID+'0')) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Không thể xóa chính mình"})
		return
	}

	result, err := database.DB.Exec("DELETE FROM users WHERE id = ?", id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete user"})
		return
	}
	affected, _ := result.RowsAffected()
	if affected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	// Clean up tenant assignments
	database.DB.Exec("DELETE FROM tenants WHERE user_id = ?", id)

	c.JSON(http.StatusOK, gin.H{"message": "Đã xóa người dùng"})
}

// AdminGetStats — dashboard stats for landlord
func AdminGetStats(c *gin.Context) {
	landlordID := c.GetInt64("user_id")

	var totalRooms, totalTenants, totalBills, pendingBills int
	var totalRevenue float64

	database.DB.QueryRow("SELECT COUNT(*) FROM rooms WHERE landlord_id = ?", landlordID).Scan(&totalRooms)
	database.DB.QueryRow(`SELECT COUNT(DISTINCT t.user_id) FROM tenants t
		JOIN rooms r ON r.id = t.room_id WHERE r.landlord_id = ?`, landlordID).Scan(&totalTenants)
	database.DB.QueryRow(`SELECT COUNT(*) FROM bills b
		JOIN rooms r ON r.id = b.room_id WHERE r.landlord_id = ?`, landlordID).Scan(&totalBills)
	database.DB.QueryRow(`SELECT COUNT(*) FROM bills b
		JOIN rooms r ON r.id = b.room_id WHERE r.landlord_id = ? AND b.status = 'PENDING'`, landlordID).Scan(&pendingBills)
	database.DB.QueryRow(`SELECT COALESCE(SUM(b.total), 0) FROM bills b
		JOIN rooms r ON r.id = b.room_id WHERE r.landlord_id = ? AND b.status IN ('PAID', 'CONFIRMED')`, landlordID).Scan(&totalRevenue)

	c.JSON(http.StatusOK, gin.H{
		"total_rooms":    totalRooms,
		"total_tenants":  totalTenants,
		"total_bills":    totalBills,
		"pending_bills":  pendingBills,
		"total_revenue":  totalRevenue,
	})
}

// GetAvailableRooms — public: rooms that have available spots
func GetAvailableRooms(c *gin.Context) {
	rows, err := database.DB.Query(`
		SELECT r.id, r.name, r.price, r.landlord_id, u.name as landlord_name,
			(SELECT COUNT(*) FROM tenants t WHERE t.room_id = r.id) as tenant_count
		FROM rooms r
		JOIN users u ON u.id = r.landlord_id
		ORDER BY r.name
	`)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch rooms"})
		return
	}
	defer rows.Close()

	type AvailableRoom struct {
		ID           int64   `json:"id"`
		Name         string  `json:"name"`
		Price        float64 `json:"price"`
		LandlordID   int64   `json:"landlord_id"`
		LandlordName string  `json:"landlord_name"`
		TenantCount  int     `json:"tenant_count"`
	}

	var result []AvailableRoom
	for rows.Next() {
		var r AvailableRoom
		rows.Scan(&r.ID, &r.Name, &r.Price, &r.LandlordID, &r.LandlordName, &r.TenantCount)
		result = append(result, r)
	}
	if result == nil {
		result = []AvailableRoom{}
	}
	c.JSON(http.StatusOK, result)
}

// TenantRequestRoom — tenant requests to join a room, auto-creates first month bill
func TenantRequestRoom(c *gin.Context) {
	userID := c.GetInt64("user_id")

	var req struct {
		RoomID     int64   `json:"room_id" binding:"required"`
		CCCDNumber *string `json:"cccd_number"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Check tenant doesn't already rent another room (1 tenant = 1 room)
	var existingCount int
	database.DB.QueryRow("SELECT COUNT(*) FROM tenants WHERE user_id = ?", userID).Scan(&existingCount)
	if existingCount > 0 {
		c.JSON(http.StatusConflict, gin.H{"error": "Bạn đã thuê phòng rồi. Mỗi người chỉ được thuê 1 phòng."})
		return
	}

	// Get room info (price + landlord)
	var roomPrice float64
	var landlordID int64
	err := database.DB.QueryRow("SELECT price, landlord_id FROM rooms WHERE id = ?", req.RoomID).Scan(&roomPrice, &landlordID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Phòng không tồn tại"})
		return
	}

	// Save with agreed_price = current room price at time of booking
	result, err := database.DB.Exec(
		"INSERT INTO tenants (user_id, room_id, cccd_number, agreed_price) VALUES (?, ?, ?, ?)",
		userID, req.RoomID, req.CCCDNumber, roomPrice,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Không thể đăng ký phòng"})
		return
	}

	tenantID, _ := result.LastInsertId()

	// Auto-create first month's bill using agreed_price
	currentMonth := time.Now().Format("2006-01")
	var billID int64
	billResult, billErr := database.DB.Exec(
		`INSERT OR IGNORE INTO bills (room_id, month, electricity_old, electricity_new, water, total, status)
		 VALUES (?, ?, 0, 0, 0, ?, 'PENDING')`,
		req.RoomID, currentMonth, roomPrice,
	)
	if billErr == nil {
		billID, _ = billResult.LastInsertId()
	}

	c.JSON(http.StatusCreated, gin.H{
		"id":           tenantID,
		"bill_id":      billID,
		"agreed_price": roomPrice,
		"message":      "Đã đăng ký phòng thành công. Vui lòng thanh toán tiền phòng tháng đầu.",
	})
}
