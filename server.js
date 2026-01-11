require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// MySQL Connection Pool
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Authentication Middleware
const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, async (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }

    // Verify user still exists in database
    try {
      const connection = await pool.getConnection();
      const [users] = await connection.query(
        'SELECT id, email, is_admin FROM users WHERE id = ?',
        [user.id]
      );
      connection.release();

      if (users.length === 0) {
        return res.status(401).json({
          error: 'User no longer exists. Please log out and log in again.',
          code: 'USER_NOT_FOUND'
        });
      }

      req.user = user;
      next();
    } catch (dbError) {
      console.error('Error verifying user:', dbError);
      return res.status(500).json({ error: 'Authentication verification failed' });
    }
  });
};

// Admin Check Middleware
const adminOnly = (req, res, next) => {
  if (!req.user.is_admin) {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
};

// Helper function to generate JWT
const generateToken = (user) => {
  return jwt.sign(
    { id: user.id, email: user.email, is_admin: user.is_admin },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
};

// Initialize default admin user on startup
const initializeAdminUser = async () => {
  try {
    const connection = await pool.getConnection();
    
    // Check if admin user exists
    const [adminUsers] = await connection.query(
      'SELECT id FROM users WHERE is_admin = TRUE LIMIT 1'
    );
    
    if (adminUsers.length === 0) {
      // No admin exists, create one from environment variables
      const adminUsername = process.env.DEFAULT_ADMIN_USERNAME || 'admin';
      const adminPassword = process.env.DEFAULT_ADMIN_PASSWORD || 'Admin@2025Security';
      const adminEmail = `${adminUsername}@localhost`; // Generate email from username
      
      // Hash the password
      const hashedPassword = await bcrypt.hash(adminPassword, 10);
      
      // Create admin user
      await connection.query(
        'INSERT INTO users (username, email, password, is_admin) VALUES (?, ?, ?, TRUE)',
        [adminUsername, adminEmail, hashedPassword]
      );
      
      console.log(`✓ Default admin user created: ${adminUsername}`);
    } else {
      console.log('✓ Admin user already exists');
    }
    
    connection.release();
  } catch (error) {
    console.error('Error initializing admin user:', error);
    // Don't crash the server, just log the error
  }
};

// ============================================
// AUTHENTICATION ROUTES
// ============================================

// Register new user
app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, username } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    // Extract username from email if not provided
    let finalUsername = username || email.split('@')[0];

    // Validate username
    const usernameRegex = /^[a-zA-Z0-9_-]{3,}$/;
    if (!usernameRegex.test(finalUsername)) {
      return res.status(400).json({ error: 'Username must be at least 3 characters (alphanumeric, underscore, hyphen)' });
    }

    // Validate password strength
    // At least 8 characters, uppercase, lowercase, number, special char
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).{8,}$/;
    if (!passwordRegex.test(password)) {
      return res.status(400).json({
        error: 'Password must be at least 8 characters with uppercase, lowercase, number, and special character'
      });
    }

    const connection = await pool.getConnection();

    // Check if user exists (by email or username)
    const [existing] = await connection.query(
      'SELECT id FROM users WHERE email = ? OR username = ?',
      [email, finalUsername]
    );

    if (existing.length > 0) {
      connection.release();
      return res.status(409).json({ error: 'Email or username already registered' });
    }

    // Hash password with bcrypt (NSA NIST recommendation)
    const hashedPassword = await bcrypt.hash(password, 10);

    const [result] = await connection.query(
      'INSERT INTO users (username, email, password, is_admin) VALUES (?, ?, ?, FALSE)',
      [finalUsername, email, hashedPassword]
    );

    connection.release();

    const token = generateToken({ id: result.insertId, email, username: finalUsername, is_admin: false });

    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: { id: result.insertId, email, username: finalUsername, is_admin: false }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Username/Email and password are required' });
    }

    const connection = await pool.getConnection();
    // Allow login with either email or username
    const [users] = await connection.query(
      'SELECT id, username, email, password, is_admin FROM users WHERE email = ? OR username = ?',
      [email, email]
    );
    connection.release();

    if (users.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = users[0];
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = generateToken(user);

    res.json({
      message: 'Login successful',
      token,
      user: { id: user.id, email: user.email, username: user.username, is_admin: user.is_admin }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// ============================================
// USER PROFILE ROUTES (Protected)
// ============================================

// Get current user profile
app.get('/api/user/profile', authenticateToken, async (req, res) => {
  try {
    const connection = await pool.getConnection();
    const [users] = await connection.query(
      'SELECT id, username, email, is_admin, email_verified, created_at FROM users WHERE id = ?',
      [req.user.id]
    );
    connection.release();

    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(users[0]);
  } catch (error) {
    console.error('Error fetching profile:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

// Change password
app.post('/api/user/change-password', authenticateToken, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new passwords are required' });
    }

    // Validate new password strength
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).{8,}$/;
    if (!passwordRegex.test(newPassword)) {
      return res.status(400).json({
        error: 'Password must be at least 8 characters with uppercase, lowercase, number, and special character'
      });
    }

    const connection = await pool.getConnection();

    // Get current password hash
    const [users] = await connection.query(
      'SELECT password FROM users WHERE id = ?',
      [req.user.id]
    );

    if (users.length === 0) {
      connection.release();
      return res.status(404).json({ error: 'User not found' });
    }

    // Verify current password
    const isPasswordValid = await bcrypt.compare(currentPassword, users[0].password);
    if (!isPasswordValid) {
      connection.release();
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password
    await connection.query(
      'UPDATE users SET password = ? WHERE id = ?',
      [hashedPassword, req.user.id]
    );
    connection.release();

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Error changing password:', error);
    res.status(500).json({ error: 'Failed to change password' });
  }
});

// Update account (username, email)
app.put('/api/user/account', authenticateToken, async (req, res) => {
  try {
    const { username, email } = req.body;

    if (!username && !email) {
      return res.status(400).json({ error: 'At least one field (username or email) is required' });
    }

    const connection = await pool.getConnection();
    const updates = [];
    const values = [];

    // Validate and update username
    if (username !== undefined) {
      const usernameRegex = /^[a-zA-Z0-9_-]{3,}$/;
      if (!usernameRegex.test(username)) {
        connection.release();
        return res.status(400).json({ error: 'Username must be at least 3 characters (alphanumeric, underscore, hyphen)' });
      }

      // Check if username is already taken
      const [existingUsername] = await connection.query(
        'SELECT id FROM users WHERE username = ? AND id != ?',
        [username, req.user.id]
      );

      if (existingUsername.length > 0) {
        connection.release();
        return res.status(409).json({ error: 'Username already taken' });
      }

      updates.push('username = ?');
      values.push(username);
    }

    // Validate and update email
    if (email !== undefined) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        connection.release();
        return res.status(400).json({ error: 'Invalid email format' });
      }

      // Check if email is already taken
      const [existingEmail] = await connection.query(
        'SELECT id FROM users WHERE email = ? AND id != ?',
        [email, req.user.id]
      );

      if (existingEmail.length > 0) {
        connection.release();
        return res.status(409).json({ error: 'Email already taken' });
      }

      updates.push('email = ?');
      values.push(email);

      // Reset email verification if email changed
      updates.push('email_verified = FALSE');
      updates.push('verification_token = NULL');
      updates.push('verification_token_expires = NULL');
    }

    if (updates.length === 0) {
      connection.release();
      return res.status(400).json({ error: 'No changes to apply' });
    }

    values.push(req.user.id);
    const query = `UPDATE users SET ${updates.join(', ')} WHERE id = ?`;

    await connection.query(query, values);

    // Fetch updated user data
    const [updatedUsers] = await connection.query(
      'SELECT id, username, email, is_admin, email_verified FROM users WHERE id = ?',
      [req.user.id]
    );
    connection.release();

    // Generate new token with updated info
    const newToken = generateToken(updatedUsers[0]);

    res.json({
      message: 'Account updated successfully',
      token: newToken,
      user: updatedUsers[0]
    });
  } catch (error) {
    console.error('Error updating account:', error);
    res.status(500).json({ error: 'Failed to update account' });
  }
});

// Send verification email
app.post('/api/user/send-verification', authenticateToken, async (req, res) => {
  try {
    const connection = await pool.getConnection();

    // Check if already verified
    const [users] = await connection.query(
      'SELECT email_verified, email FROM users WHERE id = ?',
      [req.user.id]
    );

    if (users.length === 0) {
      connection.release();
      return res.status(404).json({ error: 'User not found' });
    }

    if (users[0].email_verified) {
      connection.release();
      return res.status(400).json({ error: 'Email already verified' });
    }

    // Generate verification token
    const crypto = require('crypto');
    const verificationToken = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    await connection.query(
      'UPDATE users SET verification_token = ?, verification_token_expires = ? WHERE id = ?',
      [verificationToken, expiresAt, req.user.id]
    );
    connection.release();

    // In a real application, send email here
    // For now, we'll just return the token (in production, this would be sent via email)
    console.log(`Verification link: http://localhost:${PORT}/verify-email?token=${verificationToken}`);

    res.json({
      message: 'Verification email sent. Check console for link (in development)',
      verificationToken: process.env.NODE_ENV === 'development' ? verificationToken : undefined
    });
  } catch (error) {
    console.error('Error sending verification:', error);
    res.status(500).json({ error: 'Failed to send verification email' });
  }
});

// Verify email with token
app.post('/api/user/verify-email', async (req, res) => {
  try {
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({ error: 'Verification token is required' });
    }

    const connection = await pool.getConnection();

    const [users] = await connection.query(
      'SELECT id, email_verified, verification_token_expires FROM users WHERE verification_token = ?',
      [token]
    );

    if (users.length === 0) {
      connection.release();
      return res.status(404).json({ error: 'Invalid verification token' });
    }

    const user = users[0];

    if (user.email_verified) {
      connection.release();
      return res.status(400).json({ error: 'Email already verified' });
    }

    // Check if token expired
    if (new Date() > new Date(user.verification_token_expires)) {
      connection.release();
      return res.status(400).json({ error: 'Verification token expired. Please request a new one.' });
    }

    // Mark email as verified
    await connection.query(
      'UPDATE users SET email_verified = TRUE, verification_token = NULL, verification_token_expires = NULL WHERE id = ?',
      [user.id]
    );
    connection.release();

    res.json({ message: 'Email verified successfully' });
  } catch (error) {
    console.error('Error verifying email:', error);
    res.status(500).json({ error: 'Failed to verify email' });
  }
});

// ============================================
// TODO ROUTES (Protected)
// ============================================

// Get all todos for authenticated user
app.get('/api/todos', authenticateToken, async (req, res) => {
  try {
    const connection = await pool.getConnection();
    const [todos] = await connection.query(
      'SELECT * FROM todos WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    connection.release();
    res.json(todos);
  } catch (error) {
    console.error('Error fetching todos:', error);
    res.status(500).json({ error: 'Failed to fetch todos' });
  }
});

// Get todo by ID
app.get('/api/todos/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const connection = await pool.getConnection();
    const [todos] = await connection.query(
      'SELECT * FROM todos WHERE id = ? AND user_id = ?',
      [id, req.user.id]
    );
    connection.release();

    if (todos.length === 0) {
      return res.status(404).json({ error: 'Todo not found' });
    }
    res.json(todos[0]);
  } catch (error) {
    console.error('Error fetching todo:', error);
    res.status(500).json({ error: 'Failed to fetch todo' });
  }
});

// Create new todo
app.post('/api/todos', authenticateToken, async (req, res) => {
  try {
    const { title, description, due_date } = req.body;

    if (!title) {
      return res.status(400).json({ error: 'Title is required' });
    }

    const connection = await pool.getConnection();
    const [result] = await connection.query(
      'INSERT INTO todos (user_id, title, description, due_date) VALUES (?, ?, ?, ?)',
      [req.user.id, title, description || null, due_date || null]
    );
    connection.release();

    res.status(201).json({
      id: result.insertId,
      user_id: req.user.id,
      title,
      description: description || null,
      due_date: due_date || null,
      completed: false,
      created_at: new Date()
    });
  } catch (error) {
    console.error('Error creating todo:', error);
    res.status(500).json({ error: 'Failed to create todo' });
  }
});

// Update todo
app.put('/api/todos/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, completed, due_date } = req.body;

    const connection = await pool.getConnection();

    // Verify ownership
    const [existing] = await connection.query(
      'SELECT user_id FROM todos WHERE id = ?',
      [id]
    );

    if (existing.length === 0 || existing[0].user_id !== req.user.id) {
      connection.release();
      return res.status(403).json({ error: 'Not authorized to update this todo' });
    }

    const updates = [];
    const values = [];

    if (title !== undefined) {
      updates.push('title = ?');
      values.push(title);
    }
    if (description !== undefined) {
      updates.push('description = ?');
      values.push(description);
    }
    if (completed !== undefined) {
      updates.push('completed = ?');
      values.push(completed);
    }
    if (due_date !== undefined) {
      updates.push('due_date = ?');
      values.push(due_date);
    }

    if (updates.length === 0) {
      connection.release();
      return res.status(400).json({ error: 'No fields to update' });
    }

    values.push(id);
    const query = `UPDATE todos SET ${updates.join(', ')} WHERE id = ?`;

    await connection.query(query, values);
    connection.release();

    res.json({ message: 'Todo updated successfully' });
  } catch (error) {
    console.error('Error updating todo:', error);
    res.status(500).json({ error: 'Failed to update todo' });
  }
});

// Delete todo
app.delete('/api/todos/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    const connection = await pool.getConnection();

    // Verify ownership
    const [existing] = await connection.query(
      'SELECT user_id FROM todos WHERE id = ?',
      [id]
    );

    if (existing.length === 0 || existing[0].user_id !== req.user.id) {
      connection.release();
      return res.status(403).json({ error: 'Not authorized to delete this todo' });
    }

    await connection.query('DELETE FROM todos WHERE id = ?', [id]);
    connection.release();

    res.json({ message: 'Todo deleted successfully' });
  } catch (error) {
    console.error('Error deleting todo:', error);
    res.status(500).json({ error: 'Failed to delete todo' });
  }
});

// ============================================
// USER MANAGEMENT ROUTES (Admin Only)
// ============================================

// Get all users (admin only)
app.get('/api/admin/users', authenticateToken, adminOnly, async (req, res) => {
  try {
    const connection = await pool.getConnection();
    const [users] = await connection.query(
      'SELECT id, email, is_admin, created_at FROM users'
    );
    connection.release();
    res.json(users);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Get user by ID (admin only)
app.get('/api/admin/users/:id', authenticateToken, adminOnly, async (req, res) => {
  try {
    const { id } = req.params;
    const connection = await pool.getConnection();
    const [users] = await connection.query(
      'SELECT id, email, is_admin, created_at FROM users WHERE id = ?',
      [id]
    );
    connection.release();

    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(users[0]);
  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

// Create user (admin only)
app.post('/api/admin/users', authenticateToken, adminOnly, async (req, res) => {
  try {
    const { email, password, is_admin, username } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const emailRegex = /^[a-zA-Z0-9@._\-+]+$/;
    if (!emailRegex.test(email) || email.length < 3) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).{8,}$/;
    if (!passwordRegex.test(password)) {
      return res.status(400).json({
        error: 'Password must be at least 8 characters with uppercase, lowercase, number, and special character'
      });
    }

    // Derive username from email if not provided
    let finalUsername = username || email.split('@')[0];

    // Validate username like in register route
    const usernameRegex = /^[a-zA-Z0-9_-]{3,}$/;
    if (!usernameRegex.test(finalUsername)) {
      return res.status(400).json({ error: 'Username must be at least 3 characters (alphanumeric, underscore, hyphen)' });
    }

    const connection = await pool.getConnection();

    const [existing] = await connection.query(
      'SELECT id FROM users WHERE email = ? OR username = ?',
      [email, finalUsername]
    );

    if (existing.length > 0) {
      connection.release();
      return res.status(409).json({ error: 'Email or username already registered' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const [result] = await connection.query(
      'INSERT INTO users (username, email, password, is_admin) VALUES (?, ?, ?, ?)',
      [finalUsername, email, hashedPassword, is_admin || false]
    );

    connection.release();

    res.status(201).json({
      id: result.insertId,
      username: finalUsername,
      email,
      is_admin: is_admin || false,
      message: 'User created successfully'
    });
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

// Update user (admin only)
app.put('/api/admin/users/:id', authenticateToken, adminOnly, async (req, res) => {
  try {
    const { id } = req.params;
    const { email, is_admin } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    const connection = await pool.getConnection();

    const [existing] = await connection.query(
      'SELECT id FROM users WHERE email = ? AND id != ?',
      [email, id]
    );

    if (existing.length > 0) {
      connection.release();
      return res.status(409).json({ error: 'Email already in use' });
    }

    const updates = [];
    const values = [];

    if (email !== undefined) {
      updates.push('email = ?');
      values.push(email);
    }
    if (is_admin !== undefined) {
      updates.push('is_admin = ?');
      values.push(is_admin);
    }

    if (updates.length === 0) {
      connection.release();
      return res.status(400).json({ error: 'No fields to update' });
    }

    values.push(id);
    const query = `UPDATE users SET ${updates.join(', ')} WHERE id = ?`;

    const [result] = await connection.query(query, values);
    connection.release();

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ message: 'User updated successfully' });
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// Delete user (admin only)
app.delete('/api/admin/users/:id', authenticateToken, adminOnly, async (req, res) => {
  try {
    const { id } = req.params;

    if (id === req.user.id.toString()) {
      return res.status(400).json({ error: 'Cannot delete your own account' });
    }

    const connection = await pool.getConnection();
    const [result] = await connection.query('DELETE FROM users WHERE id = ?', [id]);
    connection.release();

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

// Reset user password (admin only)
app.post('/api/admin/users/:id/reset-password', authenticateToken, adminOnly, async (req, res) => {
  try {
    const { id } = req.params;
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({ error: 'New password is required' });
    }

    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).{8,}$/;
    if (!passwordRegex.test(password)) {
      return res.status(400).json({
        error: 'Password must be at least 8 characters with uppercase, lowercase, number, and special character'
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const connection = await pool.getConnection();
    const [result] = await connection.query(
      'UPDATE users SET password = ? WHERE id = ?',
      [hashedPassword, id]
    );
    connection.release();

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ message: 'Password reset successfully' });
  } catch (error) {
    console.error('Error resetting password:', error);
    res.status(500).json({ error: 'Failed to reset password' });
  }
});

// Promote/demote user to admin (admin only)
app.post('/api/admin/users/:id/toggle-admin', authenticateToken, adminOnly, async (req, res) => {
  try {
    const { id } = req.params;

    const connection = await pool.getConnection();
    const [user] = await connection.query(
      'SELECT is_admin FROM users WHERE id = ?',
      [id]
    );

    if (user.length === 0) {
      connection.release();
      return res.status(404).json({ error: 'User not found' });
    }

    const newAdminStatus = !user[0].is_admin;
    const [result] = await connection.query(
      'UPDATE users SET is_admin = ? WHERE id = ?',
      [newAdminStatus, id]
    );
    connection.release();

    res.json({
      message: `User ${newAdminStatus ? 'promoted to' : 'demoted from'} admin successfully`,
      is_admin: newAdminStatus
    });
  } catch (error) {
    console.error('Error toggling admin status:', error);
    res.status(500).json({ error: 'Failed to toggle admin status' });
  }
});

// ============================================
// HEALTH CHECK & VERSION
// ============================================

app.get('/health', (req, res) => {
  res.json({ status: 'OK' });
});

app.get('/api/version', (req, res) => {
  res.json({ version: process.env.VERSION || '1.0.0' });
});

// ============================================
// SERVER START
// ============================================

app.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Database: ${process.env.DB_NAME} @ ${process.env.DB_HOST}`);
  
  // Initialize admin user if it doesn't exist
  await initializeAdminUser();
});

process.on('SIGTERM', async () => {
  console.log('SIGTERM received, closing pool');
  await pool.end();
  process.exit(0);
});
