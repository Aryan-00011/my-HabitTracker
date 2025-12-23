// ============ STATE MANAGEMENT ============
let allData = {}; // Stores data for ALL months
let currentMonthKey = ""; // Format: "YYYY-MM"
let currentHabits = []; // The specific list for the selected month
let monthlyGoal = 80;
let currentDaysInMonth = 31;

// Globals for Chart instances
let circularChartInstance = null;
let lineChartInstance = null;

// ============ INITIALIZATION ============
document.addEventListener('DOMContentLoaded', () => {
    // 1. Set Picker to Current Month by default
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    currentMonthKey = `${year}-${month}`;
    
    document.getElementById('monthPicker').value = currentMonthKey;

    // 2. Load Data
    loadData();
    
    // 3. Attach Listeners
    document.getElementById('addHabitBtn').addEventListener('click', addNewHabit);
    
    document.getElementById('goalInput').addEventListener('change', (e) => {
        monthlyGoal = parseInt(e.target.value) || 0;
        saveData();
        updateCharts();
    });

    // Handle Month Change
    document.getElementById('monthPicker').addEventListener('change', (e) => {
        currentMonthKey = e.target.value;
        loadDataForSelectedMonth(); 
        renderApp();
    });

    // Handle Week View Change
    document.getElementById('viewSelector').addEventListener('change', () => {
        renderGrid(); // Only re-render grid
    });
});

// ============ DATA LOGIC ============

function loadData() {
    // Using a new key to ensure fresh start with Month support
    const savedAllData = localStorage.getItem('habitTracker_master_v2');
    const savedGoal = localStorage.getItem('habitGoal_v4');
    
    if (savedAllData) {
        allData = JSON.parse(savedAllData);
    }
    
    if (savedGoal) {
        monthlyGoal = parseInt(savedGoal);
        document.getElementById('goalInput').value = monthlyGoal;
    }

    loadDataForSelectedMonth();
    renderApp();
}

function loadDataForSelectedMonth() {
    // Calculate days in the selected month
    const [year, month] = currentMonthKey.split('-').map(Number);
    // new Date(year, month, 0) gives the last day of the previous month (which is current month in JS 0-index)
    currentDaysInMonth = new Date(year, month, 0).getDate();

    // Check if data exists for this specific month
    if (allData[currentMonthKey]) {
        currentHabits = allData[currentMonthKey];
    } else {
        // Initialize NEW month with requested defaults
        const defaultNames = ["DSA", "Machine Learning", "Workout"];
        
        currentHabits = defaultNames.map((name, index) => ({
            id: Date.now() + index, 
            name: name,
            checks: Array(currentDaysInMonth).fill(false)
        }));
        
        // Save this new month immediately
        allData[currentMonthKey] = currentHabits;
    }
    
    // Update title
    const dateObj = new Date(currentMonthKey + "-01");
    const monthName = dateObj.toLocaleString('default', { month: 'long', year: 'numeric' });
    document.getElementById('gridTitle').innerText = `${monthName} Habits`;
}

function saveData() {
    allData[currentMonthKey] = currentHabits;
    localStorage.setItem('habitTracker_master_v2', JSON.stringify(allData));
    localStorage.setItem('habitGoal_v4', monthlyGoal.toString());
}

// ============ DOM GENERATION ============

function renderGrid() {
    const gridContainer = document.getElementById('habitGrid');
    gridContainer.innerHTML = ''; 

    // Determine View Range (Full Month vs Weekly)
    const viewMode = document.getElementById('viewSelector').value;
    let startDay = 1;
    let endDay = currentDaysInMonth;

    if (viewMode === 'w1') { endDay = 7; }
    else if (viewMode === 'w2') { startDay = 8; endDay = 14; }
    else if (viewMode === 'w3') { startDay = 15; endDay = 21; }
    else if (viewMode === 'w4') { startDay = 22; }

    // Dynamic CSS Grid Columns
    const daysToShow = (endDay - startDay) + 1;
    gridContainer.style.gridTemplateColumns = `minmax(150px, 1fr) repeat(${daysToShow}, minmax(35px, auto)) minmax(60px, auto)`;

    // 1. Generate Headers
    gridContainer.appendChild(createEl('div', 'grid-header habit-name-header', 'Habit'));
    
    for (let i = startDay; i <= endDay; i++) {
        if (i <= currentDaysInMonth) {
            gridContainer.appendChild(createEl('div', 'grid-header', i));
        }
    }
    
    gridContainer.appendChild(createEl('div', 'grid-header', 'Progress'));

    // 2. Generate Rows
    currentHabits.forEach((habit, habitIndex) => {
        gridContainer.appendChild(createEl('div', 'habit-name', '🔹 ' + habit.name));

        // Generate checkboxes for the filtered range
        for (let i = startDay; i <= endDay; i++) {
            if (i > currentDaysInMonth) break;

            const dayIndex = i - 1; // Array is 0-indexed
            const isChecked = habit.checks[dayIndex];

            const cell = createEl('div', 'checkbox-cell');
            const checkbox = createEl('div', `custom-checkbox ${isChecked ? 'checked' : ''}`);
            
            checkbox.onclick = () => toggleHabit(habitIndex, dayIndex);
            
            cell.appendChild(checkbox);
            gridContainer.appendChild(cell);
        }

        // Calculate progress (Always based on FULL month for the % column)
        const totalChecked = habit.checks.filter(Boolean).length;
        const rowPercent = Math.round((totalChecked / currentDaysInMonth) * 100);
        gridContainer.appendChild(createEl('div', 'habit-progress-text', `${rowPercent}%`));
    });
}

function createEl(tag, className, text = '') {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
}

// ============ LOGIC & INTERACTION ============

function toggleHabit(habitIndex, dayIndex) {
    currentHabits[habitIndex].checks[dayIndex] = !currentHabits[habitIndex].checks[dayIndex];
    saveData();
    renderApp(); 
}

function addNewHabit() {
    const name = prompt("Enter new habit name:");
    if (name) {
        currentHabits.push({
            id: Date.now(),
            name: name,
            checks: Array(currentDaysInMonth).fill(false)
        });
        saveData();
        renderApp();
    }
}

// ============ CHARTING ============

function updateCharts() {
    // 1. Circular Chart
    const ctxCircle = document.getElementById('circularChart').getContext('2d');
    const totalPossible = currentHabits.length * currentDaysInMonth;
    const totalActual = currentHabits.reduce((sum, h) => sum + h.checks.filter(Boolean).length, 0);
    
    let totalPercent = totalPossible === 0 ? 0 : Math.round((totalActual / totalPossible) * 100);
    document.getElementById('totalProgressPercent').textContent = `${totalPercent}%`;

    const circleData = {
        labels: ['Done', 'Left'],
        datasets: [{
            data: [totalPercent, 100 - totalPercent],
            backgroundColor: ['#337ea9', '#262626'], 
            borderWidth: 0,
            cutout: '80%'
        }]
    };

    if (circularChartInstance) {
        circularChartInstance.data = circleData;
        circularChartInstance.update();
    } else {
        circularChartInstance = new Chart(ctxCircle, {
            type: 'doughnut',
            data: circleData,
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
        });
    }

    // 2. Line Chart
    const ctxLine = document.getElementById('lineChart').getContext('2d');
    const dailyData = [];
    const labels = [];

    for (let i = 0; i < currentDaysInMonth; i++) {
        labels.push(`${i + 1}`);
        if (currentHabits.length === 0) {
            dailyData.push(0); 
            continue;
        }
        let checksToday = 0;
        currentHabits.forEach(h => { if(h.checks[i]) checksToday++; });
        dailyData.push(Math.round((checksToday / currentHabits.length) * 100));
    }

    const lineData = {
        labels: labels,
        datasets: [{
            label: 'Daily %',
            data: dailyData,
            borderColor: '#337ea9',
            backgroundColor: '#337ea940',
            fill: true,
            tension: 0.3,
            pointRadius: 2
        }]
    };

    if (lineChartInstance) {
        lineChartInstance.data = lineData;
        lineChartInstance.update();
    } else {
        lineChartInstance = new Chart(ctxLine, {
            type: 'line',
            data: lineData,
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: { beginAtZero: true, max: 120, grid: { color: '#363636' } },
                    x: { grid: { display: false }, ticks: { color: '#a0a0a0', maxTicksLimit: 10 } }
                },
                plugins: { legend: { display: false } }
            }
        });
    }
}

function renderApp() {
    renderGrid();
    updateCharts();
}