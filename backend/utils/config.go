package utils

const (
	JWTSecret   = "tenant-mgmt-secret-key-change-in-production"
	TokenExpiry = 72 // hours

	// Default prices (used when landlord has no settings yet)
	DefaultElectricityPrice = 3500.0
	DefaultWaterPrice       = 100000.0
)
