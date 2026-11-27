// Client-side Konami / PESDB / eFHUB Progression Engine

export const POSITION_LIST = ['GK', 'CB', 'LB', 'RB', 'DMF', 'CMF', 'LMF', 'RMF', 'AMF', 'LWF', 'RWF', 'SS', 'CF'];

export const POSITION_MAP = {
    'GK': 0, 'CB': 1, 'LB': 2, 'RB': 3, 'DMF': 4,
    'CMF': 5, 'LMF': 6, 'RMF': 7, 'AMF': 8, 'LWF': 9,
    'RWF': 10, 'SS': 11, 'CF': 12
};

// Exact eFHUB / Konami positional rating weights
export const POSITION_WEIGHTS = {
    height: [186, 136, 49, 49, 61, 37, 12, 12, 37, 49, 49, 62, 99],
    offensive_awareness: [0, 14, 61, 61, 61, 98, 98, 98, 171, 159, 159, 173, 210],
    ball_control: [13, 27, 86, 86, 122, 171, 171, 171, 196, 159, 159, 210, 123],
    dribbling: [0, 14, 61, 61, 37, 98, 110, 122, 122, 159, 159, 123, 62],
    tight_possession: [0, 0, 37, 37, 24, 49, 73, 61, 73, 86, 86, 86, 37],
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

export const DEFAULT_CATEGORIES = {
    shooting: {
        label: 'Shooting',
        iconKey: 'shooting',
        stats: { finishing: 1, set_piece_taking: 1, curl: 1 }
    },
    passing: {
        label: 'Passing',
        iconKey: 'passing',
        stats: { low_pass: 1, lofted_pass: 1 }
    },
    dribbling: {
        label: 'Dribbling',
        iconKey: 'dribbling',
        stats: { ball_control: 1, dribbling: 1, tight_possession: 1 }
    },
    dexterity: {
        label: 'Dexterity',
        iconKey: 'dexterity',
        stats: { offensive_awareness: 1, acceleration: 1, balance: 1 }
    },
    lower_body_strength: {
        label: 'Lower Body Strength',
        iconKey: 'lowerBody',
        stats: { speed: 1, kicking_power: 1, stamina: 1 }
    },
    aerial_strength: {
        label: 'Aerial Strength',
        iconKey: 'aerial',
        stats: { heading: 1, jumping: 1, physical_contact: 1 }
    },
    defending: {
        label: 'Defending',
        iconKey: 'defending',
        stats: { defensive_awareness: 1, tackling: 1, aggression: 1, defensive_engagement: 1 }
    },
    gk_1: {
        label: 'GK 1',
        iconKey: 'gk1',
        stats: { gk_awareness: 1, jumping: 1 }
    },
    gk_2: {
        label: 'GK 2',
        iconKey: 'gk2',
        stats: { gk_parrying: 1, gk_reach: 1 }
    },
    gk_3: {
        label: 'GK 3',
        iconKey: 'gk3',
        stats: { gk_catching: 1, gk_reflexes: 1 }
    }
};

export const STAT_GROUPS = {
    attacking: {
        label: 'ATTACKING',
        stats: [
            { key: 'offensive_awareness', label: 'Attacking Awareness' },
            { key: 'ball_control', label: 'Ball Control' },
            { key: 'dribbling', label: 'Dribbling' },
            { key: 'tight_possession', label: 'Tight Possession' },
            { key: 'low_pass', label: 'Low Pass' },
            { key: 'lofted_pass', label: 'Lofted Pass' },
            { key: 'finishing', label: 'Finishing' },
            { key: 'heading', label: 'Heading' },
            { key: 'set_piece_taking', label: 'Set Piece Taking' },
            { key: 'curl', label: 'Curl' }
        ]
    },
    defending: {
        label: 'DEFENDING',
        stats: [
            { key: 'defensive_awareness', label: 'Defensive Awareness' },
            { key: 'defensive_engagement', label: 'Defensive Engagement' },
            { key: 'tackling', label: 'Tackling' },
            { key: 'aggression', label: 'Aggression' },
            { key: 'gk_awareness', label: 'GK Awareness' },
            { key: 'gk_catching', label: 'GK Catching' },
            { key: 'gk_parrying', label: 'GK Parrying' },
            { key: 'gk_reflexes', label: 'GK Reflexes' },
            { key: 'gk_reach', label: 'GK Reach' }
        ]
    },
    athleticism: {
        label: 'ATHLETICISM',
        stats: [
            { key: 'speed', label: 'Speed' },
            { key: 'acceleration', label: 'Acceleration' },
            { key: 'kicking_power', label: 'Kicking Power' },
            { key: 'jumping', label: 'Jumping' },
            { key: 'physical_contact', label: 'Physical Contact' },
            { key: 'balance', label: 'Balance' },
            { key: 'stamina', label: 'Stamina' }
        ]
    }
};

const STAT_ALIASES = {
    offensive_awareness: ['offensive_awareness', 'offensiveAwareness', 'attacking_awareness', 'attackingAwareness'],
    ball_control: ['ball_control', 'ballControl'],
    dribbling: ['dribbling'],
    tight_possession: ['tight_possession', 'tightPossession'],
    low_pass: ['low_pass', 'lowPass'],
    lofted_pass: ['lofted_pass', 'loftedPass'],
    finishing: ['finishing'],
    heading: ['heading'],
    set_piece_taking: ['set_piece_taking', 'setPieceTaking'],
    curl: ['curl'],
    speed: ['speed'],
    acceleration: ['acceleration'],
    kicking_power: ['kicking_power', 'kickingPower'],
    jumping: ['jumping', 'jump'],
    physical_contact: ['physical_contact', 'physicalContact'],
    balance: ['balance'],
    stamina: ['stamina'],
    defensive_awareness: ['defensive_awareness', 'defensiveAwareness'],
    tackling: ['tackling', 'ball_winning', 'ballWinning'],
    aggression: ['aggression'],
    defensive_engagement: ['defensive_engagement', 'defensiveEngagement'],
    gk_awareness: ['gk_awareness', 'gkAwareness'],
    gk_catching: ['gk_catching', 'gkCatching'],
    gk_parrying: ['gk_parrying', 'gkClearing', 'gk_clearing'],
    gk_reflexes: ['gk_reflexes', 'gkReflexes'],
    gk_reach: ['gk_reach', 'gkReach']
};

export function getStatValue(stats, key) {
    if (!stats) return 40;
    const candidates = STAT_ALIASES[key] || [key];
    for (const c of candidates) {
        if (stats[c] !== undefined && stats[c] !== null && stats[c] !== '') {
            const num = Number(stats[c]);
            if (!isNaN(num)) return num;
        }
    }
    return 40;
}

export function parseWeakFootAccuracy(val) {
    if (typeof val === 'number') return Math.max(1, Math.min(4, val));
    const str = String(val || '').toLowerCase().trim();
    if (str === 'very high' || str === '4') return 4;
    if (str === 'high' || str === '3') return 3;
    if (str === 'medium' || str === 'standard' || str === '2') return 2;
    if (str === 'low' || str === 'very low' || str === '1') return 1;
    const num = parseFloat(str);
    if (!isNaN(num) && num > 0) return Math.max(1, Math.min(4, Math.round(num)));
    return 2;
}

export function allocationCost(value) {
    value = Math.max(0, Math.floor(value));
    const completeGroups = Math.floor(value / 4);
    const remainder = value % 4;
    return (completeGroups + 1) * (2 * completeGroups + remainder);
}

export function nextAllocationCost(value) {
    return Math.floor(Math.max(0, value) / 4) + 1;
}

function i_clamp25(val) {
    return val > 25 ? val - 25 : 0;
}

export function calculateRawOverall(stats, height, weakFootAccuracy = 2, positionIndex = 12) {
    const pos = Math.max(0, Math.min(12, Number(positionIndex) || 0));
    // eFHUB formula: u(0) * i(height - 111) which equals height - 136 clamped at 0
    let total = (POSITION_WEIGHTS.height[pos] || 0) * i_clamp25(Number(height || 175) - 111);

    const statKeys = [
        'offensive_awareness', 'ball_control', 'dribbling', 'tight_possession',
        'low_pass', 'lofted_pass', 'finishing', 'set_piece_taking', 'curl',
        'heading', 'defensive_awareness', 'tackling', 'aggression', 'kicking_power',
        'speed', 'acceleration', 'physical_contact', 'balance', 'jumping',
        'gk_awareness', 'gk_reach', 'gk_catching', 'gk_parrying', 'gk_reflexes',
        'stamina', 'defensive_engagement'
    ];

    for (const stat of statKeys) {
        const val = getStatValue(stats, stat);
        const weight = POSITION_WEIGHTS[stat]?.[pos] || 0;
        total += weight * i_clamp25(val);
    }

    const wfAcc = parseWeakFootAccuracy(weakFootAccuracy);
    const weakFootRating = Math.floor(59 * wfAcc / 3 + 40);
    total += 4 * i_clamp25(weakFootRating);

    return Math.max(40, (total + 500) / 1000);
}

export function calculateOverallRating(stats, height, weakFootAccuracy = 2, positionIndex = 12) {
    const raw = calculateRawOverall(stats, height, weakFootAccuracy, positionIndex);
    return Math.floor(raw);
}

export function calculateOverallRatingDecimal(stats, height, weakFootAccuracy = 2, positionIndex = 12) {
    const raw = calculateRawOverall(stats, height, weakFootAccuracy, positionIndex);
    return Math.round(100 * raw) / 100;
}

// Konami / eFHUB exact manager proficiency multiplier table (50 to 90+)
export const MANAGER_SKILL_TABLE = [
    0.65, 0.6675, 0.685, 0.7025, 0.72, 0.7375, 0.755, 0.7725, 0.79, 0.8075,
    0.825, 0.8425, 0.86, 0.8775, 0.895, 0.9125, 0.93, 0.9475, 0.965, 0.9825,
    1.0, 1.0, 1.01163, 1.01389, 1.015625, 1.01755, 1.01925, 1.02125, 1.02275, 1.0244,
    1.026, 1.02725, 1.029, 1.03, 1.03196, 1.03275, 1.03375, 1.034091, 1.0355, 1.036,
    1.0365, 1.036, 1.036, 1.036, 1.036, 1.036, 1.036, 1.036, 1.036, 1.036, 1.036
];

export const MANAGER_SKILL_DEFAULT = 70;
export const MANAGER_SKILL_MIN = 70;
export const MANAGER_SKILL_MAX = 90;

export function applyManagerBoost(stats, proficiency = 88) {
    if (!stats) return {};
    const rating = Number(proficiency) || 70;
    const index = Math.min(Math.max(0, rating - 50), MANAGER_SKILL_TABLE.length - 1);
    const multiplier = MANAGER_SKILL_TABLE[index];
    if (multiplier === 1) return { ...stats };

    const boosted = { ...stats };
    Object.keys(boosted).forEach(key => {
        const val = Number(boosted[key] || 0);
        if (val > 0) {
            const increase = Math.floor(val * (multiplier - 1));
            boosted[key] = Math.min(99, val + increase);
        }
    });
    return boosted;
}

// eFHUB exact auto-max allocation algorithm
export function optimizeAllocations(player, availablePoints, positionIndex) {
    const catDefs = player.categories || DEFAULT_CATEGORIES;
    const catKeys = Object.keys(catDefs).filter(k => {
        if (positionIndex === 0) {
            return k.startsWith('gk') || k.includes('aerial');
        }
        return !k.startsWith('gk');
    });

    const allocs = {};
    catKeys.forEach(k => allocs[k] = 0);
    let ptsLeft = availablePoints;

    const getStats = (al) => {
        const res = { ...player.baseStats };
        catKeys.forEach(k => {
            const amt = al[k] || 0;
            if (amt > 0) {
                Object.keys(catDefs[k].stats || {}).forEach(st => {
                    if (res[st] !== undefined) {
                        res[st] = Math.min(99, (res[st] || 0) + amt);
                    }
                });
            }
        });
        return res;
    };

    // Pass 1: Greedy marginal overall rating maximization
    while (ptsLeft > 0) {
        let bestKey = null;
        let maxGain = -Infinity;
        const currentStats = getStats(allocs);
        const currentRawOvr = calculateRawOverall(currentStats, player.height, player.weakFootAccuracy, positionIndex);

        for (const k of catKeys) {
            const curVal = allocs[k] || 0;
            if (curVal >= 25) continue;
            const cost = nextAllocationCost(curVal);
            if (cost > ptsLeft) continue;

            const testAl = { ...allocs, [k]: curVal + 1 };
            const testStats = getStats(testAl);
            const testRawOvr = calculateRawOverall(testStats, player.height, player.weakFootAccuracy, positionIndex);
            const gain = (testRawOvr - currentRawOvr) / cost;

            if (gain > maxGain) {
                maxGain = gain;
                bestKey = k;
            }
        }

        if (bestKey === null || maxGain <= 0) break;
        allocs[bestKey]++;
        ptsLeft -= nextAllocationCost(allocs[bestKey] - 1);
    }

    // Pass 2: eFHUB Leftover Points Fallback
    // Spend remaining points sequentially across categories so zero points are left unallocated
    if (ptsLeft > 0) {
        for (const k of catKeys) {
            while ((allocs[k] || 0) < 25 && ptsLeft > 0) {
                const cost = nextAllocationCost(allocs[k] || 0);
                if (cost > ptsLeft) break;
                allocs[k]++;
                ptsLeft -= cost;
            }
            if (ptsLeft === 0) break;
        }
    }

    return allocs;
}

export function getAttributeTier(val) {
    const num = Number(val) || 0;
    if (num >= 90) {
        return {
            textColor: 'text-[#00f0ff]',
            bgColor: 'bg-[#00f0ff]',
            hex: '#00f0ff'
        };
    }
    if (num >= 80) {
        return {
            textColor: 'text-[#00ff00]',
            bgColor: 'bg-[#00ff00]',
            hex: '#00ff00'
        };
    }
    if (num >= 70) {
        return {
            textColor: 'text-[#ffd000]',
            bgColor: 'bg-[#ffd000]',
            hex: '#ffd000'
        };
    }
    return {
        textColor: 'text-[#ff001e]',
        bgColor: 'bg-[#ff001e]',
        hex: '#ff001e'
    };
}

export function getPlayerModelTier(val) {
    const num = Number(val) || 0;
    if (num >= 8) {
        return {
            textColor: 'text-[#00ff00]',
            bgColor: 'bg-[#00ff00]',
            hex: '#00ff00'
        };
    }
    if (num >= 5) {
        return {
            textColor: 'text-[#ffd000]',
            bgColor: 'bg-[#ffd000]',
            hex: '#ffd000'
        };
    }
    return {
        textColor: 'text-[#ff001e]',
        bgColor: 'bg-[#ff001e]',
        hex: '#ff001e'
    };
}

export function getStatColorClass(val) {
    return getAttributeTier(val).textColor;
}

/**
 * Calculates a player's fully boosted overall rating:
 * trained max stats + manager boost + manager booster stats + card booster slots.
 */
export function calculateBoostedOverallRating(player, options = {}) {
    if (!player) return 0;
    const posIdx = POSITION_MAP[player.position] !== undefined ? POSITION_MAP[player.position] : 12;

    // 1. Obtain trained stats from baseStats + progression allocations
    // NOTE: We do NOT use player.maxStats directly because in the database,
    // maxStats already includes booster stats, which would lead to double-counting boosters!
    let stats = null;
    if (player.baseStats && Object.keys(player.baseStats).length > 0) {
        const catDefs = player.categories || DEFAULT_CATEGORIES;
        const catKeys = Object.keys(catDefs).filter(k => {
            if (posIdx !== 0 && k.toLowerCase().startsWith('gk')) return false;
            return true;
        });
        const allocs = player.progressionAllocations || optimizeAllocations(player, ((player.maxLevel || 1) - 1) * 2, posIdx);
        stats = { ...player.baseStats };
        catKeys.forEach(k => {
            const amt = allocs[k] || 0;
            const targetStats = catDefs[k]?.stats || {};
            Object.keys(targetStats).forEach(st => {
                if (stats[st] !== undefined) {
                    stats[st] = Math.min(99, (stats[st] || 0) + amt);
                }
            });
        });
    } else if (player.maxStats && Object.keys(player.maxStats).length > 0) {
        // Fallback for legacy players without baseStats:
        // Strip out booster stats if present so we don't double count
        stats = { ...player.maxStats };
        const b1 = player.boosters?.find(b => b.slot === 1) || player.boosters?.[0];
        if (b1?.stats && typeof b1.stats === 'object' && !Array.isArray(b1.stats)) {
            Object.keys(b1.stats).forEach(st => {
                if (stats[st] !== undefined) {
                    stats[st] = Math.max(40, stats[st] - (Number(b1.stats[st]) || 0));
                }
            });
        }
    } else {
        return Number(player.rating || player.databaseMaxOverall || 0);
    }

    // 2. Manager Proficiency Boost (Default to active manager or 88)
    const managerProf = Number(options.managerProficiency) || 88;
    if (managerProf > 70) {
        const boosted = applyManagerBoost(stats, managerProf);
        Object.keys(boosted).forEach(st => {
            stats[st] = Math.min(99, boosted[st]);
        });
    }

    // 3. Apply active player boosters (Slot 1 & Slot 2)
    const booster1 = player.boosters?.find(b => b.slot === 1) || player.boosters?.[0] || null;
    const defaultBooster2 = player.boosters?.find(b => b.slot === 2) || (player.boosters && player.boosters.length > 1 ? player.boosters[1] : null);

    const activeSlots = options.activeBoosterSlots || {
        1: true,
        2: Boolean(defaultBooster2 && defaultBooster2.stats && !Array.isArray(defaultBooster2.stats) && Object.keys(defaultBooster2.stats).length > 0)
    };

    if (activeSlots[1] && booster1?.stats && typeof booster1.stats === 'object' && !Array.isArray(booster1.stats)) {
        Object.keys(booster1.stats).forEach(st => {
            if (stats[st] !== undefined) {
                stats[st] = (stats[st] || 0) + (Number(booster1.stats[st]) || 0);
            }
        });
    }

    if (activeSlots[2] && defaultBooster2?.stats && typeof defaultBooster2.stats === 'object' && !Array.isArray(defaultBooster2.stats)) {
        Object.keys(defaultBooster2.stats).forEach(st => {
            if (stats[st] !== undefined) {
                stats[st] = (stats[st] || 0) + (Number(defaultBooster2.stats[st]) || 0);
            }
        });
    }

    // 4. Apply Manager Booster Stats (e.g. Tackling +1, Low Pass +1)
    if (options.managerBoosters && Array.isArray(options.managerBoosters)) {
        options.managerBoosters.forEach(b => {
            if (b.stat && b.value && stats[b.stat] !== undefined) {
                stats[b.stat] = (stats[b.stat] || 0) + (Number(b.value) || 0);
            }
        });
    }

    const raw = calculateRawOverall(stats, player.height, player.weakFootAccuracy, posIdx);
    return Math.floor(raw);
}
