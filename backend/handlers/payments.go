package handlers

import (
	"net/http"
	"strconv"

	"tenant-management/database"
	"tenant-management/models"

	"github.com/gin-gonic/gin"
)

func SubmitPayment(c *gin.Context) {
	var req models.PaymentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userID := c.GetInt64("user_id")

	var status string
	err := database.DB.QueryRow("SELECT status FROM bills WHERE id = ?", req.BillID).Scan(&status)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Bill not found"})
		return
	}
	if status == "CONFIRMED" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Bill already confirmed"})
		return
	}

	result, err := database.DB.Exec(
		"INSERT INTO payments (bill_id, user_id, proof_image, status) VALUES (?, ?, ?, 'PENDING')",
		req.BillID, userID, req.ProofImage,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to submit payment"})
		return
	}

	database.DB.Exec("UPDATE bills SET status = 'PAID' WHERE id = ?", req.BillID)

	id, _ := result.LastInsertId()
	c.JSON(http.StatusCreated, gin.H{"id": id, "message": "Payment submitted"})
}

func ConfirmPayment(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid payment ID"})
		return
	}

	landlordID := c.GetInt64("user_id")

	var billID int64
	err = database.DB.QueryRow(
		`SELECT p.bill_id FROM payments p
		 JOIN bills b ON b.id = p.bill_id
		 JOIN rooms r ON r.id = b.room_id
		 WHERE p.id = ? AND r.landlord_id = ?`, id, landlordID,
	).Scan(&billID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Payment not found or not authorized"})
		return
	}

	database.DB.Exec("UPDATE payments SET status = 'CONFIRMED' WHERE id = ?", id)
	database.DB.Exec("UPDATE bills SET status = 'CONFIRMED' WHERE id = ?", billID)

	c.JSON(http.StatusOK, gin.H{"message": "Đã xác nhận thanh toán"})
}

// RejectPayment — landlord rejects payment, bill goes back to PENDING
func RejectPayment(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid payment ID"})
		return
	}

	var req struct {
		Note string `json:"note"`
	}
	c.ShouldBindJSON(&req)
	if req.Note == "" {
		req.Note = "Chủ trọ chưa nhận được tiền. Vui lòng kiểm tra lại."
	}

	landlordID := c.GetInt64("user_id")

	var billID int64
	err = database.DB.QueryRow(
		`SELECT p.bill_id FROM payments p
		 JOIN bills b ON b.id = p.bill_id
		 JOIN rooms r ON r.id = b.room_id
		 WHERE p.id = ? AND r.landlord_id = ?`, id, landlordID,
	).Scan(&billID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Payment not found or not authorized"})
		return
	}

	// Reject payment and revert bill to PENDING
	database.DB.Exec("UPDATE payments SET status = 'REJECTED', note = ? WHERE id = ?", req.Note, id)
	database.DB.Exec("UPDATE bills SET status = 'PENDING' WHERE id = ?", billID)

	c.JSON(http.StatusOK, gin.H{"message": "Đã từ chối thanh toán"})
}

func GetPaymentsByBill(c *gin.Context) {
	billID, err := strconv.ParseInt(c.Param("bill_id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid bill ID"})
		return
	}

	rows, err := database.DB.Query(
		`SELECT p.id, p.bill_id, p.user_id, p.proof_image, p.status, p.note, p.created_at, u.name
		 FROM payments p JOIN users u ON u.id = p.user_id
		 WHERE p.bill_id = ? ORDER BY p.created_at DESC`, billID,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch payments"})
		return
	}
	defer rows.Close()

	var payments []models.Payment
	for rows.Next() {
		var p models.Payment
		rows.Scan(&p.ID, &p.BillID, &p.UserID, &p.ProofImage, &p.Status, &p.Note, &p.CreatedAt, &p.UserName)
		payments = append(payments, p)
	}
	if payments == nil {
		payments = []models.Payment{}
	}
	c.JSON(http.StatusOK, payments)
}

func GetAllPayments(c *gin.Context) {
	landlordID := c.GetInt64("user_id")

	rows, err := database.DB.Query(
		`SELECT p.id, p.bill_id, p.user_id, p.proof_image, p.status, p.note, p.created_at, u.name, b.month, r.name
		 FROM payments p
		 JOIN users u ON u.id = p.user_id
		 JOIN bills b ON b.id = p.bill_id
		 JOIN rooms r ON r.id = b.room_id
		 WHERE r.landlord_id = ?
		 ORDER BY p.created_at DESC`, landlordID,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch payments"})
		return
	}
	defer rows.Close()

	var payments []models.Payment
	for rows.Next() {
		var p models.Payment
		rows.Scan(&p.ID, &p.BillID, &p.UserID, &p.ProofImage, &p.Status, &p.Note, &p.CreatedAt, &p.UserName, &p.Month, &p.RoomName)
		payments = append(payments, p)
	}
	if payments == nil {
		payments = []models.Payment{}
	}
	c.JSON(http.StatusOK, payments)
}
