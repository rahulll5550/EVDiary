/**
 * app.js
 * Main Controller for the Chetak EV Tracker Web Application.
 */

import { 
    sortRecords, 
    calculateRecordStats, 
    calculateDashboardStats, 
    validateOdometer, 
    SCOOTER_MODELS 
} from './calculations.js';

import { 
    loadRecords, 
    saveRecords, 
    loadSettings, 
    saveSettings, 
    recordsToCSV, 
    importRecordsFromCSV, 
    downloadFile 
} from './storage.js';

import { 
    renderCharts, 
    destroyCharts 
} from './analytics.js';

// Application State
let state = {
    records: [],
    settings: {},
    currentView: 'dashboard'
};

// DOM Elements
const elements = {
    // Nav links
    navItems: document.querySelectorAll('.nav-item, .bottom-nav-item'),
    viewPanels: document.querySelectorAll('.view-panel'),
    viewTitle: document.getElementById('viewTitle'),
    viewSubtitle: document.getElementById('viewSubtitle'),
    
    // Quick Stats header
    quickOdometer: document.getElementById('quickOdometer'),
    quickHealth: document.getElementById('quickHealth'),
    
    // Theme toggle
    themeToggle: document.getElementById('themeToggle'),
    
    // Dashboard widgets
    statDistance: document.getElementById('statDistance'),
    statSessions: document.getElementById('statSessions'),
    statEfficiency: document.getElementById('statEfficiency'),
    statRangeEst: document.getElementById('statRangeEst'),
    statCost: document.getElementById('statCost'),
    statAvgCostPerKm: document.getElementById('statAvgCostPerKm'),
    
    // Service reminders
    serviceLastOdo: document.getElementById('serviceLastOdo'),
    serviceNextOdo: document.getElementById('serviceNextOdo'),
    servicePercent: document.getElementById('servicePercent'),
    serviceProgressBar: document.getElementById('serviceProgressBar'),
    serviceKmLeft: document.getElementById('serviceKmLeft'),
    serviceDueAlert: document.getElementById('serviceDueAlert'),
    serviceIntervalLabel: document.getElementById('serviceIntervalLabel'),
    
    // Battery Health widget
    batteryHealthFill: document.getElementById('batteryHealthFill'),
    batteryHealthValue: document.getElementById('batteryHealthValue'),
    
    // Log tables
    recentLogsTableBody: document.getElementById('recentLogsTableBody'),
    historyTableBody: document.getElementById('historyTableBody'),
    monthlyReportTableBody: document.getElementById('monthlyReportTableBody'),
    
    // Form views
    chargingEntryForm: document.getElementById('chargingEntryForm'),
    entryDate: document.getElementById('entryDate'),
    entryOdometer: document.getElementById('entryOdometer'),
    entryBatteryBefore: document.getElementById('entryBatteryBefore'),
    entryBatteryAfter: document.getElementById('entryBatteryAfter'),
    entryCost: document.getElementById('entryCost'),
    entryNotes: document.getElementById('entryNotes'),
    entryRate: document.getElementById('entryRate'),
    
    // History filters & actions
    historySearch: document.getElementById('historySearch'),
    historySort: document.getElementById('historySort'),
    historyEmptyState: document.getElementById('historyEmptyState'),
    btnExportCSV: document.getElementById('btnExportCSV'),
    
    // Analytics Empty State and Sections
    analyticsEmptyState: document.getElementById('analyticsEmptyState'),
    analyticsChartsGrid: document.getElementById('analyticsChartsGrid'),
    analyticsMonthlyReportCard: document.getElementById('analyticsMonthlyReportCard'),
    btnDownloadReport: document.getElementById('btnDownloadReport'),
    btnViewAllFromDash: document.getElementById('btnViewAllFromDash'),
    btnGoToLogFromAnalytics: document.getElementById('btnGoToLogFromAnalytics'),
    
    // Settings configuration
    scooterModel: document.getElementById('scooterModel'),
    customRangeGroup: document.getElementById('customRangeGroup'),
    customNominalRange: document.getElementById('customNominalRange'),
    settingsBatteryCapacity: document.getElementById('settingsBatteryCapacity'),
    settingsElectricityRate: document.getElementById('settingsElectricityRate'),
    settingsLastService: document.getElementById('settingsLastService'),
    settingsServiceInterval: document.getElementById('settingsServiceInterval'),
    btnSaveSettings: document.getElementById('btnSaveSettings'),
    
    // Backup management
    btnExportJSON: document.getElementById('btnExportJSON'),
    importJSONInput: document.getElementById('importJSONInput'),
    importCSVInput: document.getElementById('importCSVInput'),
    btnClearStorage: document.getElementById('btnClearStorage'),
    
    // Edit Entry Modal dialog
    editRecordModal: document.getElementById('editRecordModal'),
    editEntryForm: document.getElementById('editEntryForm'),
    editEntryId: document.getElementById('editEntryId'),
    editDate: document.getElementById('editDate'),
    editOdometer: document.getElementById('editOdometer'),
    editBatteryBefore: document.getElementById('editBatteryBefore'),
    editBatteryAfter: document.getElementById('editBatteryAfter'),
    editCost: document.getElementById('editCost'),
    editNotes: document.getElementById('editNotes'),
    editRate: document.getElementById('editRate'),
    entryCostEstimate: document.getElementById('entryCostEstimate'),
    editCostEstimate: document.getElementById('editCostEstimate'),
    btnEditModalClose: document.getElementById('btnEditModalClose'),
    btnEditModalCancel: document.getElementById('btnEditModalCancel'),
    
    // Toast notification container
    toastContainer: document.getElementById('toastContainer')
};

/**
 * Initializes the application.
 */
document.addEventListener('DOMContentLoaded', () => {
    // 1. Load data
    state.records = loadRecords();
    state.settings = loadSettings();
    
    // 2. Load and set system theme
    initTheme();
    
    // 3. Pre-fill configuration UI fields
    initSettingsForm();
    
    // 4. Set date form input defaults to today
    const today = new Date().toISOString().split('T')[0];
    elements.entryDate.value = today;
    elements.entryCost.dataset.isAutoFilled = 'true';
    elements.entryRate.value = state.settings.electricityRate || 7.65;
    
    // 5. Setup event bindings
    bindEvents();
    
    // 6. Perform calculation & render UI
    refreshAppUI();
    
    // 7. Register Service Worker for PWA
    registerServiceWorker();
});

/**
 * Loads cached theme preference or defaults to dark
 */
function initTheme() {
    const savedTheme = localStorage.getItem('chetak_theme') || 'dark';
    if (savedTheme === 'light') {
        document.body.classList.add('light-theme');
        elements.themeToggle.checked = false;
    } else {
        document.body.classList.remove('light-theme');
        elements.themeToggle.checked = true;
    }
}

/**
 * Pre-fills the settings screen options.
 */
function initSettingsForm() {
    elements.scooterModel.value = state.settings.scooterModel;
    elements.customNominalRange.value = state.settings.customNominalRange || 90;
    elements.settingsLastService.value = state.settings.lastServiceOdometer || 0;
    elements.settingsServiceInterval.value = state.settings.serviceInterval || 12000;
    elements.settingsElectricityRate.value = state.settings.electricityRate || 8.00;
    elements.settingsBatteryCapacity.value = state.settings.customBatteryCapacity || 3.5;
    
    toggleCustomRangeField();
}

function toggleCustomRangeField() {
    if (elements.scooterModel.value === 'custom') {
        elements.customRangeGroup.style.display = 'flex';
    } else {
        elements.customRangeGroup.style.display = 'none';
    }
}

/**
 * Binds DOM event listeners.
 */
function bindEvents() {
    // Theme toggle change
    elements.themeToggle.addEventListener('change', (e) => {
        const isDark = e.target.checked;
        if (isDark) {
            document.body.classList.remove('light-theme');
            localStorage.setItem('chetak_theme', 'dark');
            showToast('Switched to Dark Mode', 'info');
        } else {
            document.body.classList.add('light-theme');
            localStorage.setItem('chetak_theme', 'light');
            showToast('Switched to Light Mode', 'info');
        }
        // Force refresh charts using the updated colors
        triggerChartsRender();
    });

    // View navigation routing
    elements.navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            const targetView = item.getAttribute('data-view');
            switchView(targetView);
        });
    });

    // Dashboard View Buttons
    elements.btnViewAllFromDash.addEventListener('click', () => switchView('history'));

    // Analytics View Buttons
    elements.btnGoToLogFromAnalytics.addEventListener('click', () => switchView('log-charge'));

    // Log Charge Entry Form submission
    elements.chargingEntryForm.addEventListener('submit', handleAddEntry);

    // Auto cost estimation listeners
    const triggerCostCalcEntry = () => updateCostEstimate('entry');
    elements.entryBatteryBefore.addEventListener('input', triggerCostCalcEntry);
    elements.entryBatteryBefore.addEventListener('change', triggerCostCalcEntry);
    elements.entryBatteryBefore.addEventListener('keyup', triggerCostCalcEntry);
    
    elements.entryBatteryAfter.addEventListener('input', triggerCostCalcEntry);
    elements.entryBatteryAfter.addEventListener('change', triggerCostCalcEntry);
    elements.entryBatteryAfter.addEventListener('keyup', triggerCostCalcEntry);
    
    elements.entryRate.addEventListener('input', triggerCostCalcEntry);
    elements.entryRate.addEventListener('change', triggerCostCalcEntry);
    elements.entryRate.addEventListener('keyup', triggerCostCalcEntry);
    
    elements.entryCost.addEventListener('input', () => {
        elements.entryCost.dataset.isAutoFilled = 'false';
    });

    const triggerCostCalcEdit = () => updateCostEstimate('edit');
    elements.editBatteryBefore.addEventListener('input', triggerCostCalcEdit);
    elements.editBatteryBefore.addEventListener('change', triggerCostCalcEdit);
    elements.editBatteryBefore.addEventListener('keyup', triggerCostCalcEdit);
    
    elements.editBatteryAfter.addEventListener('input', triggerCostCalcEdit);
    elements.editBatteryAfter.addEventListener('change', triggerCostCalcEdit);
    elements.editBatteryAfter.addEventListener('keyup', triggerCostCalcEdit);
    
    elements.editRate.addEventListener('input', triggerCostCalcEdit);
    elements.editRate.addEventListener('change', triggerCostCalcEdit);
    elements.editRate.addEventListener('keyup', triggerCostCalcEdit);
    
    elements.editCost.addEventListener('input', () => {
        elements.editCost.dataset.isAutoFilled = 'false';
    });

    // Edit Log Entry Modal actions
    elements.btnEditModalClose.addEventListener('click', closeModal);
    elements.btnEditModalCancel.addEventListener('click', closeModal);
    elements.editEntryForm.addEventListener('submit', handleUpdateEntry);

    // History controls: search & sort
    elements.historySearch.addEventListener('input', () => renderHistoryView());
    elements.historySort.addEventListener('change', () => renderHistoryView());

    // Export CSV Actions
    elements.btnExportCSV.addEventListener('click', handleExportCSV);
    elements.btnDownloadReport.addEventListener('click', handleExportMonthlyReport);

    // Settings Configuration submission
    elements.btnSaveSettings.addEventListener('click', handleSaveSettings);
    elements.scooterModel.addEventListener('change', toggleCustomRangeField);

    // Backup Management actions
    elements.btnExportJSON.addEventListener('click', handleExportJSON);
    elements.importJSONInput.addEventListener('change', handleImportJSON);
    elements.importCSVInput.addEventListener('change', handleImportCSV);
    elements.btnClearStorage.addEventListener('click', handleClearStorage);
}

/**
 * Handles switching active screens.
 * @param {string} viewName - Name of view to display
 */
function switchView(viewName) {
    state.currentView = viewName;

    // Toggle nav active classes
    elements.navItems.forEach(item => {
        if (item.getAttribute('data-view') === viewName) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });

    // Toggle view visibility
    elements.viewPanels.forEach(panel => {
        if (panel.id === `${viewName}View`) {
            panel.classList.add('active');
        } else {
            panel.classList.remove('active');
        }
    });

    // Update headers
    updateHeaderTitles(viewName);

    // Trigger charts rendering when entering analytics
    if (viewName === 'analytics' || viewName === 'dashboard') {
        triggerChartsRender();
    }

    // Scroll to top
    document.querySelector('.main-content').scrollTop = 0;
}

/**
 * Sets titles and subtitles based on routing state.
 */
function updateHeaderTitles(viewName) {
    switch (viewName) {
        case 'dashboard':
            elements.viewTitle.innerText = 'Dashboard';
            elements.viewSubtitle.innerText = 'Welcome to your Chetak EV fleet dashboard';
            break;
        case 'log-charge':
            elements.viewTitle.innerText = 'Log Charging Session';
            elements.viewSubtitle.innerText = 'Enter your recent battery charging log details';
            break;
        case 'history':
            elements.viewTitle.innerText = 'Charging History';
            elements.viewSubtitle.innerText = 'Manage, edit, search, and export your recorded logs';
            break;
        case 'analytics':
            elements.viewTitle.innerText = 'Analytics & Trends';
            elements.viewSubtitle.innerText = 'Deep dive into mileage, efficiency, and cost charts';
            break;
        case 'settings':
            elements.viewTitle.innerText = 'System Settings';
            elements.viewSubtitle.innerText = 'Configure your EV specifications and data backups';
            break;
    }
}

/**
 * Computes calculations and refreshes all DOM views.
 */
function refreshAppUI() {
    const { sortedCalculated, stats } = getCalculatedData();

    // 1. Update Header Quick Info
    const latestOdometer = stats.serviceReminder.currentOdometer;
    elements.quickOdometer.innerText = `Odo: ${latestOdometer.toLocaleString()} km`;
    elements.quickHealth.innerText = `Health: ${stats.batteryHealth}%`;

    // 2. Render Panel Screens
    renderDashboardView(sortedCalculated, stats);
    renderHistoryView(sortedCalculated);
    renderAnalyticsView(sortedCalculated, stats);
}

/**
 * Utility to run calculations based on state records.
 */
function getCalculatedData() {
    const sortedRaw = sortRecords(state.records);
    const sortedCalculated = calculateRecordStats(sortedRaw);
    const stats = calculateDashboardStats(sortedCalculated, state.settings.scooterModel, state.settings);
    return { sortedCalculated, stats };
}

/**
 * Renders the dashboard screen components.
 */
function renderDashboardView(calculatedRecords, stats) {
    // Aggregate cards
    elements.statDistance.innerText = `${stats.totalDistance.toLocaleString()} km`;
    elements.statSessions.innerText = stats.totalSessions;
    
    // Average efficiency
    if (stats.avgEfficiency > 0) {
        elements.statEfficiency.innerHTML = `${stats.avgEfficiency} <span style="font-size: 1.25rem; font-weight:500;">km/%</span>`;
        // Estimated full range
        const estFullRange = Math.round(stats.avgEfficiency * 100);
        elements.statRangeEst.innerText = `Estimated full range: ${estFullRange} km`;
    } else {
        elements.statEfficiency.innerHTML = `0.00 <span style="font-size: 1.25rem; font-weight:500;">km/%</span>`;
        elements.statRangeEst.innerText = `Estimated full range: -- km`;
    }

    // Cost card
    elements.statCost.innerText = `₹${Math.round(stats.totalCost).toLocaleString()}`;
    elements.statAvgCostPerKm.innerText = `Avg: ₹${stats.avgCostPerKm.toFixed(2)}/km`;

    // Service reminder widget
    const serviceInfo = stats.serviceReminder;
    elements.serviceLastOdo.innerText = `Last: ${serviceInfo.lastServiceOdometer.toLocaleString()} km`;
    elements.serviceNextOdo.innerText = `Next: ${serviceInfo.nextServiceOdo.toLocaleString()} km`;
    elements.servicePercent.innerText = `${serviceInfo.serviceProgress}%`;
    elements.serviceProgressBar.style.width = `${serviceInfo.serviceProgress}%`;
    elements.serviceKmLeft.innerText = `Remaining: ${serviceInfo.kmToService.toLocaleString()} km`;
    elements.serviceIntervalLabel.innerText = `Interval: ${serviceInfo.serviceInterval.toLocaleString()} km`;

    // Color progress bar depending on urgency
    if (serviceInfo.serviceProgress >= 90 || serviceInfo.isDue) {
        elements.serviceProgressBar.style.background = 'var(--color-danger)';
        elements.servicePercent.style.color = 'var(--color-danger)';
        elements.serviceDueAlert.style.display = 'flex';
    } else if (serviceInfo.serviceProgress >= 75) {
        elements.serviceProgressBar.style.background = 'var(--color-warning)';
        elements.servicePercent.style.color = 'var(--color-warning)';
        elements.serviceDueAlert.style.display = 'none';
    } else {
        elements.serviceProgressBar.style.background = 'var(--gradient-accent)';
        elements.servicePercent.style.color = 'var(--color-primary)';
        elements.serviceDueAlert.style.display = 'none';
    }

    // Battery health indicator
    const health = stats.batteryHealth;
    elements.batteryHealthValue.innerText = `${health}%`;
    elements.batteryHealthFill.style.width = `${health}%`;

    // Set indicator color thresholds
    if (health >= 90) {
        elements.batteryHealthFill.className = 'battery-level-fill'; // emerald
    } else if (health >= 80) {
        elements.batteryHealthFill.className = 'battery-level-fill warning'; // yellow/orange
    } else {
        elements.batteryHealthFill.className = 'battery-level-fill danger'; // red
    }

    // Recent activity logs (Max 5 entries, newest first)
    const recentRecords = [...calculatedRecords].reverse().slice(0, 5);
    elements.recentLogsTableBody.innerHTML = '';

    if (recentRecords.length === 0) {
        elements.recentLogsTableBody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; color: var(--text-muted); padding: 2rem;">
                    No charging logs available. Add some to get started!
                </td>
            </tr>
        `;
        return;
    }

    recentRecords.forEach(r => {
        const dateStr = new Date(r.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
        const distanceStr = r.distance !== null ? `+${r.distance} km` : '-';
        const batteryAdded = r.batteryUsed !== null ? `${r.batteryBefore}% → ${r.batteryAfter}%` : `${r.batteryBefore}% → ${r.batteryAfter}%`;
        const efficiencyStr = r.efficiency !== null ? `${r.efficiency} km/%` : '-';
        
        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>${dateStr}</strong></td>
            <td>${r.odometer.toLocaleString()} km</td>
            <td><span style="color: var(--color-primary); font-weight:500;">${distanceStr}</span></td>
            <td>${batteryAdded}</td>
            <td>₹${r.cost}</td>
            <td>${efficiencyStr}</td>
        `;
        elements.recentLogsTableBody.appendChild(row);
    });
}

/**
 * Renders the full history tab with editing hooks.
 * @param {Array} [preCalculatedRecords] - Option to pass pre-calculated list
 */
function renderHistoryView(preCalculatedRecords = null) {
    const calculated = preCalculatedRecords || getCalculatedData().sortedCalculated;
    
    // Sort selection
    const sortVal = elements.historySort.value;
    let recordsList = [...calculated];

    if (sortVal === 'date_desc') {
        recordsList.reverse(); // Default sorted asc, reverse for desc
    } else if (sortVal === 'date_asc') {
        // Keep asc
    } else if (sortVal === 'odo_desc') {
        recordsList.sort((a, b) => b.odometer - a.odometer);
    } else if (sortVal === 'odo_asc') {
        recordsList.sort((a, b) => a.odometer - b.odometer);
    }

    // Search query filter
    const query = elements.historySearch.value.trim().toLowerCase();
    if (query !== '') {
        recordsList = recordsList.filter(r => 
            r.date.includes(query) || 
            (r.notes && r.notes.toLowerCase().includes(query)) ||
            r.odometer.toString().includes(query)
        );
    }

    // Output DOM
    elements.historyTableBody.innerHTML = '';
    
    if (recordsList.length === 0) {
        elements.historyEmptyState.style.display = 'flex';
        return;
    } else {
        elements.historyEmptyState.style.display = 'none';
    }

    recordsList.forEach(r => {
        const dateStr = new Date(r.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
        const distanceStr = r.distance !== null ? `+${r.distance} km` : '-';
        
        const chargeSpan = `${r.batteryBefore}% → ${r.batteryAfter}%`;
        const chargeDelta = r.batteryAfter - r.batteryBefore;
        const chargeDeltaStr = `<span style="font-size:0.75rem; color:var(--text-secondary);">(${chargeDelta >= 0 ? '+' : ''}${chargeDelta}%)</span>`;

        const costStr = `₹${r.cost}`;
        const costPerKmStr = r.costPerKm !== null ? `₹${r.costPerKm.toFixed(2)}/km` : '-';
        
        // Efficiency badge
        let efficiencyCell = '-';
        if (r.efficiency !== null) {
            let badgeClass = 'badge-info';
            if (r.efficiency >= 1.05) badgeClass = 'badge-success'; // > 105km range
            else if (r.efficiency >= 0.90) badgeClass = 'badge-info';    // 90-105km range
            else if (r.efficiency >= 0.75) badgeClass = 'badge-warning'; // 75-90km range
            else badgeClass = 'badge-danger'; // < 75km range
            
            efficiencyCell = `<span class="badge ${badgeClass}">${r.efficiency} km/%</span>`;
        }

        const notesSnippet = r.notes ? (r.notes.length > 25 ? r.notes.substr(0, 25) + '...' : r.notes) : '';
        const notesTitle = r.notes ? r.notes.replace(/"/g, '&quot;') : '';

        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>${dateStr}</strong></td>
            <td>${r.odometer.toLocaleString()} km</td>
            <td><span style="color:var(--color-primary); font-weight:500;">${distanceStr}</span></td>
            <td>${chargeSpan} ${chargeDeltaStr}</td>
            <td>${costStr}</td>
            <td style="color: var(--text-secondary);">${costPerKmStr}</td>
            <td>${efficiencyCell}</td>
            <td><span title="${notesTitle}" style="cursor:help; font-size:0.85rem; color:var(--text-secondary);">${notesSnippet}</span></td>
            <td style="text-align: right;">
                <div class="action-buttons" style="justify-content: flex-end;">
                    <button class="action-btn edit-btn" data-id="${r.id}" title="Edit Record"><i class="fa-solid fa-pen-to-square"></i></button>
                    <button class="action-btn delete-btn" data-id="${r.id}" title="Delete Record"><i class="fa-solid fa-trash-can"></i></button>
                </div>
            </td>
        `;
        
        // Bind button events inside the row
        row.querySelector('.edit-btn').addEventListener('click', () => openEditModal(r.id));
        row.querySelector('.delete-btn').addEventListener('click', () => handleDeleteEntry(r.id));

        elements.historyTableBody.appendChild(row);
    });
}

/**
 * Renders the analytics view details.
 */
function renderAnalyticsView(calculatedRecords, stats) {
    if (calculatedRecords.length < 2) {
        elements.analyticsEmptyState.style.display = 'flex';
        elements.analyticsChartsGrid.style.display = 'none';
        elements.analyticsMonthlyReportCard.style.display = 'none';
        return;
    }

    elements.analyticsEmptyState.style.display = 'none';
    elements.analyticsChartsGrid.style.display = 'grid';
    elements.analyticsMonthlyReportCard.style.display = 'block';

    // Populate monthly summary reports
    elements.monthlyReportTableBody.innerHTML = '';
    const reports = [...stats.monthlyStats].reverse(); // newest month first
    
    reports.forEach(m => {
        const efficiencyStr = m.avgEfficiency > 0 ? `${m.avgEfficiency} km/%` : '-';
        const costPerKmStr = m.distance > 0 ? `₹${m.costPerKm.toFixed(2)}/km` : '-';
        const distStr = m.distance > 0 ? `${m.distance.toLocaleString()} km` : '-';

        const row = document.createElement('tr');
        row.innerHTML = `
            <td><strong>${m.monthLabel}</strong></td>
            <td>${m.sessions}</td>
            <td>${distStr}</td>
            <td>₹${m.cost.toLocaleString()}</td>
            <td><span style="font-weight: 500;">${efficiencyStr}</span></td>
            <td>${costPerKmStr}</td>
        `;
        elements.monthlyReportTableBody.appendChild(row);
    });
}

/**
 * Triggers rendering of line/bar charts.
 */
function triggerChartsRender() {
    const isLight = document.body.classList.contains('light-theme');
    const { sortedCalculated, stats } = getCalculatedData();
    renderCharts(sortedCalculated, stats.monthlyStats, isLight);
}

/**
 * Adds a new charging log.
 */
function handleAddEntry(e) {
    e.preventDefault();

    const dateVal = elements.entryDate.value;
    const odoVal = parseFloat(elements.entryOdometer.value);
    const beforeVal = parseInt(elements.entryBatteryBefore.value, 10);
    const afterVal = parseInt(elements.entryBatteryAfter.value, 10);
    const rateVal = parseFloat(elements.entryRate.value) || 0;
    const costVal = parseFloat(elements.entryCost.value);
    const notesVal = elements.entryNotes.value.trim();

    // Validations
    if (beforeVal >= afterVal) {
        showToast('Battery percentage after charging must be higher than before charging.', 'error');
        return;
    }

    const newRecord = {
        id: 'rec_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now(),
        date: dateVal,
        odometer: odoVal,
        batteryBefore: beforeVal,
        batteryAfter: afterVal,
        rate: rateVal,
        cost: costVal,
        notes: notesVal
    };

    // Validate odometer monotonic increase
    const odoCheck = validateOdometer(state.records, newRecord);
    if (!odoCheck.isValid) {
        showToast(odoCheck.message, 'error');
        return;
    }

    // Save and update state
    state.records.push(newRecord);
    saveRecords(state.records);

    // Reset Form
    elements.chargingEntryForm.reset();
    const today = new Date().toISOString().split('T')[0];
    elements.entryDate.value = today;
    elements.entryCostEstimate.innerText = '';
    elements.entryCost.dataset.isAutoFilled = 'true';
    elements.entryRate.value = state.settings.electricityRate || 7.65;

    showToast('Charging record successfully saved!', 'success');
    
    // Refresh and redirect
    refreshAppUI();
    switchView('dashboard');
}

/**
 * Opens modal window for editing record parameters.
 */
function openEditModal(recordId) {
    const record = state.records.find(r => r.id === recordId);
    if (!record) return;

    elements.editEntryId.value = record.id;
    elements.editDate.value = record.date;
    elements.editOdometer.value = record.odometer;
    elements.editBatteryBefore.value = record.batteryBefore;
    elements.editBatteryAfter.value = record.batteryAfter;
    elements.editRate.value = record.rate !== undefined ? record.rate : (state.settings.electricityRate || 7.65);
    elements.editCost.value = record.cost;
    elements.editCost.dataset.isAutoFilled = 'false';
    elements.editNotes.value = record.notes || '';

    // Calculate initial estimate label
    updateCostEstimate('edit');

    elements.editRecordModal.classList.add('active');
}

function closeModal() {
    elements.editRecordModal.classList.remove('active');
}

/**
 * Updates an edited record.
 */
function handleUpdateEntry(e) {
    e.preventDefault();

    const id = elements.editEntryId.value;
    const dateVal = elements.editDate.value;
    const odoVal = parseFloat(elements.editOdometer.value);
    const beforeVal = parseInt(elements.editBatteryBefore.value, 10);
    const afterVal = parseInt(elements.editBatteryAfter.value, 10);
    const rateVal = parseFloat(elements.editRate.value) || 0;
    const costVal = parseFloat(elements.editCost.value);
    const notesVal = elements.editNotes.value.trim();

    if (beforeVal >= afterVal) {
        showToast('Battery percentage after charging must be higher than before charging.', 'error');
        return;
    }

    const updatedRecord = {
        id,
        date: dateVal,
        odometer: odoVal,
        batteryBefore: beforeVal,
        batteryAfter: afterVal,
        rate: rateVal,
        cost: costVal,
        notes: notesVal
    };

    // Validate odometer monotonicity (ignoring our current edited record)
    const odoCheck = validateOdometer(state.records, updatedRecord, id);
    if (!odoCheck.isValid) {
        showToast(odoCheck.message, 'error');
        return;
    }

    // Swap updated record inside array
    state.records = state.records.map(r => r.id === id ? updatedRecord : r);
    saveRecords(state.records);

    closeModal();
    showToast('Record updated successfully', 'success');
    
    refreshAppUI();
}

/**
 * Deletes a record by ID.
 */
function handleDeleteEntry(recordId) {
    if (confirm('Are you sure you want to delete this charging session log? This cannot be undone.')) {
        state.records = state.records.filter(r => r.id !== recordId);
        saveRecords(state.records);
        showToast('Charging log deleted', 'warning');
        refreshAppUI();
    }
}

/**
 * Saves profile configuration settings.
 */
function handleSaveSettings() {
    const model = elements.scooterModel.value;
    const customRange = parseInt(elements.customNominalRange.value, 10);
    const lastService = parseFloat(elements.settingsLastService.value);
    const interval = parseFloat(elements.settingsServiceInterval.value);
    const rate = parseFloat(elements.settingsElectricityRate.value);
    const capacity = parseFloat(elements.settingsBatteryCapacity.value);

    state.settings = {
        scooterModel: model,
        customNominalRange: model === 'custom' ? customRange : undefined,
        lastServiceOdometer: isNaN(lastService) ? 0 : lastService,
        serviceInterval: isNaN(interval) ? 12000 : interval,
        electricityRate: isNaN(rate) ? 8.00 : rate,
        customBatteryCapacity: isNaN(capacity) ? 3.5 : capacity
    };

    saveSettings(state.settings);
    showToast('Settings configuration saved!', 'success');
    
    refreshAppUI();
    switchView('dashboard');
}

/**
 * CSV and file management routines.
 */
function handleExportCSV() {
    if (state.records.length === 0) {
        showToast('No records available to export', 'error');
        return;
    }
    const csvContent = recordsToCSV(sortRecords(state.records));
    const dateStr = new Date().toISOString().split('T')[0];
    downloadFile(csvContent, `chetak_ev_charging_data_${dateStr}.csv`, 'text/csv');
    showToast('Exported charging history successfully', 'success');
}

function handleExportMonthlyReport() {
    const { stats } = getCalculatedData();
    if (stats.monthlyStats.length === 0) {
        showToast('No stats report available', 'error');
        return;
    }

    const headers = ['Month', 'Charges Count', 'Distance Traveled (km)', 'Cost (INR)', 'Avg Efficiency (km/%)', 'Cost Per km (INR/km)'];
    const rows = stats.monthlyStats.map(m => [
        m.monthLabel,
        m.sessions,
        m.distance,
        m.cost,
        m.avgEfficiency,
        m.costPerKm
    ]);
    
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const dateStr = new Date().toISOString().split('T')[0];
    downloadFile(csvContent, `chetak_ev_monthly_performance_${dateStr}.csv`, 'text/csv');
    showToast('Monthly performance report downloaded', 'success');
}

/**
 * Export full JSON data backup file
 */
function handleExportJSON() {
    if (state.records.length === 0) {
        showToast('No records available to backup', 'error');
        return;
    }
    const backupObj = {
        app: 'Chetak EV Tracker',
        version: '1.0',
        timestamp: new Date().toISOString(),
        settings: state.settings,
        records: state.records
    };
    const jsonStr = JSON.stringify(backupObj, null, 2);
    const dateStr = new Date().toISOString().split('T')[0];
    downloadFile(jsonStr, `chetak_ev_backup_${dateStr}.json`, 'application/json');
    showToast('Backup JSON configuration exported', 'success');
}

/**
 * Restore from JSON backup file
 */
function handleImportJSON(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(evt) {
        try {
            const data = JSON.parse(evt.target.result);
            if (!data.records || !Array.isArray(data.records)) {
                throw new Error('Missing records array structure.');
            }
            
            if (confirm(`Restore complete. This will merge/replace your local data with ${data.records.length} records. Continue?`)) {
                state.records = data.records;
                saveRecords(state.records);
                
                if (data.settings) {
                    state.settings = data.settings;
                    saveSettings(state.settings);
                    initSettingsForm();
                }

                showToast('Database restore completed successfully!', 'success');
                refreshAppUI();
                switchView('dashboard');
            }
        } catch (err) {
            showToast('JSON restore failed. Make sure file format is correct.', 'error');
            console.error(err);
        }
        elements.importJSONInput.value = ''; // clear selector
    };
    reader.readAsText(file);
}

/**
 * Parse and merge CSV input logs
 */
function handleImportCSV(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(evt) {
        try {
            const imported = importRecordsFromCSV(evt.target.result);
            if (imported.length === 0) {
                showToast('No valid records found in CSV file.', 'error');
                return;
            }

            if (confirm(`Do you want to import and add ${imported.length} records to your charging history?`)) {
                // Merge and validate odometer monotonicity on all records
                const combined = [...state.records, ...imported];
                const sorted = sortRecords(combined);
                
                // Check if sorting creates odometer monotonicity issues
                let isValid = true;
                let errorMsg = '';
                for (let i = 1; i < sorted.length; i++) {
                    if (sorted[i].odometer < sorted[i-1].odometer) {
                        isValid = false;
                        errorMsg = `Monotonicity failed: Odometer on ${sorted[i].date} (${sorted[i].odometer} km) is lower than on ${sorted[i-1].date} (${sorted[i-1].odometer} km).`;
                        break;
                    }
                }

                if (!isValid) {
                    showToast(`CSV import rejected. ${errorMsg}`, 'error');
                } else {
                    state.records = combined;
                    saveRecords(state.records);
                    showToast(`Imported ${imported.length} records successfully!`, 'success');
                    refreshAppUI();
                    switchView('dashboard');
                }
            }
        } catch (err) {
            showToast(`CSV Import Error: ${err.message}`, 'error');
            console.error(err);
        }
        elements.importCSVInput.value = ''; // clear selector
    };
    reader.readAsText(file);
}

/**
 * Erase entire LocalStorage records.
 */
function handleClearStorage() {
    if (confirm('CRITICAL WARNING: This will permanently delete ALL your recorded charging sessions. Make sure you have exported a CSV/JSON file. Do you want to continue?')) {
        state.records = [];
        saveRecords([]);
        
        // Reset widgets and visuals
        destroyCharts();
        refreshAppUI();
        showToast('All local logs erased.', 'error');
        switchView('dashboard');
    }
}

/**
 * Displays user notification alerts.
 */
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let icon = '<i class="fa-solid fa-circle-check"></i>';
    if (type === 'error') icon = '<i class="fa-solid fa-circle-exclamation"></i>';
    if (type === 'warning') icon = '<i class="fa-solid fa-triangle-exclamation"></i>';
    if (type === 'info') icon = '<i class="fa-solid fa-circle-info"></i>';

    toast.innerHTML = `
        ${icon}
        <div class="toast-message">${message}</div>
        <button class="toast-close">&times;</button>
    `;

    elements.toastContainer.appendChild(toast);

    // Bind close click
    toast.querySelector('.toast-close').addEventListener('click', () => {
        toast.remove();
    });

    // Auto remove after 4.5 seconds
    setTimeout(() => {
        if (toast.parentElement) {
            toast.style.animation = 'slideInRight 0.3s ease reverse forwards';
            setTimeout(() => toast.remove(), 300);
        }
    }, 4500);
}

/**
 * Registers offline service worker
 */
function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('sw.js')
                .then(reg => {
                    console.log('ServiceWorker registration successful, scope: ', reg.scope);
                })
                .catch(err => {
                    console.warn('ServiceWorker registration failed: ', err);
                });
        });
    }
}

/**
 * Calculates dynamic estimated cost based on battery charge delta and rate settings.
 */
function updateCostEstimate(prefix) {
    const beforeEl = elements[`${prefix}BatteryBefore`];
    const afterEl = elements[`${prefix}BatteryAfter`];
    const costEl = elements[`${prefix}Cost`];
    const estimateEl = document.getElementById(`${prefix}CostEstimate`);

    if (!beforeEl || !afterEl || !costEl || !estimateEl) return;

    const beforeVal = parseInt(beforeEl.value, 10);
    const afterVal = parseInt(afterEl.value, 10);
    
    if (isNaN(beforeVal) || isNaN(afterVal) || beforeVal >= afterVal || beforeVal < 0 || afterVal > 100) {
        estimateEl.innerText = '';
        return;
    }

    // Determine target scooter capacity
    let capacity = 3.5;
    const currentModel = state.settings.scooterModel || 'premium_old';
    if (currentModel === 'custom') {
        capacity = state.settings.customBatteryCapacity || 3.5;
    } else if (SCOOTER_MODELS[currentModel]) {
        capacity = SCOOTER_MODELS[currentModel].capacity;
    }

    const rate = parseFloat(elements[`${prefix}Rate`].value) || 0;
    const deltaPercent = afterVal - beforeVal;
    
    // Formula: (capacity * chargeDelta / 100) * rate
    const estimatedCost = parseFloat(((capacity * deltaPercent) / 100 * rate).toFixed(2));
    
    estimateEl.innerText = `(Est: ₹${estimatedCost})`;

    // Pre-fill the input box automatically unless the user manually overwrote it
    if (costEl.value === '' || costEl.dataset.isAutoFilled === 'true' || isNaN(parseFloat(costEl.value))) {
        costEl.value = estimatedCost;
        costEl.dataset.isAutoFilled = 'true';
    }
}
