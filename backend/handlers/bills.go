package handlers

import (
	"net/http"
	"strconv"

	"tenant-management/database"
	"tenant-management/models"
	"tenant-management/utils"

	"github.com/gin-gonic/gin"
)

func CreateBill(c *gin.Context) {
	var req models.BillRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	landlordID := c.GetInt64("user_id")

	// Verify room ownership and get current room price
	var currentRoomPrice float64
	err := database.DB.QueryRow(
		"SELECT price FROM rooms WHERE id = ? AND landlord_id = ?", req.RoomID, landlordID,
	).Scan(&currentRoomPrice)
	if err != nil {
		c.JSON(http.StatusForbidden, gin.H{"error": "Room not found or not owned by you"})
		return
	}

	// Use agreed_price from tenant if exists (price locked at move-in time)
	// If landlord changed room price, tenant still pays agreed_price for current month
	// New price applies only to new tenants or when landlord explicitly updates agreed_price
	var agreedPrice float64
	err = database.DB.QueryRow(
		"SELECT agreed_price FROM tenants WHERE room_id = ? AND agreed_price > 0 LIMIT 1", req.RoomID,
	).Scan(&agreedPrice)
	if err != nil || agreedPrice == 0 {
		agreedPrice = currentRoomPrice // No tenant or no agreed price, use current
	}

	// Get landlord's pricing settings
	var elPrice, waterPrice float64
	err = database.DB.QueryRow(
		"SELECT electricity_price, water_price FROM settings WHERE landlord_id = ?", landlordID,
	).Scan(&elPrice, &waterPrice)
	if err != nil {
		elPrice = utils.DefaultElectricityPrice
		waterPrice = utils.DefaultWaterPrice
	}

	// Calculate total using agreed room price
	electricityUsage := req.ElectricityNew - req.ElectricityOld
	if electricityUsage < 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "New electricity reading must be >= old reading"})
		return
	}
	total := agreedPrice + electricityUsage*elPrice + req.Water*waterPrice

	result, err := database.DB.Exec(
		`INSERT INTO bills (room_id, month, electricity_old, electricity_new, water, total, status)
		 VALUES (?, ?, ?, ?, ?, ?, 'PENDING')`,
		req.RoomID, req.Month, req.ElectricityOld, req.ElectricityNew, req.Water, total,
	)
	if err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": "Bill already exists for this room and month"})
		return
	}

	id, _ := result.LastInsertId()
	c.JSON(http.StatusCreated, models.Bill{
		ID: id, RoomID: req.RoomID, Month: req.Month,
		ElectricityOld: req.ElectricityOld, ElectricityNew: req.ElectricityNew,
		Water: req.Water, Total: total, Status: "PENDING",
	})
}

func GetBillsByRoom(c *gin.Context) {
	roomID, err := strconv.ParseInt(c.Param("room_id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid room ID"})
		return
	}

	rows, err := database.DB.Query(
		`SELECT b.id, b.room_id, b.month, b.electricity_old, b.electricity_new, b.water, b.total, b.status, r.name
		 FROM bills b JOIN rooms r ON r.id = b.room_id
		 WHERE b.room_id = ? ORDER BY b.month DESC`, roomID,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch bills"})
		return
	}
	defer rows.Close()

	var bills []models.Bill
	for rows.Next() {
		var b models.Bill
		rows.Scan(&b.ID, &b.RoomID, &b.Month, &b.ElectricityOld, &b.ElectricityNew, &b.Water, &b.Total, &b.Status, &b.RoomName)
		bills = append(bills, b)
	}
	if bills == nil {
		bills = []models.Bill{}
	}
	c.JSON(http.StatusOK, bills)
}

func GetMyBills(c *gin.Context) {
	userID := c.GetInt64("user_id")

	rows, err := database.DB.Query(
		`SELECT b.id, b.room_id, b.month, b.electricity_old, b.electricity_new, b.water, b.total, b.status, r.name
		 FROM bills b
		 JOIN rooms r ON r.id = b.room_id
		 JOIN tenants t ON t.room_id = b.room_id
		 WHERE t.user_id = ?
		 ORDER BY b.month DESC`, userID,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch bills"})
		return
	}
	defer rows.Close()

	var bills []models.Bill
	for rows.Next() {
		var b models.Bill
		rows.Scan(&b.ID, &b.RoomID, &b.Month, &b.ElectricityOld, &b.ElectricityNew, &b.Water, &b.Total, &b.Status, &b.RoomName)
		bills = append(bills, b)
	}
	if bills == nil {
		bills = []models.Bill{}
	}
	c.JSON(http.StatusOK, bills)
}

func GetAllBills(c *gin.Context) {
	landlordID := c.GetInt64("user_id")

	rows, err := database.DB.Query(
		`SELECT b.id, b.room_id, b.month, b.electricity_old, b.electricity_new, b.water, b.total, b.status, r.name
		 FROM bills b JOIN rooms r ON r.id = b.room_id
		 WHERE r.landlord_id = ?
		 ORDER BY b.month DESC`, landlordID,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch bills"})
		return
	}
	defer rows.Close()

	var bills []models.Bill
	for rows.Next() {
		var b models.Bill
		rows.Scan(&b.ID, &b.RoomID, &b.Month, &b.ElectricityOld, &b.ElectricityNew, &b.Water, &b.Total, &b.Status, &b.RoomName)
		bills = append(bills, b)
	}
	if bills == nil {
		bills = []models.Bill{}
	}
	c.JSON(http.StatusOK, bills)
}

func UpdateBillStatus(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid bill ID"})
		return
	}

	var req models.UpdateBillStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	result, err := database.DB.Exec("UPDATE bills SET status = ? WHERE id = ?", req.Status, id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update bill"})
		return
	}

	affected, _ := result.RowsAffected()
	if affected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Bill not found"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Bill status updated"})
}
