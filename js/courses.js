// Curriculum Data Array grouped by Semesters
const COURSES_DATA = {
    ganjil: [
        {
            semester: 1,
            list: ["Ulum al-Qur'an", "Ulumul Hadits", "Nahwul Qur'an", "Kemahiran Digital", "Tahfidz Juz 1", "Ilmu Asbabun Nuzul", "Tarikh Al-Qur'an", "Mufradat al_Qur'an", "English for Academic Purposes", "Pancasila"]
        },
        {
            semester: 3,
            list: ["Bahasa Indonesia", "Studi kitab-kitab Tafsir", "Tafsir al-Qur'an di Indonesia/Muhammadiyah", "Balaghah al-Qur'an", "Tahfidz Juz 3", "Islam dan Iptek", "Pemikiran Islam", "Epistemologi islam", "Sosiologi dalam Al-Qur'an", "Ushul Fiqh"]
        },
        {
            semester: 5,
            list: ["Orientalisme dan Studi al-Qur'an", "Tahsin dan Tahfiz Juz 30", "Pengembangan Materi pembelajaran Al-Qur'an", "Tafsir Irfani", "Desain Media Pembelajaran Al-Qur'an", "Metodologi Penelitian Al-Qur'an dan Tafsir", "Tatbiq 'Irabi al-Qur'an", "Semantik al-Qur'an", "Tatbiq Tafsir Maudu'i"]
        },
        {
            semester: 7,
            list: ["Tafsir Ayat Dakwah", "Manhaj Tafsir Muhammadiyah", "Manhaj Dakwah Muhammadiyah", "Fiqh Munakahat", "Desain Evaluasi Pembelajaran Al-Qur'an", "Desain strategi Pembelajaran al-Qur'an", "Hadis Ahkam", "Hadis Tematik", "Tafsir Ayat Muamalah", "Tafsir Ayat Aqidah"]
        }
    ],
    genap: [
        {
            semester: 2,
            list: ["Mazahib al-Tafsir", "Kewarganegaraan", "Ilmu Tafsir", "Digitalisasi Tafsir dan Al-Qur'an", "Multimedia Studi Al-Qur'an", "Takhrijul Hadis", "Qowaid al-Tafsir", "Ilmu Tarjamah Al-Qur'an", "Tahfidz Juz 2", "Standarized Test Preparation"]
        },
        {
            semester: 4,
            list: ["Tatbiq Qawaid Balaghiyah fi al-Tafsir", "Studi Kemuhammadiyahan", "Tatbiq Tafsir Tahlili", "Tatbiq Qawaid Lughawiyah fi Tafsir", "Quranic Worldview", "Tahfidz Juz 29", "Qawaid Fiqh Manhaj Tarjih Muhammadiyah", "Metodologi Tafsir Al-Qur'an", "Tafsir Qur'an Kontemporer", "Al-Qur'an dan Sains Modern"]
        },
        {
            semester: 6,
            list: ["Fiqh Ibadah", "Aqidah", "Akhlak", "Ilmu Qira'at", "Pendekatan Studi Tafsir", "Peradaban Islam", "Seminar Proposal Skripsi", "Ilmu Tajwid dan Tahsin", "Desain Buku Ajar Al-Qur'an"]
        },
        {
            semester: 8,
            list: ["Skripsi", "Life Skills"]
        }
    ]
};

let selectedCourseNames = new Set(); // Store names directly instead of IDs since they are unique string names

function renderCourses(type = 'ganjil') {
    const container = document.getElementById('course-list');
    container.innerHTML = '';

    const groups = COURSES_DATA[type];

    groups.forEach(group => {
        // Render Semester Header
        const header = document.createElement('h3');
        header.className = 'text-sm font-bold text-slate-700 mt-6 mb-3 px-1 border-b border-slate-200 pb-2';
        header.textContent = `Semester ${group.semester}`;
        container.appendChild(header);

        // Render course chips/cards
        const grid = document.createElement('div');
        grid.className = 'grid grid-cols-1 gap-3';

        group.list.forEach(courseName => {
            const isSelected = selectedCourseNames.has(courseName);

            const div = document.createElement('div');
            div.className = `p-4 rounded-2xl flex items-center justify-between cursor-pointer transition-all border shadow-sm ${isSelected
                    ? 'bg-purple-50 border-purple-300 shadow-[0_4px_12px_rgba(168,85,247,0.1)]'
                    : 'bg-white border-slate-100 hover:border-purple-200 hover:shadow-md'
                }`;

            div.innerHTML = `
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${isSelected ? 'bg-purple-500 text-white' : 'bg-slate-100 text-slate-400'}">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path></svg>
          </div>
          <div>
            <h4 class="font-medium text-sm ${isSelected ? 'text-purple-900' : 'text-slate-700'}">${courseName}</h4>
            <p class="text-[10px] text-slate-500 mt-0.5">IQT UMS</p>
          </div>
        </div>
        <div class="w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${isSelected ? 'border-purple-500 bg-purple-500' : 'border-slate-300 bg-white'
                }">
          ${isSelected ? '<svg class="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path></svg>' : ''}
        </div>
      `;

            div.addEventListener('click', () => {
                if (isSelected) {
                    selectedCourseNames.delete(courseName);
                } else {
                    selectedCourseNames.add(courseName);
                }
                updateCourseCounter();
                renderCourses(type); // Re-render to update classes
            });

            grid.appendChild(div);
        });

        container.appendChild(grid);
    });
}

function updateCourseCounter() {
    const count = selectedCourseNames.size;
    document.getElementById('course-count').textContent = count;
    const btn = document.getElementById('btn-save-courses');
    if (count === 0) {
        btn.disabled = true;
        btn.classList.add('opacity-50', 'cursor-not-allowed');
    } else {
        btn.disabled = false;
        btn.classList.remove('opacity-50', 'cursor-not-allowed');
    }
}

function getSelectedCourseNames() {
    return Array.from(selectedCourseNames);
}
