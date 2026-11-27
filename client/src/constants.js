import { 
    OFFENSIVE_PLAYSTYLES, 
    DEFENSIVE_PLAYSTYLES, 
    PLAYSTYLE_DETAILS, 
    getOffensivePlaystyle, 
    getDefensivePlaystyle, 
    getPlaystyleInfo,
    normalizePlaystyleName,
    isOffensivePlaystyle,
    isDefensivePlaystyle
} from './data/playstyles';

export {
    OFFENSIVE_PLAYSTYLES,
    DEFENSIVE_PLAYSTYLES,
    PLAYSTYLE_DETAILS,
    getOffensivePlaystyle,
    getDefensivePlaystyle,
    getPlaystyleInfo,
    normalizePlaystyleName,
    isOffensivePlaystyle,
    isDefensivePlaystyle
};

export const PLAYSTYLES = [
    'None', 'Basic',
    ...Array.from(new Set([...OFFENSIVE_PLAYSTYLES, ...DEFENSIVE_PLAYSTYLES])).filter(s => s !== 'Basic' && s !== 'None')
];

export const TOP_LEAGUES = [
    'Premier League', 'La Liga', 'Serie A', 'Bundesliga', 'Ligue 1',
    'Eredivisie', 'Liga Portugal', 'Saudi Pro League', 'MLS', 'Brasileirão'
];

export const STAT_OPTIONS = [
    { id: 'matches', label: 'Matches', short: 'M' },
    { id: 'goals', label: 'Goals', short: 'G' },
    { id: 'assists', label: 'Assists', short: 'A' },
    { id: 'totalGA', label: 'G+A', short: 'GA' },
    { id: 'rank_goals', label: 'Goal Rank', short: 'G#' },
    { id: 'rank_assists', label: 'Assist Rank', short: 'A#' },
    { id: 'rank_matches', label: 'Matches Rank', short: 'M#' },
    { id: 'rank_ga', label: 'G+A Rank', short: 'GA#' },
    { id: 'rank_gpg', label: 'Goal/Game Rank', short: 'GPG#' },
    { id: 'rank_apg', label: 'Assist/Game Rank', short: 'APG#' },
    { id: 'rank_gapg', label: 'G+A/Game Rank', short: 'GAPG#' }
];

export const POSITIONS = [
    'GK', 'CB', 'LB', 'RB', 'DMF', 'CMF', 'AMF', 'LMF', 'RMF', 'LWF', 'RWF', 'SS', 'CF'
];

export const CARD_TYPES = [
    'Standard', 'Highlight', 'POTW', 'Epic', 'Show Time', 'Big Time', 'Legendary'
];

const CARD_TYPE_ALIASES = {
    normal: 'Standard',
    standard: 'Standard',
    base: 'Standard',
    featured: 'Highlight',
    highlight: 'Highlight',
    highlights: 'Highlight',
    legend: 'Legendary',
    legendary: 'Legendary',
    epic: 'Epic',
    potw: 'POTW',
    trending: 'POTW',
    trendstars: 'POTW',
    bigtime: 'Big Time',
    'big time': 'Big Time',
    showtime: 'Show Time',
    'show time': 'Show Time',
};

export const normalizeCardType = (rawType) => {
    const raw = String(rawType || '').trim();
    if (!raw) return 'Standard';
    const spaced = raw.toLowerCase().replace(/[\s_-]+/g, ' ').trim();
    const compact = spaced.replace(/\s+/g, '');
    return CARD_TYPE_ALIASES[spaced] || CARD_TYPE_ALIASES[compact] || raw;
};

export const getPlayerCardType = (player) => {
    return normalizeCardType(player?.cardType || player?.card_type);
};

export const hasMissingCardType = (player) => {
    const raw = String(player?.cardType ?? player?.card_type ?? '').trim().toLowerCase();
    return !raw || raw === 'none' || raw === 'undefined' || raw === 'null';
};

export const matchesCardTypeFilter = (player, selectedFilter) => {
    if (!selectedFilter || selectedFilter === 'all' || selectedFilter === 'All') return true;
    const playerType = getPlayerCardType(player);
    if (Array.isArray(selectedFilter)) {
        if (selectedFilter.length === 0) return true;
        return selectedFilter.some(f => normalizeCardType(f) === playerType);
    }
    return normalizeCardType(selectedFilter) === playerType;
};

export const SPECIAL_SKILLS = [
    "Blitz Curler", "Long-Reach Tackle", "Acceleration Burst", "Phenomenal Pass", "Momentum Dribbling",
    "Phenomenal Finishing", "Magnetic Feet", "Attack Trigger", "Aerial Fort", "Edged Crossing",
    "Low Screamer", "Bullet Header", "Visionary Pass", "Willpower", "Fortress",
    "Game-Changing Pass", "GK Directing Defense", "GK Spirit Roar"
];

export const PLAYER_SKILLS = [
    "Acrobatic Finishing", "Chip Shot Control", "Dipping Shot", "First-time Shot", "Heading", "Knuckle Shot", "Long-Range Curler", "Long-Range Shooting", "Rising Shot", "Outside Curler",
    "Heel Trick", "Low Lofted Pass", "No Look Pass", "One-touch Pass", "Pinpoint Crossing", "Through Passing", "Weighted Pass",
    "Chop Turn", "Cut Behind & Turn", "Double Touch", "Flip Flap", "Gamesmanship", "Marseille Turn", "Rabona", "Scissors Feint", "Scotch Move", "Sole Control", "Sombrero",
    "Aerial Superiority", "Acrobatic Clear", "Blocker", "Interception", "Man Marking", "Sliding Tackle",
    "GK High Punt", "GK Long Throw", "GK Low Punt", "GK Penalty Saver",
    "Captaincy", "Fighting Spirit", "Penalty Specialist", "Super-sub", "Track Back"
];

export const ALL_SKILLS = [...SPECIAL_SKILLS, ...PLAYER_SKILLS];

export const getSkillRawName = (skill) => {
    if (!skill) return '';
    if (typeof skill === 'object') {
        return skill.name || skill.label || '';
    }
    return String(skill);
};

export const normalizeSkillName = (s) => {
    const raw = getSkillRawName(s);
    if (!raw) return '';
    return raw
        .replace(/⚡/g, '')
        .replace(/[-_]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
};

export const isSkillEqual = (skillA, skillB) => {
    const normA = normalizeSkillName(skillA);
    const normB = normalizeSkillName(skillB);
    return Boolean(normA && normB && normA === normB);
};

export const getCanonicalSkillName = (skill) => {
    const raw = getSkillRawName(skill).replace(/⚡/g, '').trim();
    if (!raw) return '';
    const norm = normalizeSkillName(raw);
    const found = ALL_SKILLS.find(canonical => normalizeSkillName(canonical) === norm);
    return found || raw;
};

export const isSpecialSkill = (skill) => {
    if (!skill) return false;
    const raw = getSkillRawName(skill);
    if (raw.includes('⚡')) return true;
    const norm = normalizeSkillName(raw);
    return SPECIAL_SKILLS.some(sp => normalizeSkillName(sp) === norm);
};

export const dedupeSkills = (skillsList, canonicalize = true) => {
    if (!Array.isArray(skillsList)) return [];
    const seen = new Set();
    const result = [];
    for (const item of skillsList) {
        if (!item) continue;
        const norm = normalizeSkillName(item);
        if (!norm || seen.has(norm)) continue;
        seen.add(norm);
        result.push(canonicalize ? getCanonicalSkillName(item) : (typeof item === 'object' ? getSkillRawName(item) : item));
    }
    return result;
};

export const cleanPlayerSkills = (rawSkills, rawAdditionalSkills) => {
    const cleanCore = dedupeSkills(rawSkills || []);
    const coreNormSet = new Set(cleanCore.map(normalizeSkillName));
    
    const cleanAdd = [];
    const seenAdd = new Set();
    const addList = Array.isArray(rawAdditionalSkills) ? rawAdditionalSkills : [];
    for (const item of addList) {
        if (!item) continue;
        const norm = normalizeSkillName(item);
        if (!norm || coreNormSet.has(norm) || seenAdd.has(norm)) continue;
        seenAdd.add(norm);
        cleanAdd.push(getCanonicalSkillName(item));
    }
    return {
        skills: cleanCore,
        additionalSkills: cleanAdd
    };
};
