-- Migration script to add email verification fields to existing users table
-- Run this if you already have a database and need to add the new columns
-- Usage: docker exec mariadb_container mariadb -u root -p"YOUR_PASSWORD" YOUR_DATABASE < migrate-add-email-verification.sql

-- Add email verification columns (MariaDB compatible)
-- Note: MariaDB doesn't support IF NOT EXISTS for ADD COLUMN, so this will fail if columns already exist
ALTER TABLE users
ADD COLUMN email_verified BOOLEAN DEFAULT FALSE,
ADD COLUMN verification_token VARCHAR(255) DEFAULT NULL,
ADD COLUMN verification_token_expires DATETIME DEFAULT NULL;

-- Update existing users to have email_verified set to TRUE (assuming existing users are trusted)
-- Comment out the line below if you want existing users to verify their emails
UPDATE users SET email_verified = TRUE WHERE email_verified = FALSE OR email_verified IS NULL;

SELECT 'Migration completed successfully!' as status;
