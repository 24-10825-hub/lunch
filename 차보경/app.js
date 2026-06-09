// Allergy ID to Name mapping (Official NEIS standard)
const ALLERGY_MAP = {
    1: "난류",
    2: "우유",
    3: "메밀",
    4: "땅콩",
    5: "대두",
    6: "밀",
    7: "고등어",
    8: "게",
    9: "새우",
    10: "돼지고기",
    11: "복숭아",
    12: "토마토",
    13: "아황산류",
    14: "호두",
    15: "닭고기",
    16: "쇠고기",
    17: "오징어",
    18: "조개류",
    19: "잣"
};

// Recommended nutrient intake per meal (simplified standards for high schoolers)
const NUT_RECOMMENDED = {
    "탄수화물": { max: 130, unit: "g" },
    "단백질": { max: 25, unit: "g" },
    "지방": { max: 22, unit: "g" },
    "칼슘": { max: 300, unit: "mg" },
    "철분": { max: 5, unit: "mg" },
    "비타민A": { max: 280, unit: "R.E" },
    "티아민": { max: 0.4, unit: "mg" },
    "리보플라빈": { max: 0.5, unit: "mg" },
    "비타민C": { max: 35, unit: "mg" }
};

// App State
const state = {
    school: {
        name: "자운고등학교",
        atpt_code: "B10", // 서울특별시교육청
        schul_code: "7010703" // 자운고등학교 고유코드
    },
    date: new Date(),
    selectedAllergies: new Set(),
    mealsData: {} // Cache for currently loaded meals (keyed by meal type: 1, 2, 3)
};

// API Base URL config (for file:// protocol support)
const API_BASE = window.location.protocol === 'file:' ? 'http://localhost:8000' : '';

// Safe Lucide icon initializer
function safeCreateIcons() {
    if (typeof lucide !== 'undefined' && lucide.createIcons) {
        try {
            lucide.createIcons();
        } catch (e) {
            console.error("Lucide icon generation failed:", e);
        }
    }
}

// DOM Elements
const elements = {
    btnSchoolSearch: document.getElementById('btn-school-search'),
    currentSchoolName: document.getElementById('current-school-name'),
    btnThemeToggle: document.getElementById('btn-theme-toggle'),
    btnPrevDay: document.getElementById('btn-prev-day'),
    btnNextDay: document.getElementById('btn-next-day'),
    textCurrentDate: document.getElementById('text-current-date'),
    inputDatePicker: document.getElementById('input-date-picker'),
    btnCalendarTrigger: document.getElementById('btn-calendar-trigger'),
    btnDateToday: document.getElementById('btn-date-today'),
    btnDateTomorrow: document.getElementById('btn-date-tomorrow'),
    btnClearAllergies: document.getElementById('btn-clear-allergies'),
    allergyContainer: document.getElementById('allergy-list-container'),
    loadingSpinner: document.getElementById('loading-spinner'),
    emptyState: document.getElementById('empty-state'),
    mealsContainer: document.getElementById('meals-container'),
    
    // Modal Details
    modalDetail: document.getElementById('modal-detail'),
    btnCloseModal: document.getElementById('btn-close-modal'),
    modalMealTitle: document.getElementById('modal-meal-title'),
    modalMealDate: document.getElementById('modal-meal-date'),
    modalCalVal: document.getElementById('modal-cal-val'),
    nutritionBars: document.getElementById('nutrition-bars'),
    originTableBody: document.getElementById('origin-table-body'),
    
    // School Search Modal
    modalSchool: document.getElementById('modal-school'),
    btnCloseSchoolModal: document.getElementById('btn-close-school-modal'),
    inputSchoolSearch: document.getElementById('input-school-search'),
    btnSchoolQuery: document.getElementById('btn-school-query'),
    schoolSearchLoading: document.getElementById('school-search-loading'),
    schoolSearchEmpty: document.getElementById('school-search-empty'),
    schoolResultsList: document.getElementById('school-results-list'),
    
    // Calories displays
    calBreakfast: document.getElementById('cal-breakfast'),
    calLunch: document.getElementById('cal-lunch'),
    calDinner: document.getElementById('cal-dinner'),
    
    // Lists
    listBreakfast: document.getElementById('list-breakfast'),
    listLunch: document.getElementById('list-lunch'),
    listDinner: document.getElementById('list-dinner')
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initAllergies();
    initSchool();
    setupEventListeners();
    fetchMeals();
});

// Theme Logic
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
}

// School Cache Logic
function initSchool() {
    const cachedSchool = localStorage.getItem('school');
    if (cachedSchool) {
        try {
            state.school = JSON.parse(cachedSchool);
            elements.currentSchoolName.textContent = state.school.name;
        } catch (e) {
            console.error("Failed to parse cached school", e);
        }
    }
}

// Allergy Settings Logic
function initAllergies() {
    // Render Allergy Checkboxes
    elements.allergyContainer.innerHTML = '';
    Object.entries(ALLERGY_MAP).forEach(([id, name]) => {
        const label = document.createElement('label');
        label.className = 'allergy-pill';
        label.innerHTML = `
            <input type="checkbox" value="${id}" id="allergy-check-${id}">
            <span class="allergy-pill-text">${name}</span>
        `;
        elements.allergyContainer.appendChild(label);
        
        // Event listener for allergy checkboxes
        label.querySelector('input').addEventListener('change', (e) => {
            const allergyId = parseInt(e.target.value);
            if (e.target.checked) {
                state.selectedAllergies.add(allergyId);
            } else {
                state.selectedAllergies.delete(allergyId);
            }
            saveAllergies();
            renderAllergyHighlights();
        });
    });

    // Load saved allergies
    const savedAllergies = localStorage.getItem('allergies');
    if (savedAllergies) {
        try {
            const arr = JSON.parse(savedAllergies);
            arr.forEach(id => {
                state.selectedAllergies.add(id);
                const cb = document.getElementById(`allergy-check-${id}`);
                if (cb) cb.checked = true;
            });
        } catch (e) {
            console.error("Failed to load allergies", e);
        }
    }
}

function saveAllergies() {
    localStorage.setItem('allergies', JSON.stringify(Array.from(state.selectedAllergies)));
}

function clearAllergies() {
    state.selectedAllergies.clear();
    saveAllergies();
    elements.allergyContainer.querySelectorAll('input').forEach(cb => cb.checked = false);
    renderAllergyHighlights();
}

// Date Format Helpers
function getYYYYMMDD(date) {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}${mm}${dd}`;
}

function getFormattedKoreanDate(date) {
    const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    const day = weekdays[date.getDay()];
    return `${yyyy}. ${mm}. ${dd} (${day})`;
}

function isSameDate(d1, d2) {
    return d1.getFullYear() === d2.getFullYear() &&
           d1.getMonth() === d2.getMonth() &&
           d1.getDate() === d2.getDate();
}

// Update UI Date Labels
function updateDateUI() {
    elements.textCurrentDate.textContent = getFormattedKoreanDate(state.date);
    
    // Set HTML Date picker value (local timezone YYYY-MM-DD)
    const offsetDate = new Date(state.date.getTime() - (state.date.getTimezoneOffset() * 60000));
    elements.inputDatePicker.value = offsetDate.toISOString().split('T')[0];
    
    // Handle Today / Tomorrow button active styles
    const today = new Date();
    const tomorrow = new Date();
    tomorrow.setDate(today.getDate() + 1);
    
    elements.btnDateToday.classList.toggle('active', isSameDate(state.date, today));
    elements.btnDateTomorrow.classList.toggle('active', isSameDate(state.date, tomorrow));
}

// Event Listeners Setup
function setupEventListeners() {
    // Theme Toggle
    elements.btnThemeToggle.addEventListener('click', toggleTheme);
    
    // Date Navigation
    elements.btnPrevDay.addEventListener('click', () => changeDate(-1));
    elements.btnNextDay.addEventListener('click', () => changeDate(1));
    
    // Quick Date Buttons
    elements.btnDateToday.addEventListener('click', () => {
        state.date = new Date();
        updateDateUI();
        fetchMeals();
    });
    
    elements.btnDateTomorrow.addEventListener('click', () => {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        state.date = tomorrow;
        updateDateUI();
        fetchMeals();
    });
    
    // Calendar Trigger
    elements.btnCalendarTrigger.addEventListener('click', () => {
        try {
            elements.inputDatePicker.showPicker();
        } catch (e) {
            elements.inputDatePicker.click();
        }
    });
    
    elements.inputDatePicker.addEventListener('change', (e) => {
        if (e.target.value) {
            state.date = new Date(e.target.value);
            updateDateUI();
            fetchMeals();
        }
    });
    
    // Allergy Clear
    elements.btnClearAllergies.addEventListener('click', clearAllergies);
    
    // School Search Modal
    elements.btnSchoolSearch.addEventListener('click', () => openModal(elements.modalSchool));
    elements.btnCloseSchoolModal.addEventListener('click', () => closeModal(elements.modalSchool));
    elements.btnSchoolQuery.addEventListener('click', searchSchools);
    elements.inputSchoolSearch.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') searchSchools();
    });
    
    // Detail Modal Close
    elements.btnCloseModal.addEventListener('click', () => closeModal(elements.modalDetail));
    
    // Handle clicking outside modals to close
    window.addEventListener('click', (e) => {
        if (e.target === elements.modalDetail) closeModal(elements.modalDetail);
        if (e.target === elements.modalSchool) closeModal(elements.modalSchool);
    });

    // Detail Modal Buttons Event Delegation
    document.querySelectorAll('.btn-detail-modal').forEach(button => {
        button.addEventListener('click', (e) => {
            const mealType = e.currentTarget.getAttribute('data-meal-type');
            showMealDetailModal(mealType);
        });
    });

    // Modal Tabs logic
    const tabs = elements.modalDetail.querySelectorAll('.tab-btn');
    tabs.forEach(tab => {
        tab.addEventListener('click', (e) => {
            tabs.forEach(t => t.classList.remove('active'));
            elements.modalDetail.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
            
            e.currentTarget.classList.add('active');
            const tabId = `tab-${e.currentTarget.getAttribute('data-tab')}`;
            elements.modalDetail.querySelector(`#${tabId}`).classList.add('active');
        });
    });
}

function changeDate(days) {
    state.date.setDate(state.date.getDate() + days);
    updateDateUI();
    fetchMeals();
}

function openModal(modal) {
    modal.classList.remove('hidden');
    // Re-initialize Lucide Icons in the modal
    safeCreateIcons();
}

function closeModal(modal) {
    modal.classList.add('hidden');
}

// Fetch Meal Data
async function fetchMeals() {
    updateDateUI();
    
    // Show loading, hide empty state and meals container
    elements.loadingSpinner.classList.remove('hidden');
    elements.emptyState.classList.add('hidden');
    elements.mealsContainer.classList.add('hidden');
    
    // Clear old state data
    state.mealsData = {};
    
    const dateStr = getYYYYMMDD(state.date);
    const url = `${API_BASE}/api/meal?atpt_code=${state.school.atpt_code}&schul_code=${state.school.schul_code}&date=${dateStr}`;
    
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP ${response.status} - ${response.statusText}`);
        }
        const data = await response.json();
        
        if (data.error) {
            throw new Error(data.error);
        }
        
        elements.loadingSpinner.classList.add('hidden');
        
        if (data.mealServiceDietInfo) {
            elements.mealsContainer.classList.remove('hidden');
            
            // NEIS returns rows
            const rows = data.mealServiceDietInfo[1].row;
            
            // Map rows into state
            rows.forEach(row => {
                const mealType = row.MMEAL_SC_CODE; // "1":조식, "2":중식, "3":석식
                state.mealsData[mealType] = row;
            });
            
            renderMeals();
        } else {
            // No meal data for this date
            elements.emptyState.classList.remove('hidden');
            elements.emptyState.querySelector('p').textContent = "해당 날짜에는 등록된 급식 식단이 없거나 주말/공휴일일 수 있습니다.";
        }
    } catch (e) {
        console.error("Error fetching meal data:", e);
        elements.loadingSpinner.classList.add('hidden');
        elements.emptyState.classList.remove('hidden');
        
        // Customize empty state message for failure
        if (window.location.protocol === 'file:') {
            elements.emptyState.querySelector('p').innerHTML = 
                `로컬 백엔드 서버(app.py)가 실행되고 있지 않거나 연결할 수 없습니다.<br>` +
                `터미널에서 <strong>python app.py</strong>를 실행했는지 확인하시고, ` +
                `브라우저 주소창에 <strong>http://localhost:8000</strong>을 입력해 접속해 주세요.`;
        } else {
            elements.emptyState.querySelector('p').textContent = 
                `급식 데이터를 가져오는 중 서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요. (오류 내용: ${e.message})`;
        }
    }
}

// Dish Parser
function parseDish(dishText) {
    // Example: "돈육찹스테이크*웨지감자 (1.2.5.6.10.12.13.15.16)"
    const regex = /\s*\(?([\d\.\s]+)\)?$/;
    const match = dishText.match(regex);
    let name = dishText;
    let allergyCodes = [];
    
    if (match) {
        name = dishText.replace(regex, '').trim();
        // Remove trailing asterisks or punctuation from dish name if present
        name = name.replace(/\*+$/, '').trim();
        
        // Extract numbers separated by dot
        allergyCodes = match[1].split('.')
            .map(code => parseInt(code.trim()))
            .filter(code => !isNaN(code));
    }
    
    return { name, allergyCodes };
}

// Render Meal Cards
function renderMeals() {
    // Render Breakfast (1), Lunch (2), Dinner (3)
    const mealTypes = [
        { code: "1", list: elements.listBreakfast, cal: elements.calBreakfast },
        { code: "2", list: elements.listLunch, cal: elements.calLunch },
        { code: "3", list: elements.listDinner, cal: elements.calDinner }
    ];
    
    mealTypes.forEach(type => {
        const mealData = state.mealsData[type.code];
        const listEl = type.list;
        const calEl = type.cal;
        
        listEl.innerHTML = '';
        
        if (mealData) {
            calEl.textContent = mealData.CAL_INFO;
            
            // Show the detail modal button
            const footer = listEl.closest('.meal-card').querySelector('.meal-card-footer');
            footer.classList.remove('hidden');
            
            // DDISH_NM contains br-separated values
            const dishes = mealData.DDISH_NM.split(/<br\s*\/?>/i);
            
            dishes.forEach(dishText => {
                const trimmed = dishText.trim();
                if (!trimmed) return;
                
                const { name, allergyCodes } = parseDish(trimmed);
                
                const li = document.createElement('li');
                li.className = 'dish-item';
                li.setAttribute('data-allergies', allergyCodes.join(','));
                
                // Construct badges
                let badgesHTML = '';
                if (allergyCodes.length > 0) {
                    badgesHTML = `<div class="dish-allergy-badges">`;
                    allergyCodes.forEach(code => {
                        const allergyName = ALLERGY_MAP[code] || `기타(${code})`;
                        badgesHTML += `<span class="allergy-badge" data-allergy-id="${code}" title="${allergyName}">${allergyName}</span>`;
                    });
                    badgesHTML += `</div>`;
                }
                
                li.innerHTML = `
                    <span class="dish-name">${name}</span>
                    ${badgesHTML}
                `;
                listEl.appendChild(li);
            });
        } else {
            calEl.textContent = '0 Kcal';
            listEl.innerHTML = `<li class="no-dish">등록된 식단이 없습니다.</li>`;
            
            // Hide the detail modal button since no meal is available
            const footer = listEl.closest('.meal-card').querySelector('.meal-card-footer');
            footer.classList.add('hidden');
        }
    });
    
    renderAllergyHighlights();
    safeCreateIcons();
}

// Highlight Allergic Dishes
function renderAllergyHighlights() {
    const dishItems = document.querySelectorAll('.dish-item');
    
    dishItems.forEach(item => {
        const allergyAttr = item.getAttribute('data-allergies');
        if (!allergyAttr) {
            item.classList.remove('allergy-alert');
            return;
        }
        
        const codes = allergyAttr.split(',').map(c => parseInt(c)).filter(c => !isNaN(c));
        
        // Check if there is an intersection
        const matches = codes.filter(code => state.selectedAllergies.has(code));
        
        if (matches.length > 0) {
            item.classList.add('allergy-alert');
            // Highlight specific badges inside this dish item
            item.querySelectorAll('.allergy-badge').forEach(badge => {
                const badgeId = parseInt(badge.getAttribute('data-allergy-id'));
                badge.classList.toggle('highlighted', state.selectedAllergies.has(badgeId));
            });
        } else {
            item.classList.remove('allergy-alert');
            item.querySelectorAll('.allergy-badge').forEach(badge => {
                badge.classList.remove('highlighted');
            });
        }
    });
}

// Show Detail Modal (Nutrition & Origin)
function showMealDetailModal(mealType) {
    const mealData = state.mealsData[mealType];
    if (!mealData) return;
    
    const mealNames = { "1": "아침 식사 (조식)", "2": "점심 식사 (중식)", "3": "저녁 식사 (석식)" };
    
    elements.modalMealTitle.textContent = `${mealNames[mealType]} 상세 정보`;
    elements.modalMealDate.textContent = getFormattedKoreanDate(state.date);
    elements.modalCalVal.textContent = mealData.CAL_INFO;
    
    // 1. Render Nutrition Chart
    elements.nutritionBars.innerHTML = '';
    const nutLines = mealData.NTR_INFO.split(/<br\s*\/?>/i);
    
    nutLines.forEach(line => {
        const trimmed = line.trim();
        if (!trimmed) return;
        
        // Parse "탄수화물(g) : 140.6"
        const match = trimmed.match(/^([^(\s:]+)(?:\(([^)]+)\))?\s*:\s*([\d\.]+)/);
        if (match) {
            const name = match[1];
            const unit = match[2] || '';
            const val = parseFloat(match[3]);
            
            // Calculate progress percentage relative to RDA
            const rda = NUT_RECOMMENDED[name];
            let percent = 0;
            if (rda) {
                percent = Math.min(100, Math.round((val / rda.max) * 100));
            } else {
                // Default fallback if no RDA profile: treat value itself as percentage or map arbitrarily
                percent = Math.min(100, Math.round(val));
            }
            
            const item = document.createElement('div');
            item.className = 'nutrition-bar-item';
            item.innerHTML = `
                <div class="nut-info-row">
                    <span class="nut-name">${name}</span>
                    <span class="nut-val">${val} ${unit} ${rda ? `<span class="nut-rda-desc">(권장량의 ${percent}%)</span>` : ''}</span>
                </div>
                <div class="nut-bar-bg">
                    <div class="nut-bar-fill" style="width: 0%"></div>
                </div>
            `;
            elements.nutritionBars.appendChild(item);
            
            // Trigger animation on next tick
            setTimeout(() => {
                const fill = item.querySelector('.nut-bar-fill');
                if (fill) fill.style.width = `${percent}%`;
            }, 50);
        }
    });
    
    // 2. Render Origin Table
    elements.originTableBody.innerHTML = '';
    if (mealData.ORPLC_INFO) {
        const originLines = mealData.ORPLC_INFO.split(/<br\s*\/?>/i);
        originLines.forEach(line => {
            const trimmed = line.trim();
            if (!trimmed) return;
            
            const parts = trimmed.split(/\s*:\s*/);
            if (parts.length >= 2) {
                const ingredient = parts[0];
                const origin = parts.slice(1).join(' : ');
                
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>${ingredient}</td>
                    <td><strong>${origin}</strong></td>
                `;
                elements.originTableBody.appendChild(tr);
            }
        });
    } else {
        elements.originTableBody.innerHTML = `<tr><td colspan="2" class="no-dish" style="padding: 1.5rem;">원산지 정보가 제공되지 않습니다.</td></tr>`;
    }
    
    // Reset to Nutrition Tab
    elements.modalDetail.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    elements.modalDetail.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
    elements.modalDetail.querySelector('[data-tab="nutrition"]').classList.add('active');
    document.getElementById('tab-nutrition').classList.add('active');
    
    openModal(elements.modalDetail);
}

// School Search Logic
async function searchSchools() {
    const query = elements.inputSchoolSearch.value.trim();
    if (query.length < 2) {
        alert("검색할 학교명을 2글자 이상 입력해주세요.");
        return;
    }
    
    elements.schoolSearchLoading.classList.remove('hidden');
    elements.schoolSearchEmpty.classList.add('hidden');
    elements.schoolResultsList.innerHTML = '';
    
    try {
        const url = `${API_BASE}/api/school?name=${encodeURIComponent(query)}`;
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP ${response.status} - ${response.statusText}`);
        }
        const data = await response.json();
        
        if (data.error) {
            throw new Error(data.error);
        }
        
        elements.schoolSearchLoading.classList.add('hidden');
        
        if (data.schoolInfo) {
            const rows = data.schoolInfo[1].row;
            rows.forEach(row => {
                const li = document.createElement('li');
                li.className = 'school-result-item';
                li.innerHTML = `
                    <div>
                        <div class="school-result-name">${row.SCHUL_NM}</div>
                        <div class="school-result-loc">${row.LCTN_SC_NM} | ${row.SCHUL_KND_SC_NM}</div>
                    </div>
                    <i data-lucide="chevron-right" style="width: 18px; height: 18px; color: var(--text-muted)"></i>
                `;
                li.addEventListener('click', () => {
                    selectSchool(row.SCHUL_NM, row.ATPT_OFCDC_SC_CODE, row.SD_SCHUL_CODE);
                });
                elements.schoolResultsList.appendChild(li);
            });
            safeCreateIcons();
        } else {
            elements.schoolSearchEmpty.classList.remove('hidden');
        }
    } catch (e) {
        console.error("School search error:", e);
        elements.schoolSearchLoading.classList.add('hidden');
        elements.schoolSearchEmpty.classList.remove('hidden');
        elements.schoolSearchEmpty.querySelector('p').textContent = "학교 정보 검색 중 오류가 발생했습니다.";
    }
}

function selectSchool(name, atptCode, schulCode) {
    state.school = { name, atpt_code: atptCode, schul_code: schulCode };
    localStorage.setItem('school', JSON.stringify(state.school));
    
    elements.currentSchoolName.textContent = name;
    closeModal(elements.modalSchool);
    
    // Fetch meals for the newly selected school
    fetchMeals();
}
