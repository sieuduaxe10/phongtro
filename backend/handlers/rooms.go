package handlers

import (
	"net/http"
	"strconv"

	"tenant-management/database"
	"tenant-management/models"

	"github.com/gin-gonic/gin"
)

func CreateRoom(c *gin.Context) {
	var req models.RoomRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	landlordID := c.GetInt64("user_id")
	result, err := database.DB.Exec(
		"INSERT INTO rooms (name, price, landlord_id) VALUES (?, ?, ?)",
		req.Name, req.Price, landlordID,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create room"})
		return
	}

	id, _ := result.LastInsertId()
	c.JSON(http.StatusCreated, models.Room{
		ID: id, Name: req.Name, Price: req.Price, LandlordID: landlordID,
	})
}

func GetRooms(c *gin.Context) {
	userID := c.GetInt64("user_id")
	role := c.GetString("role")

	var rows interface{ Close() error }
	var err error

	if role == "landlord" {
		r, e := database.DB.Query("SELECT id, name, price, landlord_id FROM rooms WHERE landlord_id = ?", userID)
		rows, err = r, e
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch rooms"})
			return
		}
		defer r.Close()

		var result []models.Room
		for r.Next() {
			var room models.Room
			r.Scan(&room.ID, &room.Name, &room.Price, &room.LandlordID)
			result = append(result, room)
		}
		if result == nil {
			result = []models.Room{}
		}
		c.JSON(http.StatusOK, result)
	} else {
		r, e := database.DB.Query(
			`SELECT r.id, r.name, r.price, r.landlord_id FROM rooms r
			 JOIN tenants t ON t.room_id = r.id WHERE t.user_id = ?`, userID)
		rows, err = r, e
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch rooms"})
			return
		}
		defer r.Close()
		_ = rows

		var result []models.Room
		for r.Next() {
			var room models.Room
			r.Scan(&room.ID, &room.Name, &room.Price, &room.LandlordID)
			result = append(result, room)
		}
		if result == nil {
			result = []models.Room{}
		}
		c.JSON(http.StatusOK, result)
	}
}

func GetRoom(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid room ID"})
		return
	}

	var room models.Room
	err = database.DB.QueryRow(
		"SELECT id, name, price, landlord_id FROM rooms WHERE id = ?", id,
	).Scan(&room.ID, &room.Name, &room.Price, &room.LandlordID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Room not found"})
		return
	}

	c.JSON(http.StatusOK, room)
}

func UpdateRoom(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid room ID"})
		return
	}

	var req models.RoomRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	landlordID := c.GetInt64("user_id")
	result, err := database.DB.Exec(
		"UPDATE rooms SET name = ?, price = ? WHERE id = ? AND landlord_id = ?",
		req.Name, req.Price, id, landlordID,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update room"})
		return
	}

	affected, _ := result.RowsAffected()
	if affected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Room not found or not owned by you"})
		return
	}

	c.JSON(http.StatusOK, models.Room{
		ID: id, Name: req.Name, Price: req.Price, LandlordID: landlordID,
	})
}

func DeleteRoom(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid room ID"})
		return
	}

	landlordID := c.GetInt64("user_id")
	result, err := database.DB.Exec(
		"DELETE FROM rooms WHERE id = ? AND landlord_id = ?", id, landlordID,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete room"})
		return
	}

	affected, _ := result.RowsAffected()
	if affected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Room not found or not owned by you"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Room deleted"})
}
