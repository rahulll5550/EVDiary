/**
 * storage.js
 * LocalStorage manager and CSV/JSON backup exporter/importer.
 */

const STORAGE_KEYS = {
    RECORDS: 'chetak_ev_records',
    SETTINGS: 'chetak_ev_settings'
};

const DEFAULT_SETTINGS = {
    scooterModel: 'premium_old',
    serviceInterval: 12000,
    lastServiceOdometer: 0,
    customNominalRange: 90,
    electricityRate: 7.65,
    customBatteryCapacity: 3.5
};

/**
 * Loads all charging sessions from LocalStorage.
 * @returns {Array} List of charging sessions
 */
export function loadRecords() {
    try {
        const recordsRaw = localStorage.getItem(STORAGE_KEYS.RECORDS);
        if (!recordsRaw) return [];
        
        const records = JSON.parse(recordsRaw);
        return Array.isArray(records) ? records : [];
    } catch (e) {
        console.error('Failed to load records from LocalStorage:', e);
        return [];
    }
}

/**
 * Saves all charging sessions to LocalStorage.
 * @param {Array} records - List of charging sessions
 */
export function saveRecords(records) {
    try {
        localStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify(records));
        return true;
    } catch (e) {
        console.error('Failed to save records to LocalStorage:', e);
        return false;
    }
}

/**
 * Loads user settings from LocalStorage.
 * @returns {Object} Settings object
 */
export function loadSettings() {
    try {
        const settingsRaw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
        if (!settingsRaw) return { ...DEFAULT_SETTINGS };
        
        const settings = JSON.parse(settingsRaw);
        return { ...DEFAULT_SETTINGS, ...settings };
    } catch (e) {
        console.error('Failed to load settings from LocalStorage:', e);
        return { ...DEFAULT_SETTINGS };
    }
}

/**
 * Saves user settings to LocalStorage.
 * @param {Object} settings - Settings object
 */
export function saveSettings(settings) {
    try {
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
        return true;
    } catch (e) {
        console.error('Failed to save settings to LocalStorage:', e);
        return false;
    }
}

/**
 * Converts records to CSV string.
 * @param {Array} records - Records list
 * @returns {string} CSV text
 */
export function recordsToCSV(records) {
    const headers = ['Date', 'Odometer Reading (km)', 'Battery Before (%)', 'Battery After (%)', 'Electricity Rate (INR/unit)', 'Charging Cost (INR)', 'Notes'];
    
    const rows = records.map(r => {
        // Double quotes are escaped in CSV by doubling them
        const escapedNotes = (r.notes || '').replace(/"/g, '""');
        return [
            r.date,
            r.odometer,
            r.batteryBefore,
            r.batteryAfter,
            r.rate !== undefined ? r.rate : '',
            r.cost,
            `"${escapedNotes}"`
        ];
    });
    
    return [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
}

/**
 * Custom CSV parser that handles double quotes and internal commas.
 * @param {string} text - Raw CSV content
 * @returns {Array} Matrix of values
 */
export function parseCSV(text) {
    const lines = [];
    let row = [""];
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        const next = text[i+1];
        
        if (c === '"') {
            if (inQuotes && next === '"') {
                row[row.length - 1] += '"';
                i++; // Skip next quote
            } else {
                inQuotes = !inQuotes;
            }
        } else if (c === ',' && !inQuotes) {
            row.push('');
        } else if ((c === '\r' || c === '\n') && !inQuotes) {
            if (c === '\r' && next === '\n') {
                i++; // Skip newline of CRLF
            }
            lines.push(row);
            row = [''];
        } else {
            row[row.length - 1] += c;
        }
    }
    
    if (row.length > 1 || row[0] !== '') {
        lines.push(row);
    }
    
    return lines;
}

/**
 * Imports records from CSV text.
 * @param {string} csvText - Raw CSV text content
 * @returns {Array} Array of parsed records objects
 */
export function importRecordsFromCSV(csvText) {
    const rows = parseCSV(csvText.trim());
    if (rows.length < 2) {
        throw new Error('CSV file is empty or missing headers');
    }

    const headers = rows[0].map(h => h.trim().toLowerCase());
    
    // We expect headers to contain key terms
    const dateIdx = headers.findIndex(h => h.includes('date'));
    const odoIdx = headers.findIndex(h => h.includes('odometer') || h.includes('odo'));
    const beforeIdx = headers.findIndex(h => h.includes('before') || h.includes('prior'));
    const afterIdx = headers.findIndex(h => h.includes('after') || h.includes('post'));
    const rateIdx = headers.findIndex(h => h.includes('rate') || h.includes('unit'));
    const costIdx = headers.findIndex(h => h.includes('cost') || h.includes('price') || h.includes('inr'));
    const notesIdx = headers.findIndex(h => h.includes('notes') || h.includes('note') || h.includes('comment'));

    if (dateIdx === -1 || odoIdx === -1 || beforeIdx === -1 || afterIdx === -1 || costIdx === -1) {
        throw new Error('Invalid CSV format. Make sure column headers include: Date, Odometer, Battery Before, Battery After, Cost');
    }

    const importedRecords = [];

    for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        if (row.length < 5) continue; // skip incomplete rows

        const rawDate = row[dateIdx]?.trim();
        const rawOdo = row[odoIdx]?.trim();
        const rawBefore = row[beforeIdx]?.trim();
        const rawAfter = row[afterIdx]?.trim();
        const rawRate = rateIdx !== -1 ? row[rateIdx]?.trim() : '';
        const rawCost = row[costIdx]?.trim();
        const notes = notesIdx !== -1 ? row[notesIdx]?.trim() : '';

        // Validate types
        if (!rawDate || isNaN(Date.parse(rawDate))) {
            throw new Error(`Row ${i + 1}: Invalid Date value "${rawDate}"`);
        }
        
        const odometer = parseFloat(rawOdo);
        if (isNaN(odometer) || odometer < 0) {
            throw new Error(`Row ${i + 1}: Invalid Odometer reading "${rawOdo}"`);
        }

        const batteryBefore = parseInt(rawBefore, 10);
        if (isNaN(batteryBefore) || batteryBefore < 0 || batteryBefore > 100) {
            throw new Error(`Row ${i + 1}: Invalid Battery Before percentage "${rawBefore}". Must be 0-100.`);
        }

        const batteryAfter = parseInt(rawAfter, 10);
        if (isNaN(batteryAfter) || batteryAfter < 0 || batteryAfter > 100) {
            throw new Error(`Row ${i + 1}: Invalid Battery After percentage "${rawAfter}". Must be 0-100.`);
        }

        let rate = parseFloat(rawRate);
        if (isNaN(rate) || rate < 0) {
            rate = 7.65; // default fallback
        }

        const cost = parseFloat(rawCost);
        if (isNaN(cost) || cost < 0) {
            throw new Error(`Row ${i + 1}: Invalid Charging Cost value "${rawCost}"`);
        }

        // Generate clean ISO string date
        const formattedDate = new Date(rawDate).toISOString().split('T')[0];

        importedRecords.push({
            id: 'rec_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now(),
            date: formattedDate,
            odometer,
            batteryBefore,
            batteryAfter,
            rate,
            cost,
            notes: notes || ''
        });
    }

    return importedRecords;
}

/**
 * Downloads a text file (CSV/JSON) in the browser.
 * @param {string} content - File content
 * @param {string} filename - Filename
 * @param {string} contentType - MIME type
 */
export function downloadFile(content, filename, contentType) {
    const blob = new Blob([content], { type: contentType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}
