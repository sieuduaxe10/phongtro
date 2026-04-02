package database

import (
	"database/sql"
	"log"

	"golang.org/x/crypto/bcrypt"
	_ "modernc.org/sqlite"
)

var DB *sql.DB

func Init() {
	var err error
	DB, err = sql.Open("sqlite", "./db.sqlite")
	if err != nil {
		log.Fatal("Failed to open database:", err)
	}

	DB.SetMaxOpenConns(1)

	if err = DB.Ping(); err != nil {
		log.Fatal("Failed to ping database:", err)
	}

	migrate()
	seed()
	log.Println("Database initialized successfully")
}

func migrate() {
	queries := []string{
		`CREATE TABLE IF NOT EXISTS users (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			name TEXT NOT NULL,
			phone TEXT NOT NULL UNIQUE,
			password TEXT NOT NULL,
			role TEXT NOT NULL CHECK(role IN ('landlord', 'tenant')),
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP
		)`,
		`CREATE TABLE IF NOT EXISTS rooms (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			name TEXT NOT NULL,
			price REAL NOT NULL,
			landlord_id INTEGER NOT NULL,
			FOREIGN KEY (landlord_id) REFERENCES users(id)
		)`,
		`CREATE TABLE IF NOT EXISTS tenants (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			user_id INTEGER NOT NULL UNIQUE,
			room_id INTEGER NOT NULL,
			cccd_number TEXT,
			agreed_price REAL NOT NULL DEFAULT 0,
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
			FOREIGN KEY (user_id) REFERENCES users(id),
			FOREIGN KEY (room_id) REFERENCES rooms(id)
		)`,
		`CREATE TABLE IF NOT EXISTS bills (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			room_id INTEGER NOT NULL,
			month TEXT NOT NULL,
			electricity_old REAL NOT NULL DEFAULT 0,
			electricity_new REAL NOT NULL DEFAULT 0,
			water REAL NOT NULL DEFAULT 0,
			total REAL NOT NULL DEFAULT 0,
			status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING', 'PAID', 'CONFIRMED')),
			FOREIGN KEY (room_id) REFERENCES rooms(id),
			UNIQUE(room_id, month)
		)`,
		`CREATE TABLE IF NOT EXISTS settings (
			landlord_id INTEGER PRIMARY KEY,
			electricity_price REAL NOT NULL DEFAULT 3500,
			water_price REAL NOT NULL DEFAULT 100000,
			bank_name TEXT NOT NULL DEFAULT '',
			bank_account TEXT NOT NULL DEFAULT '',
			bank_owner TEXT NOT NULL DEFAULT '',
			FOREIGN KEY (landlord_id) REFERENCES users(id)
		)`,
		`CREATE TABLE IF NOT EXISTS payments (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			bill_id INTEGER NOT NULL,
			user_id INTEGER NOT NULL,
			proof_image TEXT,
			status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING', 'CONFIRMED', 'REJECTED')),
			note TEXT,
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
			FOREIGN KEY (bill_id) REFERENCES bills(id),
			FOREIGN KEY (user_id) REFERENCES users(id)
		)`,
	}

	for _, q := range queries {
		if _, err := DB.Exec(q); err != nil {
			log.Fatal("Migration failed:", err)
		}
	}
}

// seed creates the default admin landlord if no landlords exist
func seed() {
	var count int
	DB.QueryRow("SELECT COUNT(*) FROM users WHERE role = 'landlord'").Scan(&count)
	if count > 0 {
		return
	}

	hash, err := bcrypt.GenerateFromPassword([]byte("admin123"), bcrypt.DefaultCost)
	if err != nil {
		log.Fatal("Failed to hash seed password:", err)
	}

	_, err = DB.Exec(
		"INSERT INTO users (name, phone, password, role) VALUES (?, ?, ?, ?)",
		"Admin Chủ Trọ", "0900000000", string(hash), "landlord",
	)
	if err != nil {
		log.Println("Seed landlord already exists or failed:", err)
		return
	}

	// Seed default settings
	DB.Exec(`INSERT OR IGNORE INTO settings (landlord_id, electricity_price, water_price, bank_name, bank_account, bank_owner)
		VALUES (1, 3500, 100000, 'VietinBank', '108872110511', 'Admin Chu Tro')`)

	log.Println("Created default landlord: phone=0900000000, password=admin123")
}
