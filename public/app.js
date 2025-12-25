// Global state
let token = localStorage.getItem('token');
let currentUser = token ? JSON.parse(localStorage.getItem('user')) : null;

const API_BASE = '/api';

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

  try {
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
    showError('loginError', 'Login failed. Please try again.');
  }
});

document.getElementById('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const email = document.getElementById('registerEmail').value;
  const password = document.getElementById('registerPassword').value;

  try {
    const response = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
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
    showError('registerError', 'Registration failed. Please try again.');
  }
});

document.getElementById('logoutBtn').addEventListener('click', () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  token = null;
  currentUser = null;
  showAuthUI(true);
  resetForms();
});

// ============================================
// TODO FUNCTIONS
// ============================================

document.getElementById('addTodoBtn').addEventListener('click', async () => {
  const title = document.getElementById('todoTitle').value.trim();
  const description = document.getElementById('todoDescription').value.trim();

  if (!title) {
    showError('todoError', 'Title is required');
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/todos`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ title, description })
    });

    const data = await response.json();

    if (!response.ok) {
      showError('todoError', data.error || 'Failed to add todo');
      return;
    }

    document.getElementById('todoTitle').value = '';
    document.getElementById('todoDescription').value = '';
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
      
      li.innerHTML = `
        <input type="checkbox" class="todo-checkbox" ${todo.completed ? 'checked' : ''} 
               onchange="toggleTodo(${todo.id}, this.checked)">
        <div class="todo-content">
          <div class="todo-title">${escapeHtml(todo.title)}</div>
          ${todo.description ? `<div class="todo-description">${escapeHtml(todo.description)}</div>` : ''}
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
  try {
    const response = await fetch(`${API_BASE}/todos/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ completed })
    });

    if (!response.ok) {
      showError('todoError', 'Failed to update todo');
      loadTodos();
    }
  } catch (error) {
    showError('todoError', 'Failed to update todo');
  }
}

async function deleteTodo(id) {
  if (!confirm('Are you sure you want to delete this todo?')) return;

  try {
    const response = await fetch(`${API_BASE}/todos/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` }
    });

    if (!response.ok) {
      showError('todoError', 'Failed to delete todo');
      return;
    }

    showSuccess('Todo deleted successfully');
    loadTodos();
  } catch (error) {
    showError('todoError', 'Failed to delete todo');
  }
}

function editTodo(id) {
  // Find the todo in the DOM and load its data
  const todoList = document.getElementById('todoList');
  const todoItem = todoList.querySelector(`[data-id="${id}"]`);
  
  if (!todoItem) return;

  // Extract todo data from the DOM
  const titleElement = todoItem.querySelector('.todo-title');
  const descriptionElement = todoItem.querySelector('.todo-description');
  const checkbox = todoItem.querySelector('input[type="checkbox"]');

  const title = titleElement ? titleElement.textContent : '';
  const description = descriptionElement ? descriptionElement.textContent : '';
  const completed = checkbox ? checkbox.checked : false;

  // Populate modal
  document.getElementById('editTodoId').value = id;
  document.getElementById('editTodoTitle').value = title;
  document.getElementById('editTodoDescription').value = description;
  document.getElementById('editTodoCompleted').checked = completed;
  document.getElementById('editTodoError').classList.remove('show');

  // Show modal
  document.getElementById('editTodoModal').style.display = 'block';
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

  if (!title) {
    showError('editTodoError', 'Title is required');
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/todos/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ title, description, completed })
    });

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

document.getElementById('adminBtn').addEventListener('click', () => {
  document.getElementById('todoPage').classList.remove('active');
  document.getElementById('adminPage').classList.add('active');
  loadUsers();
});

document.getElementById('backToTodosBtn').addEventListener('click', () => {
  document.getElementById('adminPage').classList.remove('active');
  document.getElementById('todoPage').classList.add('active');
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

document.getElementById('createUserSubmitBtn').addEventListener('click', async () => {
  const email = document.getElementById('newUserEmail').value.trim();
  const password = document.getElementById('newUserPassword').value;
  const is_admin = document.getElementById('newUserAdmin').checked;

  if (!email || !password) {
    showError('createUserError', 'Email and password are required');
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ email, password, is_admin })
    });

    const data = await response.json();

    if (!response.ok) {
      showError('createUserError', data.error || 'Failed to create user');
      return;
    }

    document.getElementById('createUserForm').style.display = 'none';
    document.getElementById('newUserEmail').value = '';
    document.getElementById('newUserPassword').value = '';
    document.getElementById('newUserAdmin').checked = false;
    showSuccess('User created successfully');
    loadUsers();
  } catch (error) {
    showError('createUserError', 'Failed to create user');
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
// UI FUNCTIONS
// ============================================

function showAuthUI(show) {
  document.getElementById('authContainer').style.display = show ? 'block' : 'none';
  document.getElementById('appContainer').style.display = show ? 'none' : 'block';
  if (!show) {
    document.getElementById('todoPage').classList.add('active');
    document.getElementById('adminPage').classList.remove('active');
  }
}

function loadUserInfo() {
  document.getElementById('userEmail').textContent = currentUser.email;
  
  if (currentUser.is_admin) {
    document.getElementById('adminBtn').style.display = 'inline-block';
  } else {
    document.getElementById('adminBtn').style.display = 'none';
    document.getElementById('adminSection').style.display = 'none';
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
// INITIALIZATION
// ============================================

document.addEventListener('DOMContentLoaded', () => {
  setupAuthTabs();
  
  if (token && currentUser) {
    showAuthUI(false);
    loadTodos();
    loadUserInfo();
  } else {
    showAuthUI(true);
  }
});
