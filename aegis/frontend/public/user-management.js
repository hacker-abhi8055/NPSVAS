// User Management Module
const DEMO_USERS = [
  {id:'USR-001', name:'Admin User', email:'admin@npsvas.com', role:'SYSTEM_ADMIN', status:'active', lastLogin:'2026-05-06 14:22:15 UTC'},
  {id:'USR-002', name:'Analyst Prime', email:'analyst@npsvas.com', role:'ANALYST', status:'active', lastLogin:'2026-05-06 13:45:32 UTC'},
  {id:'USR-003', name:'Student Researcher', email:'student@npsvas.com', role:'STUDENT', status:'active', lastLogin:'2026-05-05 22:18:07 UTC'},
  {id:'USR-004', name:'Research Lead', email:'research@npsvas.com', role:'ANALYST', status:'active', lastLogin:'2026-05-06 10:30:44 UTC'},
  {id:'USR-005', name:'Security Auditor', email:'auditor@npsvas.com', role:'ANALYST', status:'inactive', lastLogin:'2026-05-04 09:15:22 UTC'},
];

let managedUsers = [...DEMO_USERS];
let activityLog = [
  {time:'14:32', type:'LOGIN', text:'User admin@npsvas.com authenticated from 192.168.1.42'},
  {time:'14:28', type:'SCAN', text:'Threat scan initiated for 10.33.129.12 by analyst@npsvas.com'},
  {time:'14:15', type:'SYNC', text:'Threat feed synchronized - 1247 new signatures'},
  {time:'14:05', type:'LOGIN', text:'User analyst@npsvas.com authenticated from 10.0.0.88'},
  {time:'13:52', type:'SCAN', text:'Critical vulnerability detected in system health check'},
  {time:'13:30', type:'ALERT', text:'New login detected - research@npsvas.com from 172.16.0.45'},
  {time:'13:15', type:'SYNC', text:'CVE database synchronized - 847 updates'},
  {time:'12:45', type:'SCAN', text:'Compliance scan completed - 23 findings'},
];
let pendingAction = null;

function renderUsersTable() {
  const tbody = document.getElementById('users-table-body');
  const roleClasses = {'SYSTEM_ADMIN': 'admin', 'ANALYST': 'analyst', 'STUDENT': 'student'};
  
  tbody.innerHTML = managedUsers.map(user => {
    const rc = roleClasses[user.role] || 'analyst';
    return '<tr><td style="color:var(--c)">' + user.id + '</td><td>' + user.name + '</td><td>' + user.email + '</td><td><span class="user-badge ' + rc + '">' + user.role + '</span></td><td><span class="user-badge ' + user.status + '">' + user.status.toUpperCase() + '</span></td><td>' + user.lastLogin + '</td><td><div class="user-actions"><button class="user-btn" onclick="viewUser(\'' + user.id + '\')">VIEW</button><button class="user-btn remove" onclick="confirmRemoveUser(\'' + user.id + '\',\'' + user.email + '\')">REMOVE</button><button class="user-btn" onclick="toggleUserStatus(\'' + user.id + '\')">DISABLE</button></div></td></tr>';
  }).join('');
}

function updateUserStats() {
  const totalUsers = managedUsers.length;
  const activeSessions = managedUsers.filter(u => u.status === 'active').length;
  const adminCount = managedUsers.filter(u => u.role === 'SYSTEM_ADMIN').length;
  const blockedUsers = managedUsers.filter(u => u.status === 'inactive').length;
  
  document.getElementById('stat-total-users').textContent = totalUsers;
  document.getElementById('stat-active-sessions').textContent = activeSessions;
  document.getElementById('stat-admin-count').textContent = adminCount;
  document.getElementById('stat-blocked-users').textContent = blockedUsers;
}

function renderActivityLog() {
  const container = document.getElementById('activity-log-container');
  container.innerHTML = activityLog.map(log => {
    return '<div class="activity-log-item"><span class="activity-time">' + log.time + '</span><span class="activity-type">[' + log.type + ']</span><span class="activity-text">' + log.text + '</span></div>';
  }).join('');
}

function addActivityLog(type, text) {
  const now = new Date();
  const time = now.toLocaleTimeString('en-US', {hour:'2-digit', minute:'2-digit', hour12:false});
  activityLog.unshift({time, type, text});
  if (activityLog.length > 12) activityLog.pop();
  renderActivityLog();
}

function viewUser(userId) {
  const user = managedUsers.find(u => u.id === userId);
  if (user) {
    alert('User Profile\nID: ' + user.id + '\nName: ' + user.name + '\nEmail: ' + user.email + '\nRole: ' + user.role + '\nStatus: ' + user.status + '\nLast Login: ' + user.lastLogin);
    addActivityLog('VIEW', 'User profile accessed for ' + user.email);
  }
}

function toggleUserStatus(userId) {
  const user = managedUsers.find(u => u.id === userId);
  if (user) {
    const newStatus = user.status === 'active' ? 'inactive' : 'active';
    user.status = newStatus;
    renderUsersTable();
    updateUserStats();
    addActivityLog('STATUS', 'User ' + user.email + ' status changed to ' + newStatus);
    toast('User ' + user.email + ' is now ' + newStatus, 'info');
  }
}

function confirmRemoveUser(userId, email) {
  pendingAction = {userId: userId, email: email, action: 'remove'};
  const dialog = document.getElementById('confirm-dialog');
  document.getElementById('confirm-title').textContent = 'REMOVE USER';
  document.getElementById('confirm-message').textContent = 'Remove ' + email + ' from the system?\nThis action cannot be undone.';
  dialog.classList.add('show');
}

function handleConfirmAction(confirmed) {
  const dialog = document.getElementById('confirm-dialog');
  dialog.classList.remove('show');
  
  if (confirmed && pendingAction) {
    if (pendingAction.action === 'remove') {
      removeUser(pendingAction.userId, pendingAction.email);
    }
  }
  pendingAction = null;
}

function removeUser(userId, email) {
  managedUsers = managedUsers.filter(u => u.id !== userId);
  renderUsersTable();
  updateUserStats();
  addActivityLog('REMOVE', 'User ' + email + ' removed from system by administrator');
  toast(email + ' has been removed', 'success');
}

function initUserManagement() {
  renderUsersTable();
  updateUserStats();
  renderActivityLog();
  addActivityLog('SYSTEM', 'Admin user management panel initialized');
}

setTimeout(() => { initUserManagement(); }, 100);
