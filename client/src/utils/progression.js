// Client-side Konami / PESDB / eFHUB Progression Engine

export const POSITION_LIST = ['GK', 'CB', 'LB', 'RB', 'DMF', 'CMF', 'LMF', 'RMF', 'AMF', 'LWF', 'RWF', 'SS', 'CF'];

/**
 * Determines if a card is a POTW/Trending card strictly by cardType/card_type (never by level cap).
 */
export function isPotwCard(player) {
    const ct = String(player?.cardType || player?.card_type || '').trim().toLowerCase();
    return ct === 'potw' || ct.includes('potw') || ct === 'trending' || ct === 'trendstars';
}

/**
 * Returns true if the player is NOT a POTW/Trending card and has an effective level cap of 1
 * (either maxLevel <= 1 or missing/unset maxLevel which defaults to 1).
 */
export function isNonPotwLevelCapOne(player) {
    if (!player || isPotwCard(player)) return false;
    const raw = player.maxLevel ?? player.max_level;
    if (raw === undefined || raw === null || raw === '') return true;
    const num = Number(raw);
    return !Number.isFinite(num) || num <= 1;
}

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

export function getProgressionIcon(key) {
    const filenameMap = {
        shooting: 'shooting.png',
        passing: 'passing.png',
        dribbling: 'dribbling.png',
        dexterity: 'dexterity.png',
        lower_body_strength: 'lower-body-strength.png',
        lowerBody: 'lower-body-strength.png',
        aerial_strength: 'aerial-strength.png',
        aerial: 'aerial-strength.png',
        defending: 'defending.png',
        gk_1: 'gk1.png',
        gk1: 'gk1.png',
        gk_2: 'gk2.png',
        gk2: 'gk2.png',
        gk_3: 'gk3.png',
        gk3: 'gk3.png'
    };
    return `https://efhub.com/icons/progression/${filenameMap[key] || (key + '.png')}`;
}

export function getSortedCategoryKeys(catDefs = DEFAULT_CATEGORIES, posIndex = 12) {
    const getProgressionRank = (key) => {
        const k = key.toLowerCase().replace(/_/g, '');
        if (k === 'shooting') return 0;
        if (k === 'passing') return 1;
        if (k === 'dribbling') return 2;
        if (k === 'dexterity') return 3;
        if (k === 'lowerbodystrength' || k === 'lowerbody') return 4;
        if (k === 'aerialstrength' || k === 'aerial') return 5;
        if (k === 'defending') return 6;
        if (k === 'gk1') return 7;
        if (k === 'gk2') return 8;
        if (k === 'gk3') return 9;
        return 99;
    };

    const keys = Object.keys(catDefs).filter(k => {
        if (posIndex !== 0 && k.toLowerCase().startsWith('gk')) return false;
        return true;
    });
    return keys.sort((a, b) => getProgressionRank(a) - getProgressionRank(b));
}

export function extractPlayerPhysique(player) {
    if (player?.physique && Object.keys(player.physique).length > 0) return player.physique;
    const s = player?.staticStats || {};
    if (!player?.staticStats || Object.keys(s).length === 0) return null;
    return {
        armLength: s.arm_length ?? 7,
        shoulderWidth: s.shoulder_width ?? 7,
        neckLength: s.neck_length ?? 7,
        chestMeasurement: s.chest_measurement ?? 5,
        neckSize: s.neck_size ?? 5,
        shoulderHeight: s.shoulder_height ?? 9,
        legLength: s.leg_length ?? 8,
        thighSize: s.thigh_size ?? 6,
        waistSize: s.waist_size ?? 5,
        armSize: s.arm_size ?? 5,
        calfSize: s.calf_size ?? 6
    };
}

export function extractPlayerDerivedPhysics(player) {
    if (player?.derivedPhysics && Object.keys(player.derivedPhysics).length > 0) return player.derivedPhysics;
    const s = player?.staticStats || {};
    if (!player?.staticStats || Object.keys(s).length === 0) return null;
    return {
        legCoverageRadius: s.leg_coverage_radius ?? 180.0,
        armCoverageRadius: s.arm_coverage_radius ?? 170.0,
        jumpingHeight: s.jump_height ?? 265.0,
        torsoCollision: s.torso_collision ?? 52.0,
        legLengthHeight: s.leg_length_height ?? (player?.height || 185)
    };
}

/**
 * Computes full live stats & overall rating for a player across BASE / MAX / BOOSTED modes.
 */
export function computePlayerProgressionState(player, options = {}) {
    if (!player) return { stats: null, rawOverall: 0, overall: 0, hasBaseStats: false };

    const posIdx = options.posIndex !== undefined
        ? options.posIndex
        : (typeof player.position === 'number'
            ? player.position
            : (POSITION_MAP[player.position] !== undefined ? POSITION_MAP[player.position] : 12));

    const mode = options.mode || 'boosted'; // 'base' | 'max' | 'boosted'
    const hasBaseStats = Boolean(player.baseStats && Object.keys(player.baseStats).length > 0);
    const hasMaxStats = Boolean(player.maxStats && Object.keys(player.maxStats).length > 0);

    let stats = null;
    if (hasBaseStats) {
        const catDefs = player.categories || DEFAULT_CATEGORIES;
        const catKeys = getSortedCategoryKeys(catDefs, posIdx);
        const isPotw = isPotwCard(player);
        const maxLevel = isPotw ? 1 : Math.max(1, Number(options.maxLevel ?? player.maxLevel) || 1);
        const availablePoints = (maxLevel - 1) * 2;
        const allocs = mode === 'base'
            ? {}
            : (options.allocations || player.progressionAllocations || (availablePoints > 0 ? optimizeAllocations(player, availablePoints, posIdx) : {}));

        stats = { ...player.baseStats };
        if (mode !== 'base') {
            catKeys.forEach(k => {
                const amt = allocs[k] || 0;
                const targetStats = catDefs[k]?.stats || {};
                Object.keys(targetStats).forEach(st => {
                    if (stats[st] !== undefined) {
                        stats[st] = Math.min(99, (stats[st] || 0) + amt);
                    }
                });
            });
        }
    } else if (hasMaxStats && mode !== 'base') {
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
        const fallbackOvr = Number(player.rating || player.databaseMaxOverall || 0);
        return { stats: null, rawOverall: fallbackOvr, overall: fallbackOvr, hasBaseStats: false };
    }

    // Manager Proficiency Boost (capped at 99)
    const managerProf = options.managerProficiency !== undefined ? Number(options.managerProficiency) : 88;
    if ((mode === 'boosted' || options.applyManagerWhenMax) && managerProf > 70) {
        const boosted = applyManagerBoost(stats, managerProf);
        Object.keys(boosted).forEach(st => {
            stats[st] = Math.min(99, boosted[st]);
        });
    }

    // Active Player Boosters (Slot 1 & Slot 2, uncapped)
    const booster1 = options.booster1 !== undefined
        ? options.booster1
        : (player.boosters?.find(b => b.slot === 1) || player.boosters?.[0] || null);
    const defaultBooster2 = player.boosters?.find(b => b.slot === 2) || (player.boosters && player.boosters.length > 1 ? player.boosters[1] : null);
    const booster2 = options.booster2 !== undefined ? options.booster2 : defaultBooster2;

    const activeSlots = options.activeBoosterSlots || {
        1: true,
        2: Boolean(booster2 && booster2.stats && !Array.isArray(booster2.stats) && Object.keys(booster2.stats).length > 0)
    };

    if (mode !== 'base') {
        [booster1 && { slot: 1, ...booster1 }, booster2 && { slot: 2, ...booster2 }]
            .filter(Boolean)
            .forEach(b => {
                if (activeSlots[b.slot] && b.stats && typeof b.stats === 'object' && !Array.isArray(b.stats)) {
                    Object.keys(b.stats).forEach(st => {
                        if (stats[st] !== undefined) {
                            stats[st] = (stats[st] || 0) + (Number(b.stats[st]) || 0);
                        }
                    });
                }
            });
    }

    // Manager Booster Stats (e.g. Tackling +1)
    if (mode === 'boosted' && Array.isArray(options.managerBoosters)) {
        options.managerBoosters.forEach(b => {
            if (b.stat && b.value && stats[b.stat] !== undefined) {
                stats[b.stat] = (stats[b.stat] || 0) + (Number(b.value) || 0);
            }
        });
    }

    const rawOverall = calculateRawOverall(stats, player.height, player.weakFootAccuracy, posIdx);
    return {
        stats,
        rawOverall,
        overall: Math.floor(rawOverall),
        hasBaseStats
    };
}

/**
 * Calculates a player's fully boosted overall rating:
 * trained max stats + manager boost + manager booster stats + card booster slots.
 */
export function calculateBoostedOverallRating(player, options = {}) {
    if (!player) return 0;
    const result = computePlayerProgressionState(player, {
        mode: 'boosted',
        managerProficiency: options.managerProficiency ?? 88,
        managerBoosters: options.managerBoosters || [],
        activeBoosterSlots: options.activeBoosterSlots
    });
    return result.overall || Number(player.rating || player.databaseMaxOverall || 0);
}
