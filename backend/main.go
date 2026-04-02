package main

import (
	"log"
	"net/http"
	"os"

	"tenant-management/database"
	"tenant-management/handlers"
	"tenant-management/middlewares"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

func main() {
	database.Init()

	if os.Getenv("GIN_MODE") == "release" {
		gin.SetMode(gin.ReleaseMode)
	}

	r := gin.Default()

	r.Use(cors.New(cors.Config{
		AllowOrigins:     []string{"*"},
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Authorization"},
		AllowCredentials: false,
	}))

	// Public routes
	r.POST("/api/register", handlers.Register)
	r.POST("/api/login", handlers.Login)
	r.GET("/api/public/rooms", handlers.GetAvailableRooms)
	r.Static("/api/uploads", "./uploads")

	// Protected routes
	api := r.Group("/api")
	api.Use(middlewares.AuthRequired())
	{
		api.GET("/me", handlers.GetMe)
		api.POST("/upload", handlers.UploadImage)

		// Admin routes (landlord only)
		admin := api.Group("/admin")
		admin.Use(middlewares.RoleRequired("landlord"))
		{
			admin.POST("/users", handlers.AdminCreateUser)
			admin.GET("/users", handlers.AdminGetAllUsers)
			admin.DELETE("/users/:id", handlers.AdminDeleteUser)
			admin.GET("/stats", handlers.AdminGetStats)
		}

		// Settings
		api.GET("/settings", handlers.GetSettings)
		api.PUT("/settings", middlewares.RoleRequired("landlord"), handlers.UpdateSettings)
		api.GET("/settings/room/:room_id", handlers.GetSettingsByRoom)

		// Rooms
		rooms := api.Group("/rooms")
		{
			rooms.GET("", handlers.GetRooms)
			rooms.GET("/:id", handlers.GetRoom)
			rooms.POST("", middlewares.RoleRequired("landlord"), handlers.CreateRoom)
			rooms.PUT("/:id", middlewares.RoleRequired("landlord"), handlers.UpdateRoom)
			rooms.DELETE("/:id", middlewares.RoleRequired("landlord"), handlers.DeleteRoom)
		}

		// Tenants
		tenants := api.Group("/tenants")
		{
			tenants.POST("", middlewares.RoleRequired("landlord"), handlers.AssignTenant)
			tenants.POST("/request", middlewares.RoleRequired("tenant"), handlers.TenantRequestRoom)
			tenants.GET("/room/:room_id", handlers.GetTenantsByRoom)
			tenants.DELETE("/:id", middlewares.RoleRequired("landlord"), handlers.RemoveTenant)
			tenants.PUT("/:id/price", middlewares.RoleRequired("landlord"), handlers.UpdateTenantPrice)
			tenants.GET("/users", middlewares.RoleRequired("landlord"), handlers.GetAllTenantUsers)
		}

		// Bills
		bills := api.Group("/bills")
		{
			bills.POST("", middlewares.RoleRequired("landlord"), handlers.CreateBill)
			bills.GET("/room/:room_id", handlers.GetBillsByRoom)
			bills.GET("/my", handlers.GetMyBills)
			bills.GET("/all", middlewares.RoleRequired("landlord"), handlers.GetAllBills)
			bills.PUT("/:id/status", handlers.UpdateBillStatus)
		}

		// Payments
		payments := api.Group("/payments")
		{
			payments.POST("", middlewares.RoleRequired("tenant"), handlers.SubmitPayment)
			payments.PUT("/:id/confirm", middlewares.RoleRequired("landlord"), handlers.ConfirmPayment)
			payments.PUT("/:id/reject", middlewares.RoleRequired("landlord"), handlers.RejectPayment)
			payments.GET("/bill/:bill_id", handlers.GetPaymentsByBill)
			payments.GET("/all", middlewares.RoleRequired("landlord"), handlers.GetAllPayments)
		}
	}

	// Serve frontend static files (built React app)
	r.StaticFile("/", "./static/index.html")
	r.Static("/assets", "./static/assets")
	r.StaticFile("/favicon.svg", "./static/favicon.svg")
	// SPA fallback: any non-API route serves index.html
	r.NoRoute(func(c *gin.Context) {
		c.File("./static/index.html")
	})

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("Server starting on :%s", port)
	if err := http.ListenAndServe(":"+port, r.Handler()); err != nil {
		log.Fatal("Failed to start server:", err)
	}
}
