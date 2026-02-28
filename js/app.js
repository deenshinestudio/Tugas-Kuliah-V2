// =============================================
// RPL Anak Emas - Main Application Logic v2
// Mobile-First | All Bugs Fixed
// =============================================

// ---- INIT ----
document.addEventListener('DOMContentLoaded', async () => {
    const storedUser = localStorage.getItem('rpl_user');
    if (storedUser) {
        try {
            AppState.user = JSON.parse(storedUser);
            checkRouting();
        } catch (e) {
            localStorage.removeItem('rpl_user');
            switchView('view-login');
        }
    } else {
        switchView('view-login');
    }

    setupEventListeners();
    requestNotificationPermission();
});

// ---- ROUTING ----
function checkRouting() {
    if (!AppState.user) { switchView('view-login'); return; }

    if (isAdmin(AppState.user.nim)) {
        document.getElementById('nav-btn-admin').classList.remove('hidden');
        showNav();
        switchView('view-dashboard');
        initDashboard();
        return;
    }

    const hasCourses = AppState.user.matkul_dipilih && AppState.user.matkul_dipilih.length > 0;
    if (!hasCourses) {
        hideNav();
        switchView('view-onboarding');
        initOnboarding();
    } else {
        showNav();
        switchView('view-dashboard');
        initDashboard();
    }
}

function isAdmin(nim) {
    return typeof nim === 'string' && nim.toUpperCase().startsWith('ADMIN');
}

function showNav() {
    const nav = document.getElementById('main-nav');
    nav.classList.remove('hidden');
    nav.style.display = 'flex';
}

function hideNav() {
    const nav = document.getElementById('main-nav');
    nav.classList.add('hidden');
    nav.style.display = 'none';
}

// ---- VIEW SWITCHER ----
function switchView(viewId) {
    document.querySelectorAll('.view').forEach(el => {
        el.classList.add('hidden');
        el.style.display = 'none';
    });
    const target = document.getElementById(viewId);
    if (target) {
        target.classList.remove('hidden');
        // Use flex for the views that are flex containers
        if (['view-dashboard', 'view-onboarding', 'view-admin'].includes(viewId)) {
            target.style.display = 'flex';
        } else {
            target.style.display = 'flex';
        }
    }

    // Update active nav button
    document.querySelectorAll('.nav-item').forEach(btn => {
        btn.classList.remove('active');
        btn.style.color = '';
    });

    if (viewId === 'view-dashboard') {
        const homeBtn = document.getElementById('nav-btn-home');
        if (homeBtn) {
            homeBtn.classList.add('active');
            homeBtn.style.color = '#7C3AED';
        }
    } else if (viewId === 'view-admin') {
        const adminBtn = document.getElementById('nav-btn-admin');
        if (adminBtn) {
            adminBtn.classList.add('active');
            adminBtn.style.color = '#7C3AED';
        }
    }
}

// ---- EVENT LISTENERS ----
function setupEventListeners() {

    // --- Nav: Home ---
    const homeBtn = document.getElementById('nav-btn-home');
    if (homeBtn) {
        homeBtn.addEventListener('click', () => {
            switchView('view-dashboard');
        });
    }

    // --- Nav: Admin ---
    const adminBtn = document.getElementById('nav-btn-admin');
    if (adminBtn) {
        adminBtn.addEventListener('click', () => {
            switchView('view-admin');
            fetchAdminGlobalTasks();
        });
    }

    // --- Nav: Logout ---
    const logoutBtn = document.getElementById('nav-btn-logout');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            if (!confirm('Yakin ingin keluar?')) return;
            localStorage.removeItem('rpl_user');
            AppState.user = null;
            AppState.tasks = [];
            hideNav();
            document.getElementById('nav-btn-admin').classList.add('hidden');
            document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
            switchView('view-login');
        });
    }

    // --- Back: Onboarding → Login ---
    document.getElementById('btn-back-login').addEventListener('click', () => {
        localStorage.removeItem('rpl_user');
        AppState.user = null;
        hideNav();
        switchView('view-login');
    });

    // --- Reminder Bell ---
    document.getElementById('btn-reminder').addEventListener('click', triggerReminder);

    // --- LOGIN FORM ---
    document.getElementById('login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = document.getElementById('login-submit-btn');
        submitBtn.textContent = 'Memproses...';
        submitBtn.disabled = true;

        const nama = document.getElementById('login-nama').value.trim();
        const nim = document.getElementById('login-nim').value.trim().toUpperCase();

        if (!nama || !nim) {
            alert('Nama dan NIM tidak boleh kosong.');
            submitBtn.textContent = 'Masuk';
            submitBtn.disabled = false;
            return;
        }

        try {
            let userData = null;

            const { data: existingUser, error: findError } = await supabaseClient
                .from('users')
                .select('*')
                .eq('nim', nim)
                .maybeSingle();

            if (findError) throw findError;

            if (existingUser) {
                userData = existingUser;
                await supabaseClient.from('users').update({ last_login: new Date().toISOString() }).eq('nim', nim);
            } else {
                const { data: newUser, error: insertError } = await supabaseClient
                    .from('users')
                    .insert([{ nim, nama, matkul_dipilih: [] }])
                    .select()
                    .single();
                if (insertError) throw insertError;
                userData = newUser;
            }

            AppState.user = userData;
            localStorage.setItem('rpl_user', JSON.stringify(userData));
            checkRouting();

        } catch (err) {
            alert('Error: ' + (err.message || JSON.stringify(err)));
        } finally {
            submitBtn.textContent = 'Masuk';
            submitBtn.disabled = false;
        }
    });

    // --- ONBOARDING TABS ---
    document.getElementById('tab-odd').addEventListener('click', () => {
        setActiveTab('tab-odd');
        renderCourses('ganjil');
    });
    document.getElementById('tab-even').addEventListener('click', () => {
        setActiveTab('tab-even');
        renderCourses('genap');
    });

    // --- SAVE COURSES ---
    document.getElementById('btn-save-courses').addEventListener('click', async () => {
        const courses = getSelectedCourseNames();
        if (courses.length === 0) { alert('Pilih setidaknya 1 mata kuliah.'); return; }

        const btn = document.getElementById('btn-save-courses');
        btn.textContent = 'Menyimpan...';
        btn.disabled = true;

        try {
            const { error } = await supabaseClient
                .from('users')
                .update({ matkul_dipilih: courses })
                .eq('nim', AppState.user.nim);

            if (error) throw error;

            AppState.user.matkul_dipilih = courses;
            localStorage.setItem('rpl_user', JSON.stringify(AppState.user));
            checkRouting();
        } catch (err) {
            alert('Gagal menyimpan: ' + err.message);
            btn.textContent = 'Coba Lagi';
            btn.disabled = false;
        }
    });

    // --- FILTER CHIPS ---
    document.querySelectorAll('.filter-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            AppState.currentFilter = chip.dataset.filter.toLowerCase();
            renderTasks();
        });
    });

    // --- ADD TASK FAB ---
    document.getElementById('btn-add-task').addEventListener('click', () => openModal(false));
    document.getElementById('btn-add-global').addEventListener('click', () => openModal(true));

    // --- CLOSE MODAL ---
    document.querySelectorAll('.close-modal').forEach(btn => btn.addEventListener('click', closeModal));
    document.getElementById('modal-backdrop').addEventListener('click', closeModal);

    // --- TASK TYPE TOGGLE ---
    document.querySelectorAll('.type-toggle').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.type-toggle').forEach(b => {
                b.classList.remove('active');
                b.style.color = '#9CA3AF';
            });
            btn.classList.add('active');
            btn.style.color = '#7C3AED';
            document.getElementById('task-jenis').value = btn.dataset.type;
            const bg = document.getElementById('type-bg');
            bg.style.transform = btn.dataset.type === 'Kelompok' ? 'translateX(100%)' : 'translateX(0)';
        });
    });

    // --- TASK FORM SUBMIT ---
    document.getElementById('form-add-task').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = e.target.querySelector('button[type="submit"]');
        const savedText = btn.textContent;
        btn.textContent = 'Menyimpan...';
        btn.disabled = true;

        const isGlobal = document.getElementById('task-is-global').value === 'true';

        // *** FK FIX: global tasks use a dedicated sentinel NIM that MUST exist in DB ***
        // If your DB requires FK, use the admin's actual NIM or NULL if column is nullable.
        // We use a special constant 'GLOBAL_ADMIN' which should exist in users table.
        const userNim = isGlobal ? 'GLOBAL_ADMIN' : AppState.user.nim;

        const taskData = {
            user_nim: userNim,
            matkul: document.getElementById('task-matkul').value,
            judul: document.getElementById('task-judul').value.trim(),
            jenis_tugas: isGlobal ? 'Global' : document.getElementById('task-jenis').value,
            deadline: document.getElementById('task-deadline').value,
            status: 'pending',
            is_global: isGlobal
        };

        try {
            // Ensure GLOBAL_ADMIN user exists before inserting global task
            if (isGlobal) {
                const { data: adminRow } = await supabaseClient
                    .from('users')
                    .select('nim')
                    .eq('nim', 'GLOBAL_ADMIN')
                    .maybeSingle();

                if (!adminRow) {
                    await supabaseClient.from('users').insert([{
                        nim: 'GLOBAL_ADMIN',
                        nama: 'Global Admin',
                        matkul_dipilih: []
                    }]);
                }
            }

            const taskId = document.getElementById('task-id').value;
            let error;
            if (taskId) {
                ({ error } = await supabaseClient.from('tasks').update(taskData).eq('id', taskId));
            } else {
                ({ error } = await supabaseClient.from('tasks').insert([taskData]));
            }
            if (error) throw error;

            closeModal();
            if (isGlobal) {
                fetchAdminGlobalTasks();
            } else {
                await fetchTasks();
            }
        } catch (err) {
            alert('Gagal menyimpan tugas: ' + err.message);
        } finally {
            btn.textContent = savedText;
            btn.disabled = false;
        }
    });
}

// ---- HELPERS ----
function setActiveTab(activeId) {
    const oddTab = document.getElementById('tab-odd');
    const evenTab = document.getElementById('tab-even');
    if (activeId === 'tab-odd') {
        oddTab.style.background = 'linear-gradient(135deg,#7C3AED,#A78BFA)';
        oddTab.style.color = '#fff';
        evenTab.style.background = 'transparent';
        evenTab.style.color = '#9CA3AF';
    } else {
        evenTab.style.background = 'linear-gradient(135deg,#7C3AED,#A78BFA)';
        evenTab.style.color = '#fff';
        oddTab.style.background = 'transparent';
        oddTab.style.color = '#9CA3AF';
    }
}

// =============================================
// ONBOARDING
// =============================================
function initOnboarding() {
    selectedCourseNames.clear();
    if (AppState.user && AppState.user.matkul_dipilih) {
        AppState.user.matkul_dipilih.forEach(m => selectedCourseNames.add(m));
    }
    updateCourseCounter();
    setActiveTab('tab-odd');
    renderCourses('ganjil');
}

// =============================================
// DASHBOARD
// =============================================
async function initDashboard() {
    const name = AppState.user.nama || '';
    document.getElementById('profile-name').textContent = name.split(' ')[0] || name;

    // Populate matkul select
    const select = document.getElementById('task-matkul');
    select.innerHTML = '<option value="" disabled selected>Pilih Matkul...</option>';

    const matkulList = isAdmin(AppState.user.nim)
        ? Object.values(COURSES_DATA).flatMap(groups => groups.flatMap(g => g.list))
        : (AppState.user.matkul_dipilih || []);

    matkulList.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m;
        opt.textContent = m;
        select.appendChild(opt);
    });

    await fetchTasks();
}

async function fetchTasks() {
    const container = document.getElementById('task-container');
    container.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:center;height:120px;gap:10px;color:#A78BFA;">
            <svg style="animation:spin 1s linear infinite;width:28px;height:28px;" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle style="opacity:0.25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/>
                <path style="opacity:0.75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
            </svg>
            <span style="font-size:13px;font-weight:600;color:#A78BFA;">Memuat tugas...</span>
        </div>
        <style>@keyframes spin{to{transform:rotate(360deg)}}</style>`;

    try {
        // 1. Personal tasks (exact NIM match)
        const { data: personalTasks, error: err1 } = await supabaseClient
            .from('tasks')
            .select('*')
            .eq('user_nim', AppState.user.nim)
            .order('deadline', { ascending: true });

        if (err1) throw err1;

        // 2. ALL global tasks — filter client-side using normalized name matching
        //    This prevents mismatches due to trailing spaces or case differences
        const { data: allGlobalTasks, error: err2 } = await supabaseClient
            .from('tasks')
            .select('*')
            .eq('is_global', true)
            .order('deadline', { ascending: true });

        let globalTasks = [];
        if (!err2 && allGlobalTasks) {
            const enrolledNormalized = (AppState.user.matkul_dipilih || [])
                .map(m => m.trim().toLowerCase());

            globalTasks = allGlobalTasks.filter(t => {
                const taskMatkul = (t.matkul || '').trim().toLowerCase();
                return enrolledNormalized.includes(taskMatkul);
            });
        }

        // 3. Apply saved local completion status for global tasks (per-user localStorage)
        const globalDoneKey = `rpl_global_done_${AppState.user.nim}`;
        const globalDoneSet = new Set(JSON.parse(localStorage.getItem(globalDoneKey) || '[]'));

        globalTasks = globalTasks.map(t => ({
            ...t,
            _isGlobalLocal: true, // marker
            status: globalDoneSet.has(String(t.id)) ? 'completed' : 'pending'
        }));

        // 4. Merge and sort (urgent first, then by deadline)
        const map = new Map();
        [...(personalTasks || []), ...globalTasks].forEach(t => map.set(t.id, t));
        AppState.tasks = Array.from(map.values()).sort((a, b) => {
            const doneA = a.status === 'completed';
            const doneB = b.status === 'completed';
            // Completed tasks go last
            if (doneA && !doneB) return 1;
            if (!doneA && doneB) return -1;
            const urgentA = isUrgent(a.deadline, a.status);
            const urgentB = isUrgent(b.deadline, b.status);
            if (urgentA && !urgentB) return -1;
            if (!urgentA && urgentB) return 1;
            return new Date(a.deadline) - new Date(b.deadline);
        });

        checkUrgentTasks();
        renderTasks();
        updateProgressRing();

    } catch (err) {
        container.innerHTML = `<div style="text-align:center;padding:40px 20px;color:#EF4444;font-size:13px;font-weight:600;">Gagal memuat: ${err.message}</div>`;
    }
}

// Urgent = deadline today or already past (not completed)
function isUrgent(deadlineStr, status) {
    if (status === 'completed') return false;
    const now = new Date();
    const dl = new Date(deadlineStr);
    dl.setHours(23, 59, 59, 999);
    return dl <= now;
}

// Near deadline = within 3 days (not completed)
function isNearDeadline(deadlineStr, status) {
    if (status === 'completed') return false;
    const now = new Date();
    const dl = new Date(deadlineStr);
    dl.setHours(23, 59, 59, 999);
    const diffMs = dl - now;
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    return diffDays >= 0 && diffDays <= 3;
}

function checkUrgentTasks() {
    const urgentCount = AppState.tasks.filter(t => isUrgent(t.deadline, t.status)).length;
    const nearCount = AppState.tasks.filter(t => isNearDeadline(t.deadline, t.status)).length;
    const dot = document.getElementById('notif-dot');
    const totalAlert = urgentCount + nearCount;
    if (dot) {
        if (totalAlert > 0) dot.style.display = 'block';
        else dot.style.display = 'none';
    }

    if (Notification.permission === 'granted') {
        scheduleDeadlineNotifications(AppState.tasks);
    }
}

function scheduleDeadlineNotifications(tasks) {
    const today = new Date().toDateString();
    const lastNotified = localStorage.getItem('rpl_last_notif_date');
    if (lastNotified === today) return; // Only once per day

    const urgentTasks = tasks.filter(t => isUrgent(t.deadline, t.status));
    const nearTasks = tasks.filter(t => isNearDeadline(t.deadline, t.status) && !isUrgent(t.deadline, t.status));

    if (urgentTasks.length > 0) {
        urgentTasks.forEach(t => {
            setTimeout(() => {
                new Notification('🔴 Tugas Melewati Deadline!', {
                    body: `"${t.judul}" (${t.matkul}) sudah melewati deadline!`,
                    icon: '/manifest.json',
                    tag: 'urgent-' + t.id,
                    requireInteraction: true
                });
            }, 500);
        });
    }

    if (nearTasks.length > 0) {
        setTimeout(() => {
            new Notification('⚠️ Tugas Mendekati Deadline!', {
                body: `Ada ${nearTasks.length} tugas yang akan jatuh tempo dalam 3 hari ke depan.`,
                icon: '/manifest.json',
                tag: 'near-deadline'
            });
        }, 1500);
    }

    localStorage.setItem('rpl_last_notif_date', today);
}

function triggerReminder() {
    const urgentTasks = AppState.tasks.filter(t => isUrgent(t.deadline, t.status));
    const nearTasks = AppState.tasks.filter(t => isNearDeadline(t.deadline, t.status) && !isUrgent(t.deadline, t.status));

    if (urgentTasks.length === 0 && nearTasks.length === 0) {
        alert('✅ Tidak ada tugas mendesak. Semangat!');
        return;
    }

    let msg = '';
    if (urgentTasks.length > 0) msg += `🔴 ${urgentTasks.length} tugas sudah MELEWATI deadline!\n`;
    if (nearTasks.length > 0) msg += `⚠️ ${nearTasks.length} tugas dalam 3 hari ke depan.\n`;
    alert(msg.trim());

    if (Notification.permission === 'granted') {
        new Notification('Anak Emas - Pengingat Tugas', {
            body: msg.trim(),
            tag: 'reminder-manual'
        });
    }
}

function renderTasks() {
    const container = document.getElementById('task-container');
    container.innerHTML = '';
    const filter = AppState.currentFilter;

    let filtered = AppState.tasks;
    if (filter === 'global') {
        filtered = filtered.filter(t => t.is_global);
    } else if (filter === 'mandiri') {
        filtered = filtered.filter(t => !t.is_global && t.jenis_tugas === 'Mandiri');
    } else if (filter === 'kelompok') {
        filtered = filtered.filter(t => !t.is_global && t.jenis_tugas === 'Kelompok');
    }

    if (filtered.length === 0) {
        container.innerHTML = `
            <div style="text-align:center;margin-top:48px;padding:0 24px;">
                <div style="width:72px;height:72px;background:#F5F3FF;border-radius:20px;display:flex;align-items:center;justify-content:center;margin:0 auto 16px;">
                    <svg width="36" height="36" fill="none" stroke="#C4B5FD" stroke-width="1.5" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                    </svg>
                </div>
                <p style="font-size:14px;font-weight:700;color:#6B7280;">Belum ada tugas</p>
                <p style="font-size:12px;color:#A78BFA;margin-top:4px;cursor:pointer;" onclick="openModal(false)">+ Tambah tugas baru</p>
            </div>
            <p style="text-align:center;font-size:10px;font-weight:700;color:#D1D5DB;margin-top:24px;">@deenshinestudio</p>`;
        return;
    }

    filtered.forEach((task, index) => {
        const isCompleted = task.status === 'completed';
        const urgent = isUrgent(task.deadline, task.status);
        const near = isNearDeadline(task.deadline, task.status) && !urgent;
        const dl = new Date(task.deadline);
        const dateStr = dl.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

        let pillBg = '', pillColor = '', pillText = '';
        if (task.is_global) {
            pillBg = '#EFF6FF'; pillColor = '#2563EB'; pillText = 'Global';
        } else if (task.jenis_tugas === 'Mandiri') {
            pillBg = '#F5F3FF'; pillColor = '#7C3AED'; pillText = 'Mandiri';
        } else {
            pillBg = '#FFF7ED'; pillColor = '#EA580C'; pillText = 'Kelompok';
        }

        const card = document.createElement('div');
        card.className = 'task-card fade-in-up' + (urgent ? ' urgent' : '') + (isCompleted ? ' completed-task' : '');
        card.style.animationDelay = (index * 0.05) + 's';

        const urgentBanner = urgent ? `
            <div class="urgent-banner">
                <svg width="12" height="12" fill="none" stroke="white" stroke-width="3" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
                </svg>
                ⚡ Deadline Terlewat!
            </div>` : (near ? `
            <div style="display:inline-flex;align-items:center;gap:5px;background:linear-gradient(90deg,#F59E0B,#F97316);color:white;font-size:10px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;padding:3px 8px;border-radius:7px;margin-bottom:8px;">
                <svg width="10" height="10" fill="none" stroke="white" stroke-width="3" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
                Segera Selesaikan!
            </div>` : '');

        const deadlineColor = urgent ? '#EF4444' : (near ? '#F59E0B' : '#9CA3AF');
        const doneStyle = isCompleted
            ? 'background:linear-gradient(135deg,#7C3AED,#A78BFA);border-color:transparent;'
            : 'background:transparent;border-color:#D1D5DB;';

        // Global tasks: can be toggled locally (localStorage-based per user)
        const globalLockIcon = task.is_global ? `<span title="Tugas Global - Status disimpan lokal" style="position:absolute;bottom:-2px;right:-2px;width:14px;height:14px;background:#2563EB;border-radius:50%;display:flex;align-items:center;justify-content:center;border:1.5px solid #fff;">
            <svg width="7" height="7" fill="white" viewBox="0 0 24 24"><path d="M12 1a5 5 0 00-5 5v3H5a2 2 0 00-2 2v10a2 2 0 002 2h14a2 2 0 002-2V11a2 2 0 00-2-2h-2V6a5 5 0 00-5-5zm0 2a3 3 0 013 3v3H9V6a3 3 0 013-3zm0 9a2 2 0 110 4 2 2 0 010-4z"/></svg>
        </span>` : '';

        card.innerHTML = `
            ${urgentBanner}
            <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;">
                <div style="flex:1;min-width:0;">
                    <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;flex-wrap:wrap;">
                        <span style="font-size:9px;font-weight:800;text-transform:uppercase;letter-spacing:0.08em;padding:2px 8px;border-radius:6px;background:${pillBg};color:${pillColor};">${pillText}</span>
                        <span style="font-size:10px;font-weight:700;color:#9CA3AF;text-transform:uppercase;letter-spacing:0.06em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:160px;">${task.matkul}</span>
                    </div>
                    <h4 style="font-size:14px;font-weight:700;color:${isCompleted ? '#9CA3AF' : '#1E1B4B'};line-height:1.3;margin-bottom:6px;${isCompleted ? 'text-decoration:line-through;' : ''}">${task.judul}</h4>
                    <div style="display:flex;align-items:center;gap:6px;font-size:11px;font-weight:600;color:${deadlineColor};">
                        <svg width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
                        </svg>
                        ${dateStr}
                    </div>
                </div>
                <div style="position:relative;flex-shrink:0;">
                    <button class="toggle-status ${isCompleted ? 'done' : ''}" data-id="${task.id}" data-global="${task.is_global ? '1' : '0'}"
                        style="width:38px;height:38px;border-radius:50%;border:2px solid ${isCompleted ? 'transparent' : '#D1D5DB'};${doneStyle}display:flex;align-items:center;justify-content:center;cursor:pointer;transition:all 0.2s;">
                        <svg width="16" height="16" fill="none" stroke="${isCompleted ? 'white' : '#D1D5DB'}" stroke-width="3" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/>
                        </svg>
                    </button>
                    ${globalLockIcon}
                </div>
            </div>`;

        container.appendChild(card);
    });

    // Footer
    const footer = document.createElement('p');
    footer.style.cssText = 'text-align:center;font-size:10px;font-weight:700;color:#D1D5DB;margin:24px 0 8px;';
    footer.textContent = '@deenshinestudio';
    container.appendChild(footer);

    // *** EVENT DELEGATION at container level — survives re-renders ***
    container.addEventListener('click', async (e) => {
        const btn = e.target.closest('.toggle-status');
        if (!btn) return;
        e.stopPropagation();

        const id = btn.dataset.id;
        const isGlobalBtn = btn.dataset.global === '1';
        const task = AppState.tasks.find(t => String(t.id) === String(id));
        if (!task) return;

        const newStatus = task.status === 'completed' ? 'pending' : 'completed';
        task.status = newStatus;

        if (isGlobalBtn) {
            // Global task: save completion per-user to localStorage
            const globalDoneKey = `rpl_global_done_${AppState.user.nim}`;
            const doneSet = new Set(JSON.parse(localStorage.getItem(globalDoneKey) || '[]'));
            if (newStatus === 'completed') doneSet.add(String(id));
            else doneSet.delete(String(id));
            localStorage.setItem(globalDoneKey, JSON.stringify([...doneSet]));
        } else {
            // Personal task: sync to Supabase
            const { error } = await supabaseClient.from('tasks').update({ status: newStatus }).eq('id', task.id);
            if (error) {
                task.status = newStatus === 'completed' ? 'pending' : 'completed'; // revert
                alert('Gagal memperbarui status: ' + error.message);
                renderTasks();
                updateProgressRing();
                return;
            }
        }

        renderTasks();
        updateProgressRing();
    }, { once: false });
}

function updateProgressRing() {
    // Only count non-global tasks for personal progress, but count all for display
    const myTasks = AppState.tasks;
    const total = myTasks.length;
    const completed = myTasks.filter(t => t.status === 'completed').length;
    const pending = total - completed;
    const pct = total === 0 ? 0 : Math.round((completed / total) * 100);

    // Update ring
    const circumference = 100.53;
    const offset = circumference - (pct / 100) * circumference;
    const ring = document.getElementById('progress-ring');
    const text = document.getElementById('progress-text');
    if (ring) {
        ring.style.strokeDashoffset = offset;
        ring.style.color = pct === 100 ? '#10B981' : '#A78BFA';
    }
    if (text) text.textContent = pct + '%';

    // Update stat numbers
    const statDone = document.getElementById('stat-done');
    const statPending = document.getElementById('stat-pending');
    const statTotal = document.getElementById('stat-total');
    if (statDone) statDone.textContent = completed;
    if (statPending) statPending.textContent = pending;
    if (statTotal) statTotal.textContent = total;
}

// =============================================
// ADMIN
// =============================================
async function fetchAdminGlobalTasks() {
    const container = document.getElementById('admin-task-container');
    container.innerHTML = '<p style="color:#A78BFA;font-size:13px;font-weight:600;padding:16px;">Memuat...</p>';

    try {
        const { data, error } = await supabaseClient
            .from('tasks')
            .select('*')
            .eq('is_global', true)
            .order('created_at', { ascending: false });

        if (error) throw error;

        container.innerHTML = '';
        if (!data || data.length === 0) {
            container.innerHTML = `
                <div style="text-align:center;margin-top:48px;">
                    <p style="font-size:14px;font-weight:700;color:#9CA3AF;">Belum ada tugas global</p>
                    <p style="font-size:12px;color:#C4B5FD;margin-top:4px;">Klik "+ Tugas Global" untuk menambah</p>
                </div>`;
        } else {
            data.forEach((task, idx) => {
                const dl = new Date(task.deadline);
                const dateStr = dl.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
                const urgent = isUrgent(task.deadline, task.status);
                const near = isNearDeadline(task.deadline, task.status);

                const card = document.createElement('div');
                card.className = 'admin-task-card fade-in-up' + (urgent ? ' urgent' : '');
                card.style.animationDelay = (idx * 0.05) + 's';
                card.style.borderLeft = '4px solid ' + (urgent ? '#EF4444' : near ? '#F59E0B' : '#7C3AED');
                card.innerHTML = `
                    <div style="flex:1;min-width:0;">
                        ${urgent ? '<span style="font-size:9px;font-weight:800;color:#EF4444;text-transform:uppercase;letter-spacing:0.08em;">⚡ Deadline Terlewat</span>' : ''}
                        <h4 style="font-size:14px;font-weight:700;color:#1E1B4B;margin-bottom:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${task.judul}</h4>
                        <p style="font-size:11px;font-weight:600;color:#7C3AED;text-transform:uppercase;letter-spacing:0.06em;">${task.matkul}</p>
                        <p style="font-size:11px;color:#9CA3AF;font-weight:600;margin-top:2px;">📅 ${dateStr}</p>
                    </div>
                    <button class="btn-del-global" data-id="${task.id}"
                        style="width:36px;height:36px;border-radius:50%;background:#FFF1F2;border:1.5px solid #FECDD3;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;transition:all 0.2s;"
                        onmouseenter="this.style.background='#FEE2E2'" onmouseleave="this.style.background='#FFF1F2'">
                        <svg width="16" height="16" fill="none" stroke="#EF4444" stroke-width="2" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                        </svg>
                    </button>`;
                container.appendChild(card);
            });

            container.querySelectorAll('.btn-del-global').forEach(btn => {
                btn.addEventListener('click', async () => {
                    if (!confirm('Hapus tugas global ini?')) return;
                    btn.disabled = true;
                    await supabaseClient.from('tasks').delete().eq('id', btn.dataset.id);
                    fetchAdminGlobalTasks();
                });
            });
        }

        const footer = document.createElement('p');
        footer.style.cssText = 'text-align:center;font-size:10px;font-weight:700;color:#D1D5DB;margin:24px 0 8px;';
        footer.textContent = '@deenshinestudio';
        container.appendChild(footer);

    } catch (err) {
        container.innerHTML = `<p style="color:#EF4444;font-size:13px;font-weight:600;padding:16px;">${err.message}</p>`;
    }
}

// =============================================
// MODAL
// =============================================
function openModal(isGlobal) {
    document.getElementById('form-add-task').reset();
    document.getElementById('task-id').value = '';
    document.getElementById('task-is-global').value = isGlobal ? 'true' : 'false';
    document.getElementById('modal-title').textContent = isGlobal ? 'Tambah Tugas Global' : 'Tambah Tugas';

    const jenisContainer = document.getElementById('jenis-container');
    jenisContainer.style.display = isGlobal ? 'none' : '';

    if (!isGlobal) {
        document.getElementById('task-jenis').value = 'Mandiri';
        document.getElementById('type-bg').style.transform = 'translateX(0)';
        document.querySelectorAll('.type-toggle').forEach(b => {
            b.classList.remove('active');
            b.style.color = '#9CA3AF';
        });
        const mandiriBtn = document.querySelector('.type-toggle[data-type="Mandiri"]');
        if (mandiriBtn) { mandiriBtn.classList.add('active'); mandiriBtn.style.color = '#7C3AED'; }
    }

    const today = new Date().toISOString().split('T')[0];
    document.getElementById('task-deadline').value = today;

    const modal = document.getElementById('modal-add-task');
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            document.getElementById('modal-content').style.transform = 'translateY(0)';
            document.getElementById('modal-content').style.opacity = '1';
        });
    });
}

function closeModal() {
    const content = document.getElementById('modal-content');
    content.style.transform = 'translateY(100%)';
    content.style.opacity = '0';
    setTimeout(() => {
        const modal = document.getElementById('modal-add-task');
        modal.classList.add('hidden');
        modal.style.display = 'none';
    }, 350);
}

// =============================================
// NOTIFICATIONS
// =============================================
function requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
        setTimeout(() => {
            Notification.requestPermission().then(perm => {
                if (perm === 'granted' && AppState.tasks.length > 0) {
                    checkUrgentTasks();
                }
            });
        }, 3000); // Delay 3s to let page settle
    }
}
