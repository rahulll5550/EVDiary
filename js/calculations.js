/**
 * calculations.js
 * Business logic and statistics computations for Chetak EV Tracker.
 */

// Scooter Model Specifications
export const SCOOTER_MODELS = {
    premium_old: { name: 'Chetak Premium (Pre-2024)', nominalRange: 90, capacity: 2.9 }, // 90 km real world (2.9 kWh)
    urbane_2024: { name: 'Chetak Urbane (2024)', nominalRange: 95, capacity: 2.9 },      // 95 km real world (2.9 kWh)
    premium_2024: { name: 'Chetak Premium (2024 TecPac)', nominalRange: 105, capacity: 3.2 }, // 105 km real world (3.2 kWh)
    custom: { name: 'Custom / Other EV', nominalRange: 100, capacity: 3.5 }
};

/**
 * Sort records chronologically (by Date first, then Odometer).
 * @param {Array} records - Array of raw charging sessions
 * @returns {Array} Sorted copy of records
 */
export function sortRecords(records) {
    return [...records].sort((a, b) => {
        const dateA = new Date(a.date);
        const dateB = new Date(b.date);
        if (dateA.getTime() !== dateB.getTime()) {
            return dateA - dateB;
        }
        return a.odometer - b.odometer;
    });
}

/**
 * Validates whether a new or edited record respects odometer monotonicity.
 * @param {Array} records - All existing records
 * @param {Object} newRecord - Record to validate
 * @param {string} [editId] - ID of record being edited (to exclude it from validation)
 * @returns {Object} { isValid: boolean, message: string }
 */
export function validateOdometer(records, newRecord, editId = null) {
    const tempRecords = records.filter(r => r.id !== editId);
    
    // Sort chronological first
    const sorted = sortRecords([...tempRecords, newRecord]);
    
    // Check if the odometer increases strictly with time
    for (let i = 1; i < sorted.length; i++) {
        if (sorted[i].odometer < sorted[i-1].odometer) {
            return {
                isValid: false,
                message: `Odometer reading anomaly: Odometer on ${sorted[i].date} (${sorted[i].odometer} km) is lower than on ${sorted[i-1].date} (${sorted[i-1].odometer} km). Readings must increase over time.`
            };
        }
    }
    return { isValid: true, message: '' };
}

/**
 * Calculate per-session stats on sorted records.
 * @param {Array} sortedRecords - Chronologically sorted charging sessions
 * @returns {Array} Records with calculated properties
 */
export function calculateRecordStats(sortedRecords) {
    return sortedRecords.map((record, index) => {
        const calculated = { ...record };
        
        if (index === 0) {
            calculated.distance = null;
            calculated.batteryUsed = null;
            calculated.efficiency = null; // km per 1%
            calculated.costPerKm = null;
        } else {
            const prev = sortedRecords[index - 1];
            
            // Distance traveled since last recorded charge
            calculated.distance = record.odometer - prev.odometer;
            
            // Battery % consumed to travel that distance
            // (Previous after-charge % minus current before-charge %)
            calculated.batteryUsed = prev.batteryAfter - record.batteryBefore;
            
            // Efficiency calculation (km per 1% battery SOC)
            if (calculated.batteryUsed > 0 && calculated.distance >= 0) {
                calculated.efficiency = parseFloat((calculated.distance / calculated.batteryUsed).toFixed(3));
            } else {
                calculated.efficiency = null;
            }
            
            // Cost per kilometer (Current session's cost / distance traveled)
            if (calculated.distance > 0 && record.cost >= 0) {
                calculated.costPerKm = parseFloat((record.cost / calculated.distance).toFixed(2));
            } else {
                calculated.costPerKm = null;
            }
        }
        
        return calculated;
    });
}

/**
 * Calculates dashboard statistics.
 * @param {Array} calculatedRecords - Output of calculateRecordStats
 * @param {string} scooterModelKey - Key for SCOOTER_MODELS
 * @param {Object} userSettings - User custom settings
 * @returns {Object} Dashboard aggregate statistics
 */
export function calculateDashboardStats(calculatedRecords, scooterModelKey = 'premium_old', userSettings = {}) {
    const model = SCOOTER_MODELS[scooterModelKey] || SCOOTER_MODELS.premium_old;
    const nominalRange = userSettings.customNominalRange || model.nominalRange;
    const nominalEfficiency = nominalRange / 100; // nominal km per 1%

    const totalSessions = calculatedRecords.length;
    
    let totalDistance = 0;
    let totalCost = 0;
    
    // Accumulate total cost from all entries
    calculatedRecords.forEach(r => {
        totalCost += parseFloat(r.cost) || 0;
    });

    // Distance spans from first odometer reading to last odometer reading
    if (totalSessions > 1) {
        totalDistance = calculatedRecords[totalSessions - 1].odometer - calculatedRecords[0].odometer;
    }

    // Efficiency calculations
    let sumDistanceForEfficiency = 0;
    let sumBatteryUsedForEfficiency = 0;
    let bestEfficiency = 0;
    let validEfficiencySessionsCount = 0;

    calculatedRecords.forEach(r => {
        if (r.distance !== null && r.batteryUsed !== null && r.batteryUsed > 0) {
            sumDistanceForEfficiency += r.distance;
            sumBatteryUsedForEfficiency += r.batteryUsed;
            
            if (r.efficiency !== null) {
                validEfficiencySessionsCount++;
                if (r.efficiency > bestEfficiency) {
                    bestEfficiency = r.efficiency;
                }
            }
        }
    });

    // Average efficiency: total distance over total battery consumed (weighted)
    let avgEfficiency = 0;
    if (sumBatteryUsedForEfficiency > 0) {
        avgEfficiency = parseFloat((sumDistanceForEfficiency / sumBatteryUsedForEfficiency).toFixed(3));
    }

    // Cost calculations
    let sumDistanceForCost = 0;
    let sumCostForDistance = 0;
    calculatedRecords.forEach(r => {
        if (r.distance !== null && r.distance > 0) {
            sumDistanceForCost += r.distance;
            sumCostForDistance += parseFloat(r.cost) || 0;
        }
    });

    let avgCostPerKm = 0;
    if (sumDistanceForCost > 0) {
        avgCostPerKm = parseFloat((sumCostForDistance / sumDistanceForCost).toFixed(2));
    }

    // Battery Health Estimation
    // Compare average efficiency to scooter model nominal efficiency.
    // Nominally brand new scooter gets average efficiency. 
    // We restrict battery health values to a realistic bounds [50%, 100%].
    let batteryHealth = 100;
    if (avgEfficiency > 0) {
        const healthPercent = (avgEfficiency / nominalEfficiency) * 100;
        batteryHealth = Math.min(100, Math.max(50, Math.round(healthPercent)));
    } else {
        batteryHealth = 100; // default if not enough data
    }

    // Monthly aggregates
    const monthlyData = {};
    calculatedRecords.forEach(r => {
        if (!r.date) return;
        const dateObj = new Date(r.date);
        const yearMonth = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}`;
        
        if (!monthlyData[yearMonth]) {
            monthlyData[yearMonth] = {
                monthLabel: dateObj.toLocaleDateString('default', { month: 'short', year: 'numeric' }),
                sessions: 0,
                cost: 0,
                distance: 0,
                batteryUsed: 0
            };
        }
        
        const m = monthlyData[yearMonth];
        m.sessions++;
        m.cost += parseFloat(r.cost) || 0;
        
        if (r.distance !== null) {
            m.distance += r.distance;
        }
        if (r.batteryUsed !== null && r.batteryUsed > 0) {
            m.batteryUsed += r.batteryUsed;
        }
    });

    const monthlyStats = Object.keys(monthlyData).sort().map(key => {
        const m = monthlyData[key];
        const monthlyAvgEfficiency = m.batteryUsed > 0 ? parseFloat((m.distance / m.batteryUsed).toFixed(3)) : 0;
        return {
            key,
            monthLabel: m.monthLabel,
            sessions: m.sessions,
            cost: parseFloat(m.cost.toFixed(2)),
            distance: m.distance,
            avgEfficiency: monthlyAvgEfficiency,
            costPerKm: m.distance > 0 ? parseFloat((m.cost / m.distance).toFixed(2)) : 0
        };
    });

    // Service Reminders
    const lastServiceOdometer = userSettings.lastServiceOdometer || 0;
    const serviceInterval = userSettings.serviceInterval || 12000;
    const currentOdometer = totalSessions > 0 ? calculatedRecords[totalSessions - 1].odometer : 0;
    
    // Next service is due at
    const nextServiceOdo = lastServiceOdometer + serviceInterval;
    const kmToService = nextServiceOdo - currentOdometer;
    
    // Percentage towards service
    let serviceProgress = 0;
    if (currentOdometer > lastServiceOdometer) {
        serviceProgress = Math.min(100, Math.round(((currentOdometer - lastServiceOdometer) / serviceInterval) * 100));
    }

    return {
        totalDistance,
        totalSessions,
        avgEfficiency,         // km per 1%
        bestEfficiency,        // km per 1%
        totalCost,
        avgCostPerKm,
        batteryHealth,
        monthlyStats,
        serviceReminder: {
            currentOdometer,
            lastServiceOdometer,
            serviceInterval,
            nextServiceOdo,
            kmToService: Math.max(0, kmToService),
            serviceProgress,
            isDue: kmToService <= 500 // Alert when within 500km of service
        }
    };
}
