/**
 * analytics.js
 * Chart.js visualization logic for Chetak EV Tracker.
 */

// Keep track of chart instances to prevent canvas reuse errors
let charts = {
    mileage: null,
    efficiency: null,
    cost: null
};

/**
 * Helper to get theme-aware colors
 * @param {boolean} isLight - Whether light theme is active
 * @returns {Object} Color codes for charts
 */
function getThemeColors(isLight) {
    return {
        text: isLight ? '#64748b' : '#8f9cae',
        grid: isLight ? 'rgba(0, 0, 0, 0.06)' : 'rgba(255, 255, 255, 0.08)',
        tooltipBg: isLight ? 'rgba(255, 255, 255, 0.95)' : 'rgba(18, 24, 36, 0.95)',
        tooltipBorder: isLight ? '#cbd5e1' : '#242f41',
        tooltipText: isLight ? '#0f172a' : '#ffffff',
        accent1: isLight ? '#10b981' : '#00e676', // Primary Electric Green
        accent1Rgb: isLight ? '16, 185, 129' : '0, 230, 118',
        accent2: isLight ? '#06b6d4' : '#00e5ff', // Secondary Electric Cyan
        accent2Rgb: isLight ? '6, 182, 212' : '0, 229, 255'
    };
}

/**
 * Destroy all existing charts
 */
export function destroyCharts() {
    Object.keys(charts).forEach(key => {
        if (charts[key]) {
            charts[key].destroy();
            charts[key] = null;
        }
    });
}

/**
 * Renders all dashboard and analytics charts.
 * @param {Array} calculatedRecords - Odometer-sorted records with computed stats
 * @param {Array} monthlyStats - Summarized monthly statistics
 * @param {boolean} isLightTheme - Current theme state
 */
export function renderCharts(calculatedRecords, monthlyStats, isLightTheme) {
    const colors = getThemeColors(isLightTheme);

    // Filter sessions that have calculations (index > 0 and distance calculated)
    const validSessions = calculatedRecords.filter(r => r.distance !== null && r.distance >= 0);

    if (validSessions.length === 0) {
        destroyCharts();
        return;
    }

    const labels = validSessions.map(r => {
        const d = new Date(r.date);
        return d.toLocaleDateString('default', { day: '2-digit', month: 'short' });
    });

    // 1. Mileage Trend Chart
    const ctxMileage = document.getElementById('mileageChart')?.getContext('2d');
    if (ctxMileage) {
        if (charts.mileage) charts.mileage.destroy();

        const mileageGradient = ctxMileage.createLinearGradient(0, 0, 0, 300);
        mileageGradient.addColorStop(0, `rgba(${colors.accent1Rgb}, 0.25)`);
        mileageGradient.addColorStop(1, `rgba(${colors.accent1Rgb}, 0)`);

        charts.mileage = new Chart(ctxMileage, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Distance Traveled (km)',
                    data: validSessions.map(r => r.distance),
                    borderColor: colors.accent1,
                    backgroundColor: mileageGradient,
                    borderWidth: 3,
                    fill: true,
                    tension: 0.35,
                    pointBackgroundColor: colors.accent1,
                    pointBorderColor: isLightTheme ? '#ffffff' : '#0a0e17',
                    pointBorderWidth: 2,
                    pointRadius: 4,
                    pointHoverRadius: 6
                }]
            },
            options: getCommonOptions('Distance Traveled (km)', colors, 'km')
        });
    }

    // 2. Battery Efficiency Chart
    const ctxEfficiency = document.getElementById('efficiencyChart')?.getContext('2d');
    if (ctxEfficiency) {
        if (charts.efficiency) charts.efficiency.destroy();

        // Get efficiency data (km per 1%)
        const efficiencyData = validSessions.map(r => r.efficiency !== null ? r.efficiency : 0);

        const efficiencyGradient = ctxEfficiency.createLinearGradient(0, 0, 0, 300);
        efficiencyGradient.addColorStop(0, `rgba(${colors.accent2Rgb}, 0.25)`);
        efficiencyGradient.addColorStop(1, `rgba(${colors.accent2Rgb}, 0)`);

        charts.efficiency = new Chart(ctxEfficiency, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Efficiency (km/% battery)',
                    data: efficiencyData,
                    borderColor: colors.accent2,
                    backgroundColor: efficiencyGradient,
                    borderWidth: 3,
                    fill: true,
                    tension: 0.35,
                    pointBackgroundColor: colors.accent2,
                    pointBorderColor: isLightTheme ? '#ffffff' : '#0a0e17',
                    pointBorderWidth: 2,
                    pointRadius: 4,
                    pointHoverRadius: 6
                }]
            },
            options: getCommonOptions('Battery Efficiency (km / 1% Charge)', colors, 'km/%')
        });
    }

    // 3. Charging Cost Chart (Monthly Performance)
    const ctxCost = document.getElementById('costChart')?.getContext('2d');
    if (ctxCost && monthlyStats.length > 0) {
        if (charts.cost) charts.cost.destroy();

        const costGradient = ctxCost.createLinearGradient(0, 0, 0, 300);
        costGradient.addColorStop(0, colors.accent1);
        costGradient.addColorStop(1, colors.accent2);

        charts.cost = new Chart(ctxCost, {
            type: 'bar',
            data: {
                labels: monthlyStats.map(m => m.monthLabel),
                datasets: [{
                    label: 'Monthly Charging Cost (₹)',
                    data: monthlyStats.map(m => m.cost),
                    backgroundColor: costGradient,
                    borderRadius: 6,
                    borderWidth: 0,
                    barPercentage: 0.5
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: colors.tooltipBg,
                        borderColor: colors.tooltipBorder,
                        borderWidth: 1,
                        titleColor: colors.text,
                        bodyColor: colors.tooltipText,
                        bodyFont: { family: 'Inter' },
                        titleFont: { family: 'Outfit', weight: 'bold' },
                        callbacks: {
                            label: function(context) {
                                return ` Cost: ₹${context.raw}`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: {
                            color: colors.text,
                            font: { family: 'Inter', size: 11 }
                        }
                    },
                    y: {
                        grid: { color: colors.grid },
                        ticks: {
                            color: colors.text,
                            font: { family: 'Inter', size: 11 },
                            callback: function(value) {
                                return '₹' + value;
                            }
                        }
                    }
                }
            }
        });
    }
}

/**
 * Returns common config parameters for line charts.
 */
function getCommonOptions(yLabel, colors, unit) {
    return {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false },
            tooltip: {
                backgroundColor: colors.tooltipBg,
                borderColor: colors.tooltipBorder,
                borderWidth: 1,
                titleColor: colors.text,
                bodyColor: colors.tooltipText,
                bodyFont: { family: 'Inter' },
                titleFont: { family: 'Outfit', weight: 'bold' },
                callbacks: {
                    label: function(context) {
                        return ` Value: ${context.raw} ${unit}`;
                    }
                }
            }
        },
        scales: {
            x: {
                grid: { display: false },
                ticks: {
                    color: colors.text,
                    font: { family: 'Inter', size: 11 }
                }
            },
            y: {
                grid: { color: colors.grid },
                ticks: {
                    color: colors.text,
                    font: { family: 'Inter', size: 11 },
                    callback: function(value) {
                        return value + ' ' + unit;
                    }
                }
            }
        }
    };
}
