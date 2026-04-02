package models

import "time"

type User struct {
	ID        int64     `json:"id"`
	Name      string    `json:"name"`
	Phone     string    `json:"phone"`
	Password  string    `json:"-"`
	Role      string    `json:"role"`
	CreatedAt time.Time `json:"created_at"`
}

type Room struct {
	ID         int64   `json:"id"`
	Name       string  `json:"name"`
	Price      float64 `json:"price"`
	LandlordID int64   `json:"landlord_id"`
}

type Tenant struct {
	ID          int64   `json:"id"`
	UserID      int64   `json:"user_id"`
	RoomID      int64   `json:"room_id"`
	CCCDNumber  *string `json:"cccd_number"`
	AgreedPrice float64 `json:"agreed_price"`
	CreatedAt   string  `json:"created_at,omitempty"`
	UserName    string  `json:"user_name,omitempty"`
	UserPhone   string  `json:"user_phone,omitempty"`
	RoomName    string  `json:"room_name,omitempty"`
}

type Bill struct {
	ID             int64   `json:"id"`
	RoomID         int64   `json:"room_id"`
	Month          string  `json:"month"`
	ElectricityOld float64 `json:"electricity_old"`
	ElectricityNew float64 `json:"electricity_new"`
	Water          float64 `json:"water"`
	Total          float64 `json:"total"`
	Status         string  `json:"status"`
	RoomName       string  `json:"room_name,omitempty"`
}

type Payment struct {
	ID         int64   `json:"id"`
	BillID     int64   `json:"bill_id"`
	UserID     int64   `json:"user_id"`
	ProofImage *string `json:"proof_image"`
	Status     string  `json:"status"`
	Note       *string `json:"note"`
	CreatedAt  string  `json:"created_at"`
	UserName   string  `json:"user_name,omitempty"`
	Month      string  `json:"month,omitempty"`
	RoomName   string  `json:"room_name,omitempty"`
}

// Request/Response types

type RegisterRequest struct {
	Name     string `json:"name" binding:"required"`
	Phone    string `json:"phone" binding:"required"`
	Password string `json:"password" binding:"required,min=6"`
	Role     string `json:"role" binding:"required,oneof=landlord tenant"`
}

type LoginRequest struct {
	Phone    string `json:"phone" binding:"required"`
	Password string `json:"password" binding:"required"`
}

type LoginResponse struct {
	Token string `json:"token"`
	User  User   `json:"user"`
}

type RoomRequest struct {
	Name  string  `json:"name" binding:"required"`
	Price float64 `json:"price" binding:"required,gt=0"`
}

type TenantRequest struct {
	UserID     int64   `json:"user_id" binding:"required"`
	RoomID     int64   `json:"room_id" binding:"required"`
	CCCDNumber *string `json:"cccd_number"`
}

type BillRequest struct {
	RoomID         int64   `json:"room_id" binding:"required"`
	Month          string  `json:"month" binding:"required"`
	ElectricityOld float64 `json:"electricity_old" binding:"gte=0"`
	ElectricityNew float64 `json:"electricity_new" binding:"gte=0"`
	Water          float64 `json:"water" binding:"gte=0"`
}

type PaymentRequest struct {
	BillID     int64   `json:"bill_id" binding:"required"`
	ProofImage *string `json:"proof_image"`
}

type UpdateBillStatusRequest struct {
	Status string `json:"status" binding:"required,oneof=PENDING PAID CONFIRMED"`
}

// Settings — per-landlord configuration
type Settings struct {
	LandlordID       int64   `json:"landlord_id"`
	ElectricityPrice float64 `json:"electricity_price"`
	WaterPrice       float64 `json:"water_price"`
	BankName         string  `json:"bank_name"`
	BankAccount      string  `json:"bank_account"`
	BankOwner        string  `json:"bank_owner"`
}

type SettingsRequest struct {
	ElectricityPrice float64 `json:"electricity_price" binding:"gte=0"`
	WaterPrice       float64 `json:"water_price" binding:"gte=0"`
	BankName         string  `json:"bank_name"`
	BankAccount      string  `json:"bank_account"`
	BankOwner        string  `json:"bank_owner"`
}
