// =============================================
// RPL Anak Emas - Main Application Logic
// AppState is defined in supabase.js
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
        document.getElementById('main-nav').classList.remove('hidden');
        switchView('view-dashboard');
        initDashboard();
        return;
    }

    const hasCourses = AppState.user.matkul_dipilih && AppState.user.matkul_dipilih.length > 0;
    if (!hasCourses) {
        switchView('view-onboarding');
        initOnboarding();
    } else {
        document.getElementById('main-nav').classList.remove('hidden');
        switchView('view-dashboard');
        initDashboard();
    }
}

function isAdmin(nim) {
    return typeof nim === 'string' && nim.toUpperCase().startsWith('ADMIN');
}

// ---- VIEW SWITCHER ----
function switchView(viewId) {
    document.querySelectorAll('.view').forEach(el => {
        el.classList.add('hidden');
    });
    const target = document.getElementById(viewId);
    if (target) target.classList.remove('hidden');
}

// ---- EVENT LISTENERS ----
function setupEventListeners() {

    // --- Bottom Nav / Sidebar ---
    document.querySelectorAll('.nav-item').forEach(navBtn => {
        navBtn.addEventListener('click', () => {
            if (navBtn.id === 'nav-btn-logout') {
                localStorage.removeItem('rpl_user');
                AppState.user = null;
                AppState.tasks = [];
                document.getElementById('main-nav').classList.add('hidden');
                switchView('view-login');
                return;
            }

            document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('text-white'));
            navBtn.classList.add('text-white');

            if (navBtn.dataset.target === 'view-admin') {
                switchView('view-admin');
                fetchAdminGlobalTasks();
            } else {
                switchView('view-dashboard');
            }
        });
    });

    // --- Back Buttons ---
    document.getElementById('btn-back-login').addEventListener('click', () => {
        localStorage.removeItem('rpl_user');
        AppState.user = null;
        switchView('view-login');
    });

    document.getElementById('btn-back-onboarding').addEventListener('click', () => {
        document.getElementById('main-nav').classList.add('hidden');
        selectedCourseNames.clear();
        switchView('view-onboarding');
        initOnboarding();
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

            // Try to find existing user
            const { data: existingUser, error: findError } = await supabaseClient
                .from('users')
                .select('*')
                .eq('nim', nim)
                .maybeSingle();

            if (findError) throw findError;

            if (existingUser) {
                // User found - update last login
                userData = existingUser;
                await supabaseClient.from('users').update({ last_login: new Date().toISOString() }).eq('nim', nim);
            } else {
                // New user - insert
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

    // --- DASHBOARD FILTER CHIPS ---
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
    document.querySelectorAll('.close-modal').forEach(btn => {
        btn.addEventListener('click', closeModal);
    });

    // --- TASK TYPE TOGGLE ---
    document.querySelectorAll('.type-toggle').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.type-toggle').forEach(b => b.classList.remove('text-brand-700', 'active'));
            btn.classList.add('text-brand-700', 'active');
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

        const taskData = {
            user_nim: isGlobal ? 'GLOBAL_ADMIN' : AppState.user.nim,
            matkul: document.getElementById('task-matkul').value,
            judul: document.getElementById('task-judul').value.trim(),
            jenis_tugas: isGlobal ? 'Global' : document.getElementById('task-jenis').value,
            deadline: document.getElementById('task-deadline').value,
            status: 'pending',
            is_global: isGlobal
        };

        try {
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
        oddTab.classList.add('bg-brand-100', 'text-brand-700');
        oddTab.classList.remove('text-slate-500');
        evenTab.classList.remove('bg-brand-100', 'text-brand-700');
        evenTab.classList.add('text-slate-500');
    } else {
        evenTab.classList.add('bg-brand-100', 'text-brand-700');
        evenTab.classList.remove('text-slate-500');
        oddTab.classList.remove('bg-brand-100', 'text-brand-700');
        oddTab.classList.add('text-slate-500');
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
    container.innerHTML = '<div class="flex items-center justify-center h-40 text-slate-400"><svg class="animate-spin h-8 w-8 text-brand-400 mr-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg><span class="text-sm font-semibold">Memuat tugas...</span></div>';

    try {
        // Fetch personal tasks
        const { data: personalTasks, error: err1 } = await supabaseClient
            .from('tasks')
            .select('*')
            .eq('user_nim', AppState.user.nim);

        if (err1) throw err1;

        // Fetch global tasks that match the user's enrolled courses
        let globalTasks = [];
        if (AppState.user.matkul_dipilih && AppState.user.matkul_dipilih.length > 0) {
            const { data: gData, error: err2 } = await supabaseClient
                .from('tasks')
                .select('*')
                .eq('is_global', true)
                .in('matkul', AppState.user.matkul_dipilih);

            if (!err2 && gData) globalTasks = gData;
        }

        // Merge, dedup, sort
        const map = new Map();
        [...(personalTasks || []), ...globalTasks].forEach(t => map.set(t.id, t));
        AppState.tasks = Array.from(map.values()).sort((a, b) => new Date(a.deadline) - new Date(b.deadline));

        checkUrgentTasks();
        renderTasks();
        updateProgressRing();

    } catch (err) {
        container.innerHTML = '<div class="text-center py-10 text-red-500 text-sm font-bold">Gagal memuat: ' + err.message + '</div>';
    }
}

function isUrgent(deadlineStr, status) {
    if (status === 'completed') return false;
    const now = new Date();
    const dl = new Date(deadlineStr);
    dl.setHours(23, 59, 59, 999);
    return dl <= now;
}

function checkUrgentTasks() {
    const urgentCount = AppState.tasks.filter(t => isUrgent(t.deadline, t.status)).length;
    const dot = document.getElementById('notif-dot');
    if (dot) {
        if (urgentCount > 0) dot.classList.remove('hidden');
        else dot.classList.add('hidden');
    }

    if (urgentCount > 0 && Notification.permission === 'granted') {
        const lastNotified = localStorage.getItem('rpl_last_notif');
        const today = new Date().toDateString();
        if (lastNotified !== today) {
            new Notification('Anak Emas - Tugas Mendesak!', {
                body: 'Anda memiliki ' + urgentCount + ' tugas yang mendekati deadline. Ayo selesaikan!'
            });
            localStorage.setItem('rpl_last_notif', today);
        }
    }
}

function triggerReminder() {
    const urgentCount = AppState.tasks.filter(t => isUrgent(t.deadline, t.status)).length;
    if (urgentCount > 0) {
        if (Notification.permission === 'granted') {
            new Notification('Anak Emas - Pengingat', {
                body: 'Ada ' + urgentCount + ' tugas mendesak/hari ini!'
            });
        }
        alert('Pengingat: Ada ' + urgentCount + ' tugas Mendesak/Hari ini!');
    } else {
        alert('Tidak ada tugas yang mendesak saat ini.');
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
        container.innerHTML = '<div class="flex flex-col items-center justify-center mt-12 opacity-80"><svg class="w-20 h-20 text-slate-200 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg><p class="text-sm font-bold text-slate-400">Belum ada tugas.</p><p class="text-[11px] font-medium mt-1 text-brand-400 cursor-pointer" onclick="openModal(false)">+ Tambah Tugas Mandiri</p></div><p class="text-center text-[10px] font-bold text-slate-300 mt-6">@deenshinestudio</p>';
        return;
    }

    filtered.forEach((task, index) => {
        const isCompleted = task.status === 'completed';
        const urgent = isUrgent(task.deadline, task.status);
        const dl = new Date(task.deadline);
        const dateStr = dl.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

        let pillClass = '';
        let pillText = '';
        if (task.is_global) {
            pillClass = 'bg-blue-50 text-blue-600 border-blue-100';
            pillText = 'Global';
        } else if (task.jenis_tugas === 'Mandiri') {
            pillClass = 'bg-purple-50 text-purple-600 border-purple-100';
            pillText = 'Mandiri';
        } else {
            pillClass = 'bg-orange-50 text-orange-600 border-orange-100';
            pillText = 'Kelompok';
        }

        const card = document.createElement('div');
        card.className = 'task-card' + (urgent ? ' urgent' : '') + (isCompleted ? ' opacity-40 grayscale' : '');
        card.style.animationDelay = (index * 0.05) + 's';
        card.classList.add('fade-in-up');

        card.innerHTML =
            '<div class="flex items-start justify-between gap-3">' +
            '<div class="flex-1 min-w-0">' +
            '<div class="flex items-center gap-2 mb-1.5 mt-0.5">' +
            '<span class="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-lg border ' + pillClass + '">' + pillText + '</span>' +
            '<span class="text-[10px] font-bold text-slate-400 truncate block uppercase tracking-wide">' + task.matkul + '</span>' +
            '</div>' +
            '<h4 class="font-bold text-slate-700 text-[15px] mb-2 leading-tight' + (isCompleted ? ' line-through text-slate-400' : '') + '">' + task.judul + '</h4>' +
            '<div class="flex items-center gap-2 text-[11px] font-bold ' + (urgent ? 'text-red-500' : 'text-slate-500') + '">' +
            '<svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>' +
            dateStr +
            (urgent ? ' <span class="text-[9px] bg-red-50 text-red-600 border border-red-200 px-2 py-0.5 rounded-full">Mendesak!</span>' : '') +
            '</div>' +
            '</div>' +
            '<button class="toggle-status w-10 h-10 shrink-0 rounded-full border-2 flex items-center justify-center transition-all ' +
            (isCompleted ? 'bg-brand-500 border-brand-500 text-white' : 'border-slate-200 text-transparent hover:border-brand-300') +
            '" data-id="' + task.id + '"' + (task.is_global ? ' disabled' : '') + '>' +
            '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path></svg>' +
            '</button>' +
            '</div>';

        container.appendChild(card);
    });

    // Footer branding
    const footer = document.createElement('p');
    footer.className = 'text-center text-[10px] font-bold text-slate-300 mt-6 mb-2';
    footer.textContent = '@deenshinestudio';
    container.appendChild(footer);

    // Attach toggle status listeners
    container.querySelectorAll('.toggle-status').forEach(btn => {
        btn.addEventListener('click', async () => {
            const id = btn.dataset.id;
            const task = AppState.tasks.find(t => String(t.id) === String(id));
            if (!task || task.is_global) return;
            const newStatus = task.status === 'completed' ? 'pending' : 'completed';
            task.status = newStatus;
            renderTasks();
            updateProgressRing();
            await supabaseClient.from('tasks').update({ status: newStatus }).eq('id', task.id);
        });
    });
}

function updateProgressRing() {
    const total = AppState.tasks.length;
    const completed = AppState.tasks.filter(t => t.status === 'completed').length;
    const pct = total === 0 ? 0 : Math.round((completed / total) * 100);

    const circumference = 100.53;
    const offset = circumference - (pct / 100) * circumference;
    const ring = document.getElementById('progress-ring');
    const text = document.getElementById('progress-text');
    if (ring) ring.style.strokeDashoffset = offset;
    if (text) text.textContent = pct + '%';

    if (ring) {
        ring.classList.remove('text-brand-500', 'text-emerald-500');
        ring.classList.add(pct === 100 ? 'text-emerald-500' : 'text-brand-500');
    }
}

// =============================================
// ADMIN
// =============================================
async function fetchAdminGlobalTasks() {
    const container = document.getElementById('admin-task-container');
    container.innerHTML = '<p class="text-sm text-slate-400 p-4">Memuat...</p>';

    try {
        const { data, error } = await supabaseClient
            .from('tasks')
            .select('*')
            .eq('is_global', true)
            .order('created_at', { ascending: false });

        if (error) throw error;

        container.innerHTML = '';
        if (!data || data.length === 0) {
            container.innerHTML = '<p class="text-sm font-medium text-slate-400 mt-4">Belum ada global task.</p>';
        } else {
            data.forEach(task => {
                const dl = new Date(task.deadline);
                const dateStr = dl.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
                const card = document.createElement('div');
                card.className = 'task-card fade-in-up border-l-4 border-l-blue-500';
                card.innerHTML =
                    '<div class="flex justify-between items-center gap-3">' +
                    '<div class="flex-1 min-w-0">' +
                    '<h4 class="font-bold text-slate-800 truncate">' + task.judul + '</h4>' +
                    '<p class="text-[10px] font-bold text-slate-500 uppercase tracking-wide">' + task.matkul + ' | DL: ' + dateStr + '</p>' +
                    '</div>' +
                    '<button class="btn-del-global w-8 h-8 rounded-full bg-red-50 text-red-500 flex items-center justify-center hover:bg-red-100 transition-colors shrink-0" data-id="' + task.id + '">' +
                    '<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>' +
                    '</button>' +
                    '</div>';
                container.appendChild(card);
            });

            container.querySelectorAll('.btn-del-global').forEach(btn => {
                btn.addEventListener('click', async () => {
                    if (confirm('Hapus global task ini?')) {
                        await supabaseClient.from('tasks').delete().eq('id', btn.dataset.id);
                        fetchAdminGlobalTasks();
                    }
                });
            });
        }

        const footer = document.createElement('p');
        footer.className = 'text-center text-[10px] font-bold text-slate-300 mt-6 mb-2';
        footer.textContent = '@deenshinestudio';
        container.appendChild(footer);

    } catch (err) {
        container.innerHTML = '<p class="text-sm text-red-500 mt-4">' + err.message + '</p>';
    }
}

// =============================================
// MODAL
// =============================================
function openModal(isGlobal) {
    document.getElementById('form-add-task').reset();
    document.getElementById('task-id').value = '';
    document.getElementById('task-is-global').value = isGlobal ? 'true' : 'false';
    document.getElementById('modal-title').textContent = isGlobal ? 'Tambah Global Task' : 'Tambah Tugas';

    const jenisContainer = document.getElementById('jenis-container');
    if (isGlobal) {
        jenisContainer.style.display = 'none';
    } else {
        jenisContainer.style.display = '';
        // Set default type
        document.getElementById('task-jenis').value = 'Mandiri';
        document.getElementById('type-bg').style.transform = 'translateX(0)';
        document.querySelectorAll('.type-toggle').forEach(b => b.classList.remove('text-brand-700', 'active'));
        const mandiriBtn = document.querySelector('.type-toggle[data-type="Mandiri"]');
        if (mandiriBtn) mandiriBtn.classList.add('text-brand-700', 'active');
    }

    const today = new Date().toISOString().split('T')[0];
    document.getElementById('task-deadline').value = today;

    const modal = document.getElementById('modal-add-task');
    modal.classList.remove('hidden');
    requestAnimationFrame(() => {
        modal.classList.remove('opacity-0');
        document.getElementById('modal-content').classList.remove('translate-y-full');
    });
}

function closeModal() {
    const modal = document.getElementById('modal-add-task');
    modal.classList.add('opacity-0');
    document.getElementById('modal-content').classList.add('translate-y-full');
    setTimeout(() => modal.classList.add('hidden'), 300);
}

function requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
    }
}
