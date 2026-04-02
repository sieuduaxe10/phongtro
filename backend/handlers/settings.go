package handlers

import (
	"net/http"

	"tenant-management/database"
	"tenant-management/models"
	"tenant-management/utils"

	"github.com/gin-gonic/gin"
)

// GetSettings returns the landlord's settings (prices, bank info)
func GetSettings(c *gin.Context) {
	landlordID := c.GetInt64("user_id")

	var s models.Settings
	err := database.DB.QueryRow(
		"SELECT landlord_id, electricity_price, water_price, bank_name, bank_account, bank_owner FROM settings WHERE landlord_id = ?",
		landlordID,
	).Scan(&s.LandlordID, &s.ElectricityPrice, &s.WaterPrice, &s.BankName, &s.BankAccount, &s.BankOwner)

	if err != nil {
		// Return defaults if no settings row exists
		s = models.Settings{
			LandlordID:       landlordID,
			ElectricityPrice: utils.DefaultElectricityPrice,
			WaterPrice:       utils.DefaultWaterPrice,
		}
	}

	c.JSON(http.StatusOK, s)
}

// UpdateSettings creates or updates the landlord's settings
func UpdateSettings(c *gin.Context) {
	var req models.SettingsRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	landlordID := c.GetInt64("user_id")

	_, err := database.DB.Exec(`
		INSERT INTO settings (landlord_id, electricity_price, water_price, bank_name, bank_account, bank_owner)
		VALUES (?, ?, ?, ?, ?, ?)
		ON CONFLICT(landlord_id) DO UPDATE SET
			electricity_price = excluded.electricity_price,
			water_price = excluded.water_price,
			bank_name = excluded.bank_name,
			bank_account = excluded.bank_account,
			bank_owner = excluded.bank_owner
	`, landlordID, req.ElectricityPrice, req.WaterPrice, req.BankName, req.BankAccount, req.BankOwner)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Không thể lưu cài đặt"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Đã lưu cài đặt"})
}

// GetSettingsByRoom returns settings for the landlord who owns a specific room (for tenants)
func GetSettingsByRoom(c *gin.Context) {
	roomID := c.Param("room_id")

	var s models.Settings
	err := database.DB.QueryRow(`
		SELECT s.landlord_id, s.electricity_price, s.water_price, s.bank_name, s.bank_account, s.bank_owner
		FROM settings s
		JOIN rooms r ON r.landlord_id = s.landlord_id
		WHERE r.id = ?
	`, roomID).Scan(&s.LandlordID, &s.ElectricityPrice, &s.WaterPrice, &s.BankName, &s.BankAccount, &s.BankOwner)

	if err != nil {
		s = models.Settings{
			ElectricityPrice: utils.DefaultElectricityPrice,
			WaterPrice:       utils.DefaultWaterPrice,
		}
	}

	c.JSON(http.StatusOK, s)
}
