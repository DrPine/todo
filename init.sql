-- Initialize todo database

-- Create users table
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  is_admin BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Create todos table
CREATE TABLE IF NOT EXISTS todos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  completed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Insert default admin user
-- Password: Test@12345678
-- Hash generated from: bcrypt.hash('Test@12345678', 10)
-- Correct hash: $2a$10$SoE0Aefwr40uioGmBnJLMuEnRZC/uSEDUp/VQXixWzbKvk6UWoSga
INSERT INTO users (email, password, is_admin) VALUES 
('admin@localhost', '$2a$10$SoE0Aefwr40uioGmBnJLMuEnRZC/uSEDUp/VQXixWzbKvk6UWoSga', TRUE);

-- Insert sample todos for admin
INSERT INTO todos (user_id, title, description, completed) VALUES
(1, 'Learn Docker', 'Master Docker and containerization', FALSE),
(1, 'Build Node.js API', 'Create REST API with Express', FALSE),
(1, 'Deploy to production', 'Set up CI/CD pipeline', FALSE);

