// Konami / PESDB Progression and Overall Rating Calculation Engine

const POSITION_LIST = ['GK', 'CB', 'LB', 'RB', 'DMF', 'CMF', 'LMF', 'RMF', 'AMF', 'LWF', 'RWF', 'SS', 'CF'];

const POSITION_MAP = {
    'GK': 0, 'CB': 1, 'LB': 2, 'RB': 3, 'DMF': 4,
    'CMF': 5, 'LMF': 6, 'RMF': 7, 'AMF': 8, 'LWF': 9,
    'RWF': 10, 'SS': 11, 'CF': 12
};

const POSITION_WEIGHTS = {
    height: [186, 136, 49, 49, 61, 37, 12, 12, 37, 49, 49, 62, 99],
    offensive_awareness: [0, 14, 61, 61, 61, 98, 98, 98, 171, 159, 159, 173, 210],
    ball_control: [13, 27, 86, 86, 122, 171, 171, 171, 196, 159, 159, 210, 123],
    dribbling: [0, 14, 61, 61, 37, 98, 122, 110, 122, 159, 159, 123, 62],
    tight_possession: [0, 0, 37, 37, 24, 49, 61, 73, 73, 86, 86, 86, 37],
    low_pass: [27, 41, 61, 61, 122, 208, 135, 135, 196, 73, 73, 99, 37],
    lofted_pass: [40, 68, 147, 147, 122, 159, 196, 196, 159, 98, 98, 74, 12],
    finishing: [0, 27, 24, 24, 37, 73, 86, 86, 184, 159, 159, 284, 358],
    heading: [0, 55, 24, 24, 61, 24, 12, 12, 24, 24, 24, 25, 62],
    set_piece_taking: [0, 14, 24, 24, 12, 12, 24, 24, 12, 12, 12, 12, 12],
    curl: [0, 14, 24, 24, 12, 12, 24, 24, 12, 12, 12, 12, 12],
    speed: [13, 136, 220, 220, 61, 61, 196, 196, 98, 220, 220, 86, 99],
    acceleration: [40, 150, 184, 184, 61, 86, 159, 159, 86, 159, 159, 99, 123],
    kicking_power: [53, 27, 24, 24, 49, 73, 24, 24, 73, 61, 61, 99, 123],
    jumping: [133, 109, 37, 37, 37, 12, 12, 12, 12, 24, 24, 37, 62],
    physical_contact: [80, 204, 98, 98, 122, 49, 24, 24, 24, 37, 37, 37, 86],
    balance: [0, 0, 24, 24, 12, 24, 61, 61, 24, 73, 73, 74, 86],
    stamina: [0, 68, 196, 196, 196, 196, 147, 147, 86, 49, 49, 49, 37],
    defensive_awareness: [13, 286, 147, 147, 220, 86, 49, 49, 24, 12, 12, 0, 0],
    tackling: [0, 191, 86, 86, 122, 86, 24, 24, 24, 12, 12, 12, 12],
    aggression: [0, 82, 37, 37, 98, 37, 12, 12, 12, 12, 12, 12, 12],
    defensive_engagement: [0, 14, 24, 24, 24, 24, 24, 24, 24, 24, 24, 12, 12],
    gk_awareness: [279, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    gk_catching: [226, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    gk_parrying: [173, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    gk_reflexes: [173, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    gk_reach: [226, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
};

const DEFAULT_CATEGORIES = {
    shooting: {
        label: 'Shooting',
        stats: { finishing: 1, set_piece_taking: 1, curl: 1 }
    },
    passing: {
        label: 'Passing',
        stats: { low_pass: 1, lofted_pass: 1 }
    },
    dribbling: {
        label: 'Dribbling',
        stats: { ball_control: 1, dribbling: 1, tight_possession: 1 }
    },
    dexterity: {
        label: 'Dexterity',
        stats: { offensive_awareness: 1, acceleration: 1, balance: 1 }
    },
    lower_body_strength: {
        label: 'Lower Body Strength',
        stats: { speed: 1, kicking_power: 1, stamina: 1 }
    },
    aerial_strength: {
        label: 'Aerial Strength',
        stats: { heading: 1, jumping: 1, physical_contact: 1 }
    },
    defending: {
        label: 'Defending',
        stats: { defensive_awareness: 1, tackling: 1, aggression: 1, defensive_engagement: 1 }
    },
    gk_1: {
        label: 'GK 1',
        stats: { gk_awareness: 1, jumping: 1 }
    },
    gk_2: {
        label: 'GK 2',
        stats: { gk_catching: 1, physical_contact: 1 }
    },
    gk_3: {
        label: 'GK 3',
        stats: { gk_parrying: 1, gk_reflexes: 1, gk_reach: 1 }
    }
};

function allocationCost(value) {
    value = Math.max(0, Math.floor(value));
    const completeGroups = Math.floor(value / 4);
    const remainder = value % 4;
    return (completeGroups + 1) * (2 * completeGroups + remainder);
}

function nextAllocationCost(value) {
    return Math.floor(Math.max(0, value) / 4) + 1;
}

function calculateRawOverall(stats, height, weakFootAccuracy = 2, positionIndex = 12) {
    let total = (Number(height || 175) - 136) * (POSITION_WEIGHTS.height[positionIndex] || 0);
    Object.keys(POSITION_WEIGHTS).forEach(stat => {
        if (stat === 'height') return;
        const statVal = Number(stats[stat] || 40);
        const weight = POSITION_WEIGHTS[stat][positionIndex] || 0;
        total += (statVal - 25) * weight;
    });
    const weakFootRating = Math.floor(59 * Number(weakFootAccuracy || 2) / 3 + 40);
    total += (weakFootRating - 25) * 4 + 500;
    return total / 1000;
}

function calculateOverallRating(stats, height, weakFootAccuracy = 2, positionIndex = 12) {
    const raw = calculateRawOverall(stats, height, weakFootAccuracy, positionIndex);
    return Math.floor(raw + 0.5);
}

// Manager boost algorithm (Konami threshold system)
// For manager proficiency (e.g. 88), thresholds are [40, 57, 85]
function applyManagerBoost(stats, proficiency = 88) {
    const boosted = { ...stats };
    // Thresholds: stats >= 40 get +1, stats >= 57 get +2, stats >= 85 get +3
    const thresholds = proficiency >= 88 ? [40, 57, 85] : [40, 60, 85];
    Object.keys(boosted).forEach(key => {
        const val = Number(boosted[key] || 0);
        const increase = thresholds.reduce((acc, th) => acc + (val >= th ? 1 : 0), 0);
        boosted[key] = Math.min(99, val + increase);
    });
    return boosted;
}

// Optimize points progression for player without manager boost
function optimizeAllocations(player, availablePoints, positionIndex) {
    const catDefs = player.categories || DEFAULT_CATEGORIES;
    const catKeys = Object.keys(catDefs).filter(k => positionIndex === 0 || !k.startsWith('gk_'));
    const allocs = {};
    catKeys.forEach(k => allocs[k] = 0);

    const totalUsed = (al) => catKeys.reduce((tot, k) => tot + allocationCost(al[k] || 0), 0);

    const getStats = (al) => {
        const res = { ...player.baseStats };
        catKeys.forEach(k => {
            const amt = al[k] || 0;
            Object.keys(catDefs[k].stats || {}).forEach(st => {
                res[st] = Math.min(99, (res[st] || 0) + amt);
            });
        });
        return res;
    };

    while (totalUsed(allocs) < availablePoints) {
        const currentStats = getStats(allocs);
        const currentRawOvr = calculateRawOverall(currentStats, player.height, player.weakFootAccuracy, positionIndex);
        const currentUsed = totalUsed(allocs);
        let bestKey = null;
        let bestGain = -1;

        catKeys.forEach(k => {
            const cost = nextAllocationCost(allocs[k]);
            if (currentUsed + cost > availablePoints) return;
            const testAl = { ...allocs, [k]: allocs[k] + 1 };
            const testStats = getStats(testAl);
            const testRawOvr = calculateRawOverall(testStats, player.height, player.weakFootAccuracy, positionIndex);
            const gain = (testRawOvr - currentRawOvr) / cost;
            if (gain > bestGain) {
                bestGain = gain;
                bestKey = k;
            }
        });

        if (!bestKey) break;
        allocs[bestKey]++;
    }

    return allocs;
}

// Calculate maxStats: optimal training + booster slot 1 if active, NO manager boost
function calculateMaxStats(player) {
    const posIndex = typeof player.position === 'number' 
        ? player.position 
        : (POSITION_MAP[player.position] !== undefined ? POSITION_MAP[player.position] : 12);
    
    const maxLevel = Math.max(1, Number(player.maxLevel) || 1);
    const availablePoints = (maxLevel - 1) * 2;
    const catDefs = player.categories || DEFAULT_CATEGORIES;
    const catKeys = Object.keys(catDefs).filter(k => posIndex === 0 || !k.startsWith('gk_'));

    let allocs = {};
    if (availablePoints > 0 && player.baseStats) {
        allocs = optimizeAllocations(player, availablePoints, posIndex);
    } else {
        catKeys.forEach(k => allocs[k] = 0);
    }

    // Apply allocations
    const maxStats = { ...(player.baseStats || {}) };
    catKeys.forEach(k => {
        const amt = allocs[k] || 0;
        Object.keys(catDefs[k].stats || {}).forEach(st => {
            if (maxStats[st] !== undefined) {
                maxStats[st] = Math.min(99, maxStats[st] + amt);
            }
        });
    });

    // Apply Slot 1 Booster if active
    (player.boosters || []).forEach(b => {
        if (b.slot === 1 && b.active !== false && b.stats) {
            Object.keys(b.stats).forEach(st => {
                if (maxStats[st] !== undefined) {
                    maxStats[st] = Math.min(99, maxStats[st] + Number(b.stats[st]));
                }
            });
        }
    });

    const calculatedMaxOvr = calculateOverallRating(maxStats, player.height, player.weakFootAccuracy, posIndex);

    return {
        allocations: allocs,
        maxStats,
        maxOverall: calculatedMaxOvr
    };
}

module.exports = {
    POSITION_LIST,
    POSITION_MAP,
    POSITION_WEIGHTS,
    DEFAULT_CATEGORIES,
    allocationCost,
    nextAllocationCost,
    calculateRawOverall,
    calculateOverallRating,
    applyManagerBoost,
    optimizeAllocations,
    calculateMaxStats
};
