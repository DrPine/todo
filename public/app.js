// Global state
let token = localStorage.getItem('token');
let currentUser = token ? JSON.parse(localStorage.getItem('user')) : null;

const API_BASE = '/api';

// ============================================
// API WRAPPER FUNCTION
// ============================================

async function apiRequest(url, options = {}) {
  try {
    const response = await fetch(url, options);

    // Check for user not found error
    if (response.status === 401) {
      const data = await response.json();
      if (data.code === 'USER_NOT_FOUND') {
        // User no longer exists in database, force logout
        alert(data.error || 'Your account no longer exists. You will be logged out.');
        logout();
        return null;
      }
    }

    return response;
  } catch (error) {
    throw error;
  }
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

function showError(elementId, message) {
  const element = document.getElementById(elementId);
  if (element) {
    element.textContent = message;
    element.classList.add('show');
    setTimeout(() => {
      element.classList.remove('show');
    }, 5000);
  }
}

function showSuccess(message) {
  const successDiv = document.createElement('div');
  successDiv.className = 'success-message show';
  successDiv.textContent = message;
  document.body.appendChild(successDiv);
  setTimeout(() => {
    successDiv.remove();
  }, 3000);
}

function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
}

// ============================================
// AUTH FUNCTIONS
// ============================================

function setupAuthTabs() {
  const tabButtons = document.querySelectorAll('.tab-button');
  const tabContents = document.querySelectorAll('.tab-content');

  tabButtons.forEach(button => {
    button.addEventListener('click', () => {
      const tab = button.dataset.tab;
      
      tabButtons.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));

      button.classList.add('active');
      document.getElementById(tab + 'Tab').classList.add('active');
    });
  });
}

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const email = document.getElementById('loginEmail').value;
  const password = document.getElementById('loginPassword').value;
  const loginBtn = e.target.querySelector('button[type="submit"]');
  const originalBtnText = loginBtn.textContent;

  try {
    // Show loading state
    loginBtn.disabled = true;
    loginBtn.textContent = 'Logging in...';
    loginBtn.classList.add('loading');

    const response = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (!response.ok) {
      showError('loginError', data.error || 'Login failed');
      return;
    }

    token = data.token;
    currentUser = data.user;
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(currentUser));

    showAuthUI(false);
    loadTodos();
    loadUserInfo();
  } catch (error) {
    console.error('Login error:', error);
    showError('loginError', 'Network error. Please check your connection and try again.');
  } finally {
    // Reset button state
    loginBtn.disabled = false;
    loginBtn.textContent = originalBtnText;
    loginBtn.classList.remove('loading');
  }
});

document.getElementById('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const email = document.getElementById('registerEmail').value;
  const username = document.getElementById('registerUsername').value;
  const password = document.getElementById('registerPassword').value;
  const registerBtn = e.target.querySelector('button[type="submit"]');
  const originalBtnText = registerBtn.textContent;

  try {
    // Show loading state
    registerBtn.disabled = true;
    registerBtn.textContent = 'Creating account...';
    registerBtn.classList.add('loading');

    const response = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, username })
    });

    const data = await response.json();

    if (!response.ok) {
      showError('registerError', data.error || 'Registration failed');
      return;
    }

    token = data.token;
    currentUser = data.user;
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(currentUser));

    showAuthUI(false);
    loadTodos();
    loadUserInfo();
  } catch (error) {
    console.error('Registration error:', error);
    showError('registerError', 'Network error. Please check your connection and try again.');
  } finally {
    // Reset button state
    registerBtn.disabled = false;
    registerBtn.textContent = originalBtnText;
    registerBtn.classList.remove('loading');
  }
});

document.getElementById('logoutBtn').addEventListener('click', () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  localStorage.removeItem('currentPage');
  token = null;
  currentUser = null;
  showAuthUI(true);
  resetForms();
});

// ============================================
// TODO FUNCTIONS
// ============================================

// Enter key support for adding todos
['todoTitle', 'todoDescription', 'todoDueDate'].forEach(fieldId => {
  document.getElementById(fieldId).addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      document.getElementById('addTodoBtn').click();
    }
  });
});

document.getElementById('addTodoBtn').addEventListener('click', async () => {
  const title = document.getElementById('todoTitle').value.trim();
  const description = document.getElementById('todoDescription').value.trim();
  const dueDate = document.getElementById('todoDueDate').value;

  if (!title) {
    showError('todoError', 'Title is required');
    return;
  }

  try {
    const response = await apiRequest(`${API_BASE}/todos`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        title,
        description,
        due_date: dueDate || null
      })
    });

    if (!response) return; // User logged out

    const data = await response.json();

    if (!response.ok) {
      showError('todoError', data.error || 'Failed to add todo');
      return;
    }

    document.getElementById('todoTitle').value = '';
    document.getElementById('todoDescription').value = '';
    document.getElementById('todoDueDate').value = '';
    showSuccess('Todo added successfully');
    loadTodos();
  } catch (error) {
    showError('todoError', 'Failed to add todo');
  }
});

async function loadTodos() {
  try {
    const response = await fetch(`${API_BASE}/todos`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    if (!response.ok) {
      showError('todoError', 'Failed to load todos');
      return;
    }

    const todos = await response.json();
    const todoList = document.getElementById('todoList');
    todoList.innerHTML = '';

    if (todos.length === 0) {
      todoList.innerHTML = '<li style="text-align: center; padding: 20px; color: #95a5a6;">No todos yet. Add one to get started!</li>';
      return;
    }

    todos.forEach(todo => {
      const li = document.createElement('li');
      li.className = `todo-item ${todo.completed ? 'completed' : ''}`;

      const createdDate = todo.created_at ? formatDate(todo.created_at) : '';
      const dueDate = todo.due_date ? formatDate(todo.due_date) : '';
      const isOverdue = todo.due_date && !todo.completed && new Date(todo.due_date) < new Date();

      li.innerHTML = `
        <input type="checkbox" class="todo-checkbox" ${todo.completed ? 'checked' : ''}
               onchange="toggleTodo(${todo.id}, this.checked)">
        <div class="todo-content">
          <div class="todo-title">${escapeHtml(todo.title)}</div>
          ${todo.description ? `<div class="todo-description">${escapeHtml(todo.description)}</div>` : ''}
          <div class="todo-dates">
            <span class="todo-date-created">Created: ${createdDate}</span>
            ${dueDate ? `<span class="todo-date-due ${isOverdue ? 'overdue' : ''}">Due: ${dueDate}</span>` : ''}
          </div>
        </div>
        <div class="todo-actions">
          <button class="btn btn-secondary btn-small" onclick="editTodo(${todo.id})">Edit</button>
          <button class="btn btn-danger btn-small" onclick="deleteTodo(${todo.id})">Delete</button>
        </div>
      `;

      todoList.appendChild(li);
    });
  } catch (error) {
    showError('todoError', 'Failed to load todos');
  }
}

async function toggleTodo(id, completed) {
  // Find the todo item in the DOM
  const checkbox = event.target;
  const todoItem = checkbox.closest('.todo-item');

  try {
    const response = await apiRequest(`${API_BASE}/todos/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ completed })
    });

    if (!response) return; // User logged out

    if (!response.ok) {
      showError('todoError', 'Failed to update todo');
      // Revert checkbox state on error
      checkbox.checked = !completed;
      return;
    }

    // Update UI immediately
    if (completed) {
      todoItem.classList.add('completed');
    } else {
      todoItem.classList.remove('completed');
    }
  } catch (error) {
    showError('todoError', 'Failed to update todo');
    // Revert checkbox state on error
    checkbox.checked = !completed;
  }
}

async function deleteTodo(id) {
  try {
    const response = await fetch(`${API_BASE}/todos/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` }
    });

    if (!response.ok) {
      showError('todoError', 'Failed to delete todo');
      return;
    }

    closeEditTodoModal();
    showSuccess('Todo deleted successfully');
    loadTodos();
  } catch (error) {
    showError('todoError', 'Failed to delete todo');
  }
}

async function editTodo(id) {
  try {
    // Fetch the todo data from the server
    const response = await fetch(`${API_BASE}/todos`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    if (!response.ok) {
      showError('todoError', 'Failed to load todo');
      return;
    }

    const todos = await response.json();
    const todo = todos.find(t => t.id === id);

    if (!todo) {
      showError('todoError', 'Todo not found');
      return;
    }

    // Populate modal with fresh data
    document.getElementById('editTodoId').value = id;
    document.getElementById('editTodoTitle').value = todo.title;
    document.getElementById('editTodoDescription').value = todo.description || '';
    document.getElementById('editTodoCompleted').checked = todo.completed;
    // Format due_date for datetime-local input
    if (todo.due_date) {
      const dueDate = new Date(todo.due_date);
      const formatted = dueDate.toISOString().slice(0, 16);
      document.getElementById('editTodoDueDate').value = formatted;
    } else {
      document.getElementById('editTodoDueDate').value = '';
    }
    document.getElementById('editTodoError').classList.remove('show');

    // Show modal
    document.getElementById('editTodoModal').style.display = 'block';
  } catch (error) {
    showError('todoError', 'Failed to open edit modal');
  }
}

function closeEditTodoModal() {
  document.getElementById('editTodoModal').style.display = 'none';
}

function confirmDeleteTodo() {
  if (confirm('Are you sure you want to delete this todo?')) {
    const id = document.getElementById('editTodoId').value;
    closeEditTodoModal();
    deleteTodo(id);
  }
}

document.getElementById('editTodoForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const id = document.getElementById('editTodoId').value;
  const title = document.getElementById('editTodoTitle').value.trim();
  const description = document.getElementById('editTodoDescription').value.trim();
  const completed = document.getElementById('editTodoCompleted').checked;
  const dueDate = document.getElementById('editTodoDueDate').value;

  if (!title) {
    showError('editTodoError', 'Title is required');
    return;
  }

  try {
    const response = await apiRequest(`${API_BASE}/todos/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        title,
        description,
        completed,
        due_date: dueDate || null
      })
    });

    if (!response) return; // User logged out

    if (!response.ok) {
      showError('editTodoError', 'Failed to update todo');
      return;
    }

    closeEditTodoModal();
    showSuccess('Todo updated successfully');
    loadTodos();
  } catch (error) {
    showError('editTodoError', 'Failed to update todo');
  }
});

// ============================================
// ADMIN FUNCTIONS
// ============================================

// Home button - always goes to todos
document.getElementById('homeBtn').addEventListener('click', () => {
  const adminPage = document.getElementById('adminPage');
  const settingsPage = document.getElementById('settingsPage');
  const todoPage = document.getElementById('todoPage');

  adminPage.classList.remove('active');
  settingsPage.classList.remove('active');
  todoPage.classList.add('active');
  localStorage.setItem('currentPage', 'todo');
});

// Admin Panel button - goes to admin page
document.getElementById('adminBtn').addEventListener('click', () => {
  const adminPage = document.getElementById('adminPage');
  const settingsPage = document.getElementById('settingsPage');
  const todoPage = document.getElementById('todoPage');

  todoPage.classList.remove('active');
  settingsPage.classList.remove('active');
  adminPage.classList.add('active');
  localStorage.setItem('currentPage', 'admin');
  loadUsers();
});

document.getElementById('backToTodosBtn').addEventListener('click', () => {
  document.getElementById('adminPage').classList.remove('active');
  document.getElementById('settingsPage').classList.remove('active');
  document.getElementById('todoPage').classList.add('active');
  localStorage.setItem('currentPage', 'todo');
});

document.getElementById('showCreateUserBtn').addEventListener('click', () => {
  const form = document.getElementById('createUserForm');
  form.style.display = form.style.display === 'none' ? 'block' : 'none';
  document.getElementById('createUserError').classList.remove('show');
});

document.getElementById('cancelCreateUserBtn').addEventListener('click', () => {
  document.getElementById('createUserForm').style.display = 'none';
  document.getElementById('newUserEmail').value = '';
  document.getElementById('newUserPassword').value = '';
  document.getElementById('newUserAdmin').checked = false;
});

document.getElementById('createUserForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const email = document.getElementById('newUserEmail').value.trim();
  const username = document.getElementById('newUserUsername').value.trim();
  const password = document.getElementById('newUserPassword').value;
  const is_admin = document.getElementById('newUserAdmin').checked;
  const submitBtn = document.getElementById('createUserSubmitBtn');
  const originalBtnText = submitBtn.textContent;

  if (!email || !password) {
    showError('createUserError', 'Email and password are required');
    return;
  }

  try {
    // Show loading state
    submitBtn.disabled = true;
    submitBtn.textContent = 'Creating...';
    submitBtn.classList.add('loading');

    const response = await fetch(`${API_BASE}/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ email, password, is_admin, username })
    });

    const data = await response.json();

    if (!response.ok) {
      showError('createUserError', data.error || 'Failed to create user');
      return;
    }

    document.getElementById('createUserForm').style.display = 'none';
    document.getElementById('newUserEmail').value = '';
    document.getElementById('newUserPassword').value = '';
    document.getElementById('newUserUsername').value = '';
    document.getElementById('newUserAdmin').checked = false;
    showSuccess('User created successfully');
    loadUsers();
  } catch (error) {
    showError('createUserError', 'Failed to create user');
  } finally {
    // Reset button state
    submitBtn.disabled = false;
    submitBtn.textContent = originalBtnText;
    submitBtn.classList.remove('loading');
  }
});

async function loadUsers() {
  try {
    const response = await fetch(`${API_BASE}/admin/users`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    if (!response.ok) {
      showError('adminError', 'Failed to load users');
      return;
    }

    const users = await response.json();
    const usersList = document.getElementById('usersList');
    usersList.innerHTML = '';

    users.forEach(user => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${escapeHtml(user.email)}</td>
        <td>${user.is_admin ? '<span style="color: #e74c3c;">Admin</span>' : 'User'}</td>
        <td>${formatDate(user.created_at)}</td>
        <td>
          <div class="user-actions">
            <button class="btn btn-secondary btn-small" onclick="openEditUserModal(${user.id}, '${escapeHtml(user.email)}', ${user.is_admin})">Edit</button>
            <button class="btn btn-warning btn-small" onclick="toggleUserAdmin(${user.id})">
              ${user.is_admin ? 'Demote' : 'Promote'}
            </button>
            <button class="btn btn-danger btn-small" onclick="deleteUser(${user.id})">Delete</button>
          </div>
        </td>
      `;
      usersList.appendChild(tr);
    });
  } catch (error) {
    console.error('Failed to load users', error);
  }
}

function openEditUserModal(id, email, isAdmin) {
  document.getElementById('editUserId').value = id;
  document.getElementById('editUserEmail').value = email;
  document.getElementById('editUserAdmin').checked = isAdmin;
  document.getElementById('editUserModal').style.display = 'block';
}

document.getElementById('editUserForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const id = document.getElementById('editUserId').value;
  const email = document.getElementById('editUserEmail').value.trim();
  const is_admin = document.getElementById('editUserAdmin').checked;

  if (!email) {
    showError('editUserError', 'Email is required');
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/admin/users/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ email, is_admin })
    });

    const data = await response.json();

    if (!response.ok) {
      showError('editUserError', data.error || 'Failed to update user');
      return;
    }

    document.getElementById('editUserModal').style.display = 'none';
    showSuccess('User updated successfully');
    loadUsers();
  } catch (error) {
    showError('editUserError', 'Failed to update user');
  }
});

async function toggleUserAdmin(id) {
  try {
    const response = await fetch(`${API_BASE}/admin/users/${id}/toggle-admin`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` }
    });

    const data = await response.json();

    if (!response.ok) {
      showError('adminError', data.error || 'Failed to update user');
      return;
    }

    showSuccess(data.message);
    loadUsers();
  } catch (error) {
    showError('adminError', 'Failed to update user');
  }
}

async function deleteUser(id) {
  if (!confirm('Are you sure you want to delete this user?')) return;

  try {
    const response = await fetch(`${API_BASE}/admin/users/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` }
    });

    const data = await response.json();

    if (!response.ok) {
      showError('adminError', data.error || 'Failed to delete user');
      return;
    }

    showSuccess('User deleted successfully');
    loadUsers();
  } catch (error) {
    showError('adminError', 'Failed to delete user');
  }
}

// ============================================
// ACCOUNT SETTINGS FUNCTIONS
// ============================================

// Settings button - goes to settings page
document.getElementById('settingsBtn').addEventListener('click', () => {
  const settingsPage = document.getElementById('settingsPage');
  const todoPage = document.getElementById('todoPage');
  const adminPage = document.getElementById('adminPage');

  todoPage.classList.remove('active');
  adminPage.classList.remove('active');
  settingsPage.classList.add('active');
  localStorage.setItem('currentPage', 'settings');
  loadUserProfile();
});

// Back to todos from settings
document.getElementById('backToTodosFromSettingsBtn').addEventListener('click', () => {
  const settingsPage = document.getElementById('settingsPage');
  const adminPage = document.getElementById('adminPage');
  const todoPage = document.getElementById('todoPage');

  settingsPage.classList.remove('active');
  adminPage.classList.remove('active');
  todoPage.classList.add('active');
  localStorage.setItem('currentPage', 'todo');
});

// Load user profile data
async function loadUserProfile() {
  try {
    const response = await apiRequest(`${API_BASE}/user/profile`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    if (!response) return; // User logged out

    if (!response.ok) {
      showError('updateAccountError', 'Failed to load profile');
      return;
    }

    const profile = await response.json();

    // Populate account form fields
    document.getElementById('updateUsername').value = profile.username || '';
    document.getElementById('updateEmail').value = profile.email || '';

    // Update verification status
    const verificationStatus = document.getElementById('verificationStatus');
    const sendVerificationBtn = document.getElementById('sendVerificationBtn');

    if (profile.email_verified) {
      verificationStatus.innerHTML = '<span class="status-badge status-success">✓ Email verified</span>';
      sendVerificationBtn.style.display = 'none';
    } else {
      verificationStatus.innerHTML = '<span class="status-badge status-warning">⚠ Email not verified</span>';
      sendVerificationBtn.style.display = 'inline-block';
    }
  } catch (error) {
    console.error('Error loading profile:', error);
    showError('updateAccountError', 'Failed to load profile');
  }
}

// Change password form
document.getElementById('changePasswordForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const currentPassword = document.getElementById('currentPassword').value;
  const newPassword = document.getElementById('newPassword').value;
  const confirmNewPassword = document.getElementById('confirmNewPassword').value;

  if (newPassword !== confirmNewPassword) {
    showError('changePasswordError', 'New passwords do not match');
    return;
  }

  try {
    const response = await apiRequest(`${API_BASE}/user/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ currentPassword, newPassword })
    });

    if (!response) return; // User logged out

    const data = await response.json();

    if (!response.ok) {
      showError('changePasswordError', data.error || 'Failed to change password');
      return;
    }

    // Clear form
    document.getElementById('changePasswordForm').reset();
    showSuccess('Password changed successfully');
  } catch (error) {
    console.error('Error changing password:', error);
    showError('changePasswordError', 'Failed to change password');
  }
});

// Update account form
document.getElementById('updateAccountForm').addEventListener('submit', async (e) => {
  e.preventDefault();

  const username = document.getElementById('updateUsername').value.trim();
  const email = document.getElementById('updateEmail').value.trim();

  if (!username || !email) {
    showError('updateAccountError', 'Username and email are required');
    return;
  }

  try {
    const response = await apiRequest(`${API_BASE}/user/account`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ username, email })
    });

    if (!response) return; // User logged out

    const data = await response.json();

    if (!response.ok) {
      showError('updateAccountError', data.error || 'Failed to update account');
      return;
    }

    // Update token and user data
    token = data.token;
    currentUser = data.user;
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(currentUser));

    // Update UI
    loadUserInfo();
    loadUserProfile();
    showSuccess('Account updated successfully');
  } catch (error) {
    console.error('Error updating account:', error);
    showError('updateAccountError', 'Failed to update account');
  }
});

// Send verification email
document.getElementById('sendVerificationBtn').addEventListener('click', async () => {
  try {
    const response = await apiRequest(`${API_BASE}/user/send-verification`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      }
    });

    if (!response) return; // User logged out

    const data = await response.json();

    if (!response.ok) {
      showError('verificationError', data.error || 'Failed to send verification email');
      return;
    }

    showSuccess(data.message);

    // If in development, show the token
    if (data.verificationToken) {
      console.log('Verification token:', data.verificationToken);
      console.log('You can verify using this URL or the verify button below');

      // Add a button to verify directly (development only)
      const verificationStatus = document.getElementById('verificationStatus');
      verificationStatus.innerHTML += `
        <div style="margin-top: 10px;">
          <p style="font-size: 0.9em; color: #7f8c8d;">Development Mode: Token logged to console</p>
          <button class="btn btn-secondary btn-small" onclick="verifyEmailWithToken('${data.verificationToken}')">
            Verify Now (Dev)
          </button>
        </div>
      `;
    }
  } catch (error) {
    console.error('Error sending verification:', error);
    showError('verificationError', 'Failed to send verification email');
  }
});

// Verify email with token (development helper)
window.verifyEmailWithToken = async function(token) {
  try {
    const response = await fetch(`${API_BASE}/user/verify-email`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ token })
    });

    const data = await response.json();

    if (!response.ok) {
      showError('verificationError', data.error || 'Failed to verify email');
      return;
    }

    showSuccess('Email verified successfully!');
    loadUserProfile(); // Reload to show verified status
  } catch (error) {
    console.error('Error verifying email:', error);
    showError('verificationError', 'Failed to verify email');
  }
};

// ============================================
// UI FUNCTIONS
// ============================================

function showAuthUI(show) {
  document.getElementById('authContainer').style.display = show ? 'flex' : 'none';
  document.getElementById('appContainer').style.display = show ? 'none' : 'block';
  if (!show) {
    // Restore the last active page from localStorage
    const currentPage = localStorage.getItem('currentPage') || 'todo';
    const todoPage = document.getElementById('todoPage');
    const adminPage = document.getElementById('adminPage');
    const settingsPage = document.getElementById('settingsPage');

    // Remove all active classes
    todoPage.classList.remove('active');
    adminPage.classList.remove('active');
    settingsPage.classList.remove('active');

    // Activate the correct page
    if (currentPage === 'admin' && currentUser.is_admin) {
      adminPage.classList.add('active');
      loadUsers();
    } else if (currentPage === 'settings') {
      settingsPage.classList.add('active');
      loadUserProfile();
    } else {
      todoPage.classList.add('active');
    }
  }
}

function loadUserInfo() {
  document.getElementById('userEmail').textContent = currentUser.email;

  const homeBtn = document.getElementById('homeBtn');
  const settingsBtn = document.getElementById('settingsBtn');
  const designBtn = document.getElementById('designBtn');
  const adminBtn = document.getElementById('adminBtn');
  const logoutBtn = document.getElementById('logoutBtn');

  if (currentUser.is_admin) {
    adminBtn.style.display = 'inline-block';
    // Align all button widths for a professional look
    requestAnimationFrame(() => {
      const homeWidth = homeBtn.offsetWidth;
      const settingsWidth = settingsBtn.offsetWidth;
      const designWidth = designBtn.offsetWidth;
      const adminWidth = adminBtn.offsetWidth;
      const logoutWidth = logoutBtn.offsetWidth;
      const maxWidth = Math.max(homeWidth, settingsWidth, designWidth, adminWidth, logoutWidth);
      if (maxWidth && maxWidth > 0) {
        homeBtn.style.minWidth = maxWidth + 'px';
        settingsBtn.style.minWidth = maxWidth + 'px';
        designBtn.style.minWidth = maxWidth + 'px';
        adminBtn.style.minWidth = maxWidth + 'px';
        logoutBtn.style.minWidth = maxWidth + 'px';
      }
    });
  } else {
    adminBtn.style.display = 'none';
    // Align button widths for non-admin users
    requestAnimationFrame(() => {
      const homeWidth = homeBtn.offsetWidth;
      const settingsWidth = settingsBtn.offsetWidth;
      const designWidth = designBtn.offsetWidth;
      const logoutWidth = logoutBtn.offsetWidth;
      const maxWidth = Math.max(homeWidth, settingsWidth, designWidth, logoutWidth);
      if (maxWidth && maxWidth > 0) {
        homeBtn.style.minWidth = maxWidth + 'px';
        settingsBtn.style.minWidth = maxWidth + 'px';
        designBtn.style.minWidth = maxWidth + 'px';
        logoutBtn.style.minWidth = maxWidth + 'px';
      }
    });
  }
}

function resetForms() {
  document.getElementById('loginForm').reset();
  document.getElementById('registerForm').reset();
  document.getElementById('createUserForm').style.display = 'none';
  document.getElementById('todoPage').classList.add('active');
  document.getElementById('adminPage').classList.remove('active');
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Modal close handlers
document.querySelector('.close').addEventListener('click', () => {
  document.getElementById('editUserModal').style.display = 'none';
});

window.addEventListener('click', (e) => {
  const userModal = document.getElementById('editUserModal');
  const todoModal = document.getElementById('editTodoModal');
  
  if (e.target === userModal) {
    userModal.style.display = 'none';
  }
  if (e.target === todoModal) {
    todoModal.style.display = 'none';
  }
});

// ============================================
// VERSION FUNCTIONS
// ============================================

async function loadVersion() {
  try {
    const response = await fetch('/api/version');
    const data = await response.json();
    const versionElement = document.getElementById('appVersion');
    if (versionElement && data.version) {
      versionElement.textContent = data.version;
    }
  } catch (error) {
    console.error('Failed to load version:', error);
  }
}

// ============================================
// INITIALIZATION
// ============================================

document.addEventListener('DOMContentLoaded', () => {
  setupAuthTabs();
  loadVersion();

  if (token && currentUser) {
    showAuthUI(false);
    loadTodos();
    loadUserInfo();
  } else {
    showAuthUI(true);
  }
});
