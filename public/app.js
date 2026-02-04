// Global State
let tasks = []; // Fetched from API
let searchQuery = '';
let zyenxFilter = false;
let priorityFilters = { high: false, medium: false, low: false };
let shortcutsPanelVisible = false;

const API_URL = '/api/tasks';

// Utils
function uuid() { return Math.random().toString(36).substr(2, 9); }

async function fetchTasks() {
    try {
        const res = await fetch(API_URL);
        tasks = await res.json();
        render();
    } catch (e) {
        showToast("Error fetching tasks ❌");
        console.error(e);
    }
}

async function saveTaskToApi(task) {
    // If it's a new task (not in array yet), POST. If existing, PUT.
    // Actually, app logic pushes to local `tasks` then calls save().
    // Let's change `save()` to `sync()`.
}

async function createTask(task) {
    try {
        const res = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(task)
        });
        if(res.ok) {
            fetchTasks(); 
            showToast("Task Saved ✅");
        }
    } catch(e) { showToast("Save Failed ❌"); }
}

async function updateTask(id, updates) {
    try {
        const res = await fetch(`${API_URL}/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updates)
        });
        if(res.ok) fetchTasks();
    } catch(e) { showToast("Update Failed ❌"); }
}

async function deleteTask(id) {
    if(!confirm('Delete?')) return;
    try {
        const res = await fetch(`${API_URL}/${id}`, { method: 'DELETE' });
        if(res.ok) {
            fetchTasks();
            showToast("Task Deleted 🗑️");
        }
    } catch(e) { showToast("Delete Failed ❌"); }
}

function showToast(message) {
    const toast = document.getElementById('toast');
    toast.innerText = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2000);
}

// Confetti
function fireConfetti() {
    const flash = document.createElement('div');
    flash.style.position = 'fixed';
    flash.style.inset = '0';
    flash.style.background = 'rgba(0, 240, 255, 0.2)';
    flash.style.zIndex = '9999';
    flash.style.pointerEvents = 'none';
    flash.style.transition = 'opacity 0.5s';
    document.body.appendChild(flash);
    setTimeout(() => flash.style.opacity = '0', 50);
    setTimeout(() => flash.remove(), 550);
}

// Render Logic (Keep mostly same, just remove localStorage calls)
function highlightMatch(text) {
    if (!searchQuery) return text;
    const safeText = text.replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const regex = new RegExp(`(${searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    return safeText.replace(regex, '<span style="background:rgba(0, 240, 255, 0.2); color:#fff; border-radius:2px;">$1</span>');
}

function render() {
    ['backlog', 'progress', 'review', 'done'].forEach(status => {
        const col = document.getElementById('col-' + status);
        const items = tasks.filter(t => 
            t.status === status && 
            (t.title.toLowerCase().includes(searchQuery) || 
             (t.description && t.description.toLowerCase().includes(searchQuery))) &&
            (!zyenxFilter || t.zyenxWorking) &&
            (!priorityFilters.high && !priorityFilters.medium && !priorityFilters.low ? true : priorityFilters[t.priority])
        );
        
        const totalInCol = tasks.filter(t => t.status === status).length;
        const countText = searchQuery ? `${items.length}/${totalInCol}` : totalInCol;
        document.getElementById('count-' + status).innerText = countText;
        
        col.innerHTML = items.map(t => {
            let dateHtml = '';
            if(t.dueDate) {
                const dueObj = new Date(t.dueDate + 'T00:00:00');
                const now = new Date();
                now.setHours(0,0,0,0);
                
                let dateClass = '';
                const diffTime = dueObj - now;
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                if (diffDays < 0) dateClass = 'overdue';
                else if (diffDays <= 3) dateClass = 'soon';
                
                dateHtml = `<div class="task-date ${dateClass}">📅 ${t.dueDate}</div>`;
            }

            return `
            <div class="task-card ${t.priority} ${t.zyenxWorking?'zyenx-working':''}" 
                 draggable="true" ondragstart="drag(event)" id="${t.id}">
                <div class="task-title">${highlightMatch(t.title)}</div>
                ${t.description ? `<div class="task-desc">${highlightMatch(t.description)}</div>` : ''}
                ${dateHtml}
                <div class="task-meta">
                    <span>#${t.id.substr(0,4)}</span>
                    <div class="task-actions">
                        <button onclick="edit('${t.id}')">✏️</button>
                        <button onclick="del('${t.id}')">✕</button>
                    </div>
                </div>
            </div>
        `}).join('');
    });
}

// Drag & Drop
function allowDrop(ev) { ev.preventDefault(); }
function drag(ev) { ev.dataTransfer.setData("text", ev.target.id); }
function drop(ev) {
    ev.preventDefault();
    const id = ev.dataTransfer.getData("text");
    const col = ev.target.closest('.column');
    if (col) {
        const status = col.dataset.status;
        const task = tasks.find(t => t.id === id);
        if(task && task.status !== status) { 
            if (status === 'done') {
                fireConfetti();
                showToast("Task Complete! 🚀");
            }
            // Optimistic update
            task.status = status;
            render();
            updateTask(id, { status: status });
        }
    }
}

// Modal Actions
function openModal() { 
    document.getElementById('modalOverlay').classList.add('active'); 
    document.getElementById('taskForm').reset(); 
    document.getElementById('taskId').value=''; 
}
function closeModal() { 
    document.getElementById('modalOverlay').classList.remove('active'); 
}

function saveTask(e) {
    e.preventDefault();
    const id = document.getElementById('taskId').value;
    const data = {
        title: document.getElementById('taskTitle').value,
        description: document.getElementById('taskDesc').value,
        priority: document.getElementById('taskPriority').value,
        dueDate: document.getElementById('taskDue').value,
        zyenxWorking: document.getElementById('taskZyenx').checked
    };

    if(id) {
        updateTask(id, data);
    } else {
        createTask({ id: uuid(), status: 'backlog', createdAt: new Date(), ...data });
    }
    closeModal();
}

function edit(id) {
    const t = tasks.find(t => t.id === id);
    document.getElementById('taskId').value = t.id;
    document.getElementById('taskTitle').value = t.title;
    document.getElementById('taskDesc').value = t.description;
    document.getElementById('taskPriority').value = t.priority;
    document.getElementById('taskDue').value = t.dueDate || '';
    document.getElementById('taskZyenx').checked = t.zyenxWorking;
    document.getElementById('modalOverlay').classList.add('active');
}

function del(id) { deleteTask(id); }

function exportTasks() {
    const data = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(tasks));
    const a = document.createElement('a');
    a.href = data; a.download = 'zyenx-tasks.json'; a.click();
}

// Filters & UI Toggles
function toggleFocusMode() {
    document.body.classList.toggle('focus-mode');
    document.getElementById('focusBtn').innerText = document.body.classList.contains('focus-mode') ? '◎ ACTIVE' : '◎ FOCUS';
}
function toggleZyenxFilter() {
    zyenxFilter = !zyenxFilter;
    const btn = document.getElementById('zyenxFilterBtn');
    if (zyenxFilter) {
        btn.style.borderColor = 'var(--accent)';
        btn.style.color = 'var(--accent)';
        btn.style.boxShadow = '0 0 10px var(--accent-dim)';
        btn.style.background = 'rgba(0, 240, 255, 0.1)';
    } else {
        btn.style.borderColor = ''; btn.style.color = ''; btn.style.boxShadow = ''; btn.style.background = '';
    }
    render();
}
function togglePriority(p) {
    priorityFilters[p] = !priorityFilters[p];
    document.getElementById('btn-' + p).classList.toggle('active');
    render();
}

// Polling for updates (to see changes from Zyenx side without refresh)
setInterval(fetchTasks, 5000);

// Init
window.addEventListener('load', () => {
    document.getElementById('searchInput').addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase();
        render();
    });
    
    // Load external scripts (visuals only)
    ['zyenx_status.js', 'feed.js', 'weather.js', 'self_review.js'].forEach(src => {
        const s = document.createElement('script');
        s.src = src;
        document.body.appendChild(s);
    });

    // Initial Fetch
    fetchTasks();
    
    // Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
        const active = document.activeElement;
        const isTyping = active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT';
        const modalOpen = document.getElementById('modalOverlay').classList.contains('active');

        if (e.key === 'Escape') {
            if (modalOpen) closeModal();
            else if (document.getElementById('shortcutsPanel').classList.contains('visible')) toggleShortcutsPanel();
            else if (document.getElementById('searchInput').value) {
                document.getElementById('searchInput').value = '';
                searchQuery = '';
                render();
            }
            return;
        }

        if (isTyping || modalOpen) return;

        switch(e.key.toLowerCase()) {
            case '?': toggleShortcutsPanel(); break;
            case 'n': e.preventDefault(); openModal(); break;
            case 'f': e.preventDefault(); toggleFocusMode(); break;
            case '/': e.preventDefault(); document.getElementById('searchInput').focus(); break;
            case 'z': toggleZyenxFilter(); break;
            case '1': togglePriority('high'); break;
            case '2': togglePriority('medium'); break;
            case '3': togglePriority('low'); break;
        }
    });

    function toggleShortcutsPanel() {
        document.getElementById('shortcutsPanel').classList.toggle('visible');
        document.getElementById('shortcutsHint').classList.add('hidden');
    }
    
    setTimeout(() => document.getElementById('shortcutsHint').classList.add('hidden'), 5000);
});
