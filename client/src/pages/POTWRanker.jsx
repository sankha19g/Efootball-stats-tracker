import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
    Flame,
    Search,
    Filter,
    Sparkles,
    Target,
    Layers,
    ArrowUpDown,
    Dumbbell,
    Info,
    X
} from 'lucide-react';
import { normalizeString } from '../services/footballApi';
import { normalizeSkillName } from '../constants';

// Pace Merchants Formula Weights
const PACE_ACCELERATION_WEIGHT = 0.55;
const PACE_SPEED_WEIGHT = 0.45;

const RANKING_GROUPS = [
    {
        id: 'pace-merchants',
        name: 'Pace Merchants',
        icon: Flame,
        active: true,
        scoreKey: 'calculatedPaceScore',
        scoreLabel: 'Pace Score',
        formulaText: '{Pace Score} = (0.55 × Acceleration) + (0.45 × Speed)',
        formulaDisplay: 'Formula: (0.55 × Acc) + (0.45 × Speed) • +3 Boosted (Max 100)',
        description: 'Ranks your squad POTW cards based on explosive acceleration (55%) and top speed (45%).'
    },
    {
        id: 'athleticism',
        name: 'Athleticism',
        icon: Dumbbell,
        active: true,
        isUpcoming: false,
        scoreKey: 'calculatedAthleticismScore',
        scoreLabel: 'Athleticism Index',
        formulaText: '{Athleticism Index} = (0.16 × Acc) + (0.14 × Spd) + (0.15 × Phys) + (0.11 × Bal) + (0.10 × Hnorm) + (0.10 × Stam) + (0.09 × Jump) + (0.08 × K.Pow) + (0.07 × Wnorm)',
        formulaDisplay: 'Formula: (0.16×Acc) + (0.14×Spd) + (0.15×Phys) + (0.11×Bal) + (0.10×Hnorm) + (0.10×Stam) + (0.09×Jump) + (0.08×K.Pow) + (0.07×Wnorm)',
        description: 'Evaluates speed, acceleration, physical contact, balance, stamina, jumping, kicking power, normalized height & weight, and athletic skill boosts.'
    },
    {
        id: 'clinical-finishers',
        name: 'Clinical Finishers',
        icon: Target,
        active: false,
        isUpcoming: true,
        formulaText: '{Finishing Score} = (0.60 * Finishing) + (0.40 * Kicking Power)',
        description: 'Coming soon'
    },
    {
        id: 'dribble-wizards',
        name: 'Dribble Wizards',
        icon: Sparkles,
        active: false,
        isUpcoming: true,
        formulaText: '{Dribble Score} = (0.40 * Dribbling) + (0.35 * Ball Control) + (0.25 * Tight Possession)',
        description: 'Coming soon'
    }
];

const POSITIONS = ['CF', 'SS', 'LWF', 'RWF', 'AMF', 'CMF', 'LMF', 'RMF', 'DMF', 'LB', 'RB', 'CB', 'GK'];

// eFootballHub style stat tier coloring
const getStatTierStyle = (val) => {
    const num = Number(val) || 0;
    if (num >= 90) {
        return {
            text: 'text-[#00f5d4]',
            bg: 'bg-[#00f5d4]'
        };
    }
    if (num >= 80) {
        return {
            text: 'text-[#39ff14]',
            bg: 'bg-[#39ff14]'
        };
    }
    if (num >= 70) {
        return {
            text: 'text-[#ffd000]',
            bg: 'bg-[#ffd000]'
        };
    }
    return {
        text: 'text-[#ff3b30]',
        bg: 'bg-[#ff3b30]'
    };
};

// Strict POTW validation: only POTW cards from squad are selected
const isStrictPOTW = (player) => {
    if (!player) return false;
    const ct = String(player.cardType || player.card_type || '').trim().toUpperCase();
    const fp = String(player['Featured Players'] || player.featuredPlayers || player.featuredPack || '').trim().toUpperCase();
    return ct === 'POTW' || ct.includes('POTW') || fp.includes('POTW');
};

const clamp = (val, min, max) => Math.min(max, Math.max(min, val));

// Height: Floor 160cm = 40, Cap 200cm = 100
// Hnorm = Clamp(40 + [(Height - 160)/40] * 60, 40, 100)
const calculateNormalizedHeight = (heightCm) => {
    const raw = 40 + ((heightCm - 160) / 40) * 60;
    return Number(clamp(raw, 40, 100).toFixed(1));
};

// Weight: Floor 60kg = 40, Cap 95kg = 100
// Wnorm = Clamp(40 + [(Weight - 60)/35] * 60, 40, 100)
const calculateNormalizedWeight = (weightKg) => {
    const raw = 40 + ((weightKg - 60) / 35) * 60;
    return Number(clamp(raw, 40, 100).toFixed(1));
};

const extractHeight = (player) => {
    if (!player) return 175;
    const raw = player.height ?? player.Height ?? player.height_cm;
    if (raw === undefined || raw === null || raw === '') return 175;
    const num = parseFloat(String(raw).replace(/[^\d.]/g, ''));
    return isNaN(num) || num <= 0 ? 175 : num;
};

const extractWeight = (player) => {
    if (!player) return 72;
    const raw = player.weight ?? player.Weight ?? player.weight_kg;
    if (raw === undefined || raw === null || raw === '') return 72;
    const num = parseFloat(String(raw).replace(/[^\d.]/g, ''));
    return isNaN(num) || num <= 0 ? 72 : num;
};

// Raw stat extraction
const extractStat = (player, statKey) => {
    if (!player) return 0;
    const targets = [
        statKey,
        statKey.toLowerCase(),
        statKey.replace(/[\s_-]+/g, '').toLowerCase()
    ];

    const findInObj = (obj) => {
        if (!obj || typeof obj !== 'object') return null;
        for (const k of Object.keys(obj)) {
            const cleanK = k.replace(/[\s_-]+/g, '').toLowerCase();
            if (targets.includes(k) || targets.includes(k.toLowerCase()) || targets.includes(cleanK)) {
                const num = Number(obj[k]);
                if (!isNaN(num) && num > 0) return num;
            }
        }
        return null;
    };

    const val = findInObj(player.maxStats) ??
                findInObj(player.baseStats) ??
                findInObj(player.stats) ??
                findInObj(player);

    return val || 0;
};

// Pseudo boosted stat: add +3 with a maximum threshold of 100
const getPseudoBoostedStat = (player, statKey) => {
    const raw = extractStat(player, statKey);
    if (raw <= 0) return 0;
    return Math.min(100, raw + 3);
};

// Check if player has a specific skill
const hasSkill = (player, skillName) => {
    if (!player) return false;
    const target = normalizeSkillName(skillName);
    const playerSkills = [
        ...(Array.isArray(player.skills) ? player.skills : []),
        ...(Array.isArray(player.additionalSkills) ? player.additionalSkills : []),
        ...(Array.isArray(player.AdditionalSkills) ? player.AdditionalSkills : [])
    ];
    return playerSkills.some(s => {
        const n = normalizeSkillName(s);
        return n === target || n.includes(target) || target.includes(n);
    });
};

// Skill-level boosts for Athleticism (from Step 2)
const getAthleticSkillBoosts = (player) => {
    const hasAerial = hasSkill(player, 'Aerial Superiority');
    const hasFighting = hasSkill(player, 'Fighting Spirit');
    const hasAcrobatic = (
        hasSkill(player, 'Acrobatic Finishing') ||
        hasSkill(player, 'Acrobatic Clear') ||
        hasSkill(player, 'Acrobatic Clearance')
    );

    return {
        hasAerial,
        hasFighting,
        hasAcrobatic,
        jumpBonus: hasAerial ? 5 : 0,
        physBonus: (hasAerial ? 3 : 0) + (hasFighting ? 3 : 0),
        stamBonus: hasFighting ? 6 : 0,
        balBonus: hasAcrobatic ? 4 : 0
    };
};

const POTWRanker = ({
    players = [],
    onPlayerClick,
    settings
}) => {
    const [activeGroup, setActiveGroup] = useState('pace-merchants');
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedPosition, setSelectedPosition] = useState('all');
    const [sortBy, setSortBy] = useState('paceScore');
    const [sortDirection, setSortDirection] = useState('desc');
    const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'table'
    const [showFormula, setShowFormula] = useState(false);
    const formulaRef = useRef(null);

    // Close formula popup on click outside or escape key
    useEffect(() => {
        if (!showFormula) return;
        const handleClickOutside = (e) => {
            if (formulaRef.current && !formulaRef.current.contains(e.target)) {
                setShowFormula(false);
            }
        };
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                setShowFormula(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [showFormula]);

    const activeGroupConfig = useMemo(() => {
        return RANKING_GROUPS.find(g => g.id === activeGroup) || RANKING_GROUPS[0];
    }, [activeGroup]);

    // Handle group tab click
    const handleGroupChange = (groupId) => {
        setActiveGroup(groupId);
        if (groupId === 'athleticism') {
            setSortBy('athleticismScore');
        } else if (groupId === 'pace-merchants') {
            setSortBy('paceScore');
        }
    };

    // Strictly filter to ONLY POTW players in My Squad and calculate metrics
    const rankedPotwPlayers = useMemo(() => {
        const processed = [];

        players.forEach(p => {
            // Strict check: Player MUST be a POTW card
            if (!isStrictPOTW(p)) return;

            // Pseudo-boosted Speed & Acceleration (+3, capped at 100)
            const acc = getPseudoBoostedStat(p, 'acceleration');
            const spd = getPseudoBoostedStat(p, 'speed');

            if (activeGroup === 'pace-merchants') {
                if (acc <= 0 && spd <= 0) return;

                // Formula: {Pace Score} = (0.55 * Acceleration) + (0.45 * Speed)
                const paceScore = Number(((PACE_ACCELERATION_WEIGHT * acc) + (PACE_SPEED_WEIGHT * spd)).toFixed(2));
                const accContribution = Number((PACE_ACCELERATION_WEIGHT * acc).toFixed(2));
                const spdContribution = Number((PACE_SPEED_WEIGHT * spd).toFixed(2));

                processed.push({
                    ...p,
                    calculatedPaceScore: paceScore,
                    calculatedAcc: acc,
                    calculatedSpeed: spd,
                    accContribution,
                    spdContribution
                });
            } else if (activeGroup === 'athleticism') {
                // Step 2: Skill-level boosts (applied inside formula as hidden boosts)
                const { hasAerial, hasFighting, hasAcrobatic, jumpBonus, physBonus, stamBonus, balBonus } = getAthleticSkillBoosts(p);

                // Max attributes for card and table display
                const maxJump = extractStat(p, 'jumping');
                const maxPhys = extractStat(p, 'physical_contact');
                const maxStam = extractStat(p, 'stamina');
                const maxBal = extractStat(p, 'balance');
                const maxKPow = extractStat(p, 'kicking_power');

                // Skill-boosted ratings used inside Athleticism Index formula (capped at 100)
                const formulaJump = maxJump > 0 ? Math.min(100, maxJump + jumpBonus) : 0;
                const formulaPhys = maxPhys > 0 ? Math.min(100, maxPhys + physBonus) : 0;
                const formulaStam = maxStam > 0 ? Math.min(100, maxStam + stamBonus) : 0;
                const formulaBal = maxBal > 0 ? Math.min(100, maxBal + balBonus) : 0;
                const formulaKPow = Math.min(100, maxKPow);

                // Step 1: Normalize Height & Weight (0 to 100 Scale)
                const heightCm = extractHeight(p);
                const weightKg = extractWeight(p);
                const heightNorm = calculateNormalizedHeight(heightCm);
                const weightNorm = calculateNormalizedWeight(weightKg);

                if (acc <= 0 && spd <= 0 && maxPhys <= 0 && maxJump <= 0) return;

                // Step 3: Final Rating - Athleticism Index (calculated using skill boosted ratings)
                const athleticismIndex = Number((
                    (0.16 * acc) +
                    (0.14 * spd) +
                    (0.15 * formulaPhys) +
                    (0.11 * formulaBal) +
                    (0.10 * heightNorm) +
                    (0.10 * formulaStam) +
                    (0.09 * formulaJump) +
                    (0.08 * formulaKPow) +
                    (0.07 * weightNorm)
                ).toFixed(2));

                processed.push({
                    ...p,
                    calculatedAthleticismScore: athleticismIndex,
                    calculatedAcc: acc,
                    calculatedSpeed: spd,
                    // In stats display areas (cards & table), show max ratings
                    calculatedPhys: maxPhys,
                    calculatedBal: maxBal,
                    calculatedStam: maxStam,
                    calculatedJump: maxJump,
                    calculatedKPow: maxKPow,
                    formulaPhys,
                    formulaBal,
                    formulaStam,
                    formulaJump,
                    formulaKPow,
                    heightCm,
                    weightKg,
                    heightNorm,
                    weightNorm,
                    hasAerial,
                    hasFighting,
                    hasAcrobatic,
                    jumpBonus,
                    physBonus,
                    stamBonus,
                    balBonus
                });
            }
        });

        // 1. Filter by position dropdown (the given list)
        let list = processed;
        if (selectedPosition !== 'all') {
            list = list.filter(p => p.position === selectedPosition);
        }

        // 2. Sort candidates to establish ranks in the given list
        list.sort((a, b) => {
            let valA, valB;
            switch (sortBy) {
                case 'speed':
                    valA = a.calculatedSpeed;
                    valB = b.calculatedSpeed;
                    break;
                case 'acceleration':
                    valA = a.calculatedAcc;
                    valB = b.calculatedAcc;
                    break;
                case 'physicalContact':
                    valA = a.calculatedPhys || 0;
                    valB = b.calculatedPhys || 0;
                    break;
                case 'jumping':
                    valA = a.calculatedJump || 0;
                    valB = b.calculatedJump || 0;
                    break;
                case 'balance':
                    valA = a.calculatedBal || 0;
                    valB = b.calculatedBal || 0;
                    break;
                case 'stamina':
                    valA = a.calculatedStam || 0;
                    valB = b.calculatedStam || 0;
                    break;
                case 'kickingPower':
                    valA = a.calculatedKPow || 0;
                    valB = b.calculatedKPow || 0;
                    break;
                case 'heightNorm':
                    valA = a.heightNorm || 0;
                    valB = b.heightNorm || 0;
                    break;
                case 'weightNorm':
                    valA = a.weightNorm || 0;
                    valB = b.weightNorm || 0;
                    break;
                case 'rating':
                    valA = Number(a.rating || a.databaseMaxOverall || a.baseOverall || 0);
                    valB = Number(b.rating || b.databaseMaxOverall || b.baseOverall || 0);
                    break;
                case 'athleticismScore':
                    valA = a.calculatedAthleticismScore || 0;
                    valB = b.calculatedAthleticismScore || 0;
                    break;
                case 'paceScore':
                default:
                    valA = activeGroup === 'athleticism'
                        ? (a.calculatedAthleticismScore || 0)
                        : (a.calculatedPaceScore || 0);
                    valB = activeGroup === 'athleticism'
                        ? (b.calculatedAthleticismScore || 0)
                        : (b.calculatedPaceScore || 0);
                    break;
            }

            if (sortDirection === 'asc') {
                return valA - valB;
            }
            if (valB !== valA) return valB - valA;

            const tieA = activeGroup === 'athleticism' ? (a.calculatedAthleticismScore || 0) : (a.calculatedPaceScore || 0);
            const tieB = activeGroup === 'athleticism' ? (b.calculatedAthleticismScore || 0) : (b.calculatedPaceScore || 0);
            return tieB - tieA;
        });

        // 3. Assign rank numbers based on the sorted order in the given list
        const rankedList = list.map((item, idx) => ({
            ...item,
            rank: idx + 1
        }));

        // 4. Finally, apply search filter without altering the assigned rank
        if (searchQuery.trim()) {
            const q = normalizeString(searchQuery.trim());
            return rankedList.filter(p => {
                const name = normalizeString(p.name || p.strPlayer || '');
                const club = normalizeString(p.club || p.club_original || p.strTeam || '');
                const nat = normalizeString(p.nationality || p.strNationality || '');
                return name.includes(q) || club.includes(q) || nat.includes(q);
            });
        }

        return rankedList;
    }, [players, activeGroup, selectedPosition, searchQuery, sortBy, sortDirection]);

    // Resolve player image
    const resolvePlayerImage = (player) => {
        if (!player) return '';
        if (settings?.preferredImageSource === 3) {
            const pid = player.playerId || player.pesdb_id || player.id || player.ID;
            if (pid) return `https://efimg.com/efootballhub22/images/player_cards/${pid}_l.png`;
        }
        if (settings?.preferredImageSource === 2) {
            return player.image2 || player.image;
        }
        return player.image || player.image2;
    };

    return (
        <div className="w-full text-white animate-fade-in pb-20">
            {/* Top Header Hero */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#12141c] via-[#0d0f14] to-[#08090d] border border-white/10 shadow-2xl p-6 sm:p-8 mb-6 backdrop-blur-xl">
                <div className="absolute top-0 right-1/4 w-96 h-96 bg-orange-500/10 rounded-full blur-[120px] pointer-events-none" />

                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/10 border border-orange-500/30 text-orange-400 text-[10px] font-black uppercase tracking-widest mb-3 shadow-[0_0_15px_rgba(255,107,0,0.15)]">
                            <Flame className="w-3.5 h-3.5 animate-pulse" />
                            <span>My Squad POTW Ranker</span>
                        </div>
                        <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black italic tracking-tight uppercase flex items-center gap-3">
                            <span>POTW</span>
                            <span className="bg-gradient-to-r from-orange-400 via-amber-300 to-ef-accent bg-clip-text text-transparent">
                                RANKER
                            </span>
                        </h1>
                        <p className="text-white/60 text-xs sm:text-sm mt-1 max-w-xl font-medium">
                            Rankings for your squad's Player of the Week cards based on their attributes.
                        </p>
                    </div>
                </div>

                {/* Group Selector Tabs */}
                <div className="mt-6 pt-5 border-t border-white/5 flex flex-wrap items-center gap-3">
                    <span className="text-[10px] font-black uppercase tracking-widest text-white/40 mr-2 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5" />
                        Groups:
                    </span>
                    {RANKING_GROUPS.map(group => {
                        const Icon = group.icon;
                        const isCurrent = activeGroup === group.id;
                        return (
                            <button
                                key={group.id}
                                onClick={() => handleGroupChange(group.id)}
                                disabled={group.isUpcoming}
                                className={`
                                    relative flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all
                                    ${isCurrent
                                        ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-black shadow-[0_0_20px_rgba(255,107,0,0.3)] scale-[1.02]'
                                        : group.isUpcoming
                                            ? 'bg-white/5 border border-white/5 text-white/30 cursor-not-allowed opacity-60'
                                            : 'bg-white/5 border border-white/10 text-white/70 hover:bg-white/10 hover:text-white'}
                                `}
                            >
                                <Icon className={`w-3.5 h-3.5 ${isCurrent ? 'text-black' : 'text-white/40'}`} />
                                <span>{group.name}</span>
                                {group.isUpcoming && (
                                    <span className="text-[8px] bg-white/10 px-1.5 py-0.5 rounded text-white/40 font-mono">SOON</span>
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Filter & Search Toolbar */}
            <div className="bg-ef-card border border-white/10 rounded-2xl p-4 mb-6 shadow-xl">
                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                    {/* Search Input */}
                    <div className="flex-1 max-w-md relative">
                        <input
                            type="text"
                            placeholder="Search your POTW players, club, nationality..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full bg-white/5 border border-white/10 rounded-xl pl-10 pr-4 py-2 text-xs font-bold text-white placeholder:text-white/30 focus:outline-none focus:border-ef-accent/50 focus:bg-white/10 transition-all"
                        />
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                        {searchQuery && (
                            <button
                                onClick={() => setSearchQuery('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white text-xs"
                            >
                                ✕
                            </button>
                        )}
                    </div>

                    {/* Controls: Position Filter Dropdown + Sort + View Mode */}
                    <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                        {/* Position Filter Dropdown Button */}
                        <div className="flex items-center gap-1.5 bg-black/50 border border-white/10 hover:border-white/20 rounded-xl px-3 py-1.5 transition-all">
                            <Filter className={`w-3.5 h-3.5 ${selectedPosition !== 'all' ? 'text-ef-accent' : 'text-white/40'}`} />
                            <select
                                value={selectedPosition}
                                onChange={(e) => setSelectedPosition(e.target.value)}
                                className="bg-transparent text-xs font-bold text-white outline-none cursor-pointer pr-1"
                                title="Filter by Position"
                            >
                                <option value="all" className="text-black">All Positions</option>
                                {POSITIONS.map(pos => (
                                    <option key={pos} value={pos} className="text-black">{pos}</option>
                                ))}
                            </select>
                        </div>

                        {/* Sort Dropdown */}
                        <div className="flex items-center gap-1.5 bg-black/50 border border-white/10 rounded-xl px-2.5 py-1.5">
                            <span className="text-[10px] font-black uppercase tracking-widest text-white/40">Sort:</span>
                            <select
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value)}
                                className="bg-transparent text-xs font-bold text-white outline-none cursor-pointer"
                            >
                                {activeGroup === 'pace-merchants' ? (
                                    <>
                                        <option value="paceScore" className="text-black">Pace Score</option>
                                        <option value="speed" className="text-black">Speed</option>
                                        <option value="acceleration" className="text-black">Acceleration</option>
                                        <option value="rating" className="text-black">Rating</option>
                                    </>
                                ) : (
                                    <>
                                        <option value="athleticismScore" className="text-black">Athleticism Index</option>
                                        <option value="physicalContact" className="text-black">Physical Contact</option>
                                        <option value="speed" className="text-black">Speed</option>
                                        <option value="acceleration" className="text-black">Acceleration</option>
                                        <option value="jumping" className="text-black">Jumping</option>
                                        <option value="balance" className="text-black">Balance</option>
                                        <option value="stamina" className="text-black">Stamina</option>
                                        <option value="kickingPower" className="text-black">Kicking Power</option>
                                        <option value="heightNorm" className="text-black">Height</option>
                                        <option value="weightNorm" className="text-black">Weight</option>
                                        <option value="rating" className="text-black">Rating</option>
                                    </>
                                )}
                            </select>
                            <button
                                onClick={() => setSortDirection(prev => prev === 'desc' ? 'asc' : 'desc')}
                                className="p-1 rounded-lg text-white/60 hover:text-white transition-colors"
                                title={sortDirection === 'desc' ? 'Descending' : 'Ascending'}
                            >
                                <ArrowUpDown className="w-3.5 h-3.5" />
                            </button>
                        </div>

                        {/* View Mode Toggle */}
                        <div className="flex items-center bg-black/40 p-1 rounded-xl border border-white/10">
                            <button
                                onClick={() => setViewMode('grid')}
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${viewMode === 'grid' ? 'bg-white/20 text-white' : 'text-white/40 hover:text-white'
                                    }`}
                                title="Grid View"
                            >
                                Cards
                            </button>
                            <button
                                onClick={() => setViewMode('table')}
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${viewMode === 'table' ? 'bg-white/20 text-white' : 'text-white/40 hover:text-white'
                                    }`}
                                title="Table View"
                            >
                                Table
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Results Header */}
            <div className="flex items-center justify-between gap-2 mb-4 px-1 relative">
                <div className="flex items-center gap-2">
                    <span className="text-xs font-black uppercase tracking-widest text-white/50">
                        {rankedPotwPlayers.length} Squad POTW Cards Ranked
                    </span>
                    <span className="text-[10px] bg-orange-500/10 text-orange-400 border border-orange-500/20 px-2 py-0.5 rounded-full font-bold">
                        {activeGroupConfig.name}
                    </span>
                </div>

                {/* Formula Info Button & Popover */}
                <div className="relative" ref={formulaRef}>
                    <button
                        type="button"
                        onClick={() => setShowFormula(prev => !prev)}
                        className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                            showFormula
                                ? 'bg-orange-500/25 text-orange-400 border border-orange-500/50 shadow-[0_0_15px_rgba(255,107,0,0.3)]'
                                : 'bg-white/5 border border-white/10 text-white/50 hover:text-orange-400 hover:bg-white/10 hover:border-white/20'
                        }`}
                        title={showFormula ? 'Hide Formula' : 'Formula Info'}
                        aria-label="Formula Info"
                        aria-expanded={showFormula}
                    >
                        <Info className="w-4 h-4" />
                    </button>

                    {/* Formula Popover */}
                    {showFormula && (
                        <div className="absolute right-0 top-full mt-2 z-40 w-80 sm:w-96 max-w-[calc(100vw-2rem)] bg-[#0f1118]/95 border border-white/15 rounded-2xl p-4 shadow-[0_20px_50px_rgba(0,0,0,0.85)] backdrop-blur-xl animate-fade-in">
                            {/* Ambient glow */}
                            <div className="absolute -top-10 -right-10 w-28 h-28 bg-orange-500/15 rounded-full blur-2xl pointer-events-none" />

                            {/* Header */}
                            <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-white/10 relative z-10">
                                <div className="flex items-center gap-2">
                                    <div className="w-6 h-6 rounded-lg bg-orange-500/20 border border-orange-500/30 flex items-center justify-center text-orange-400">
                                        <Info className="w-3.5 h-3.5" />
                                    </div>
                                    <span className="text-xs font-black uppercase tracking-wider text-white">
                                        {activeGroupConfig.name} Formula
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowFormula(false)}
                                    className="w-5 h-5 rounded-md text-white/40 hover:text-white hover:bg-white/10 flex items-center justify-center text-xs transition-colors cursor-pointer"
                                    title="Close"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            </div>

                            {/* Formula Display */}
                            <div className="relative z-10 space-y-2.5">
                                <div className="bg-black/60 border border-orange-500/30 rounded-xl p-3 shadow-inner">
                                    <span className="text-[9px] font-black uppercase tracking-wider text-orange-400/80 block mb-1">
                                        Formula
                                    </span>
                                    <p className="text-xs font-mono font-bold text-white leading-relaxed break-words">
                                        {activeGroupConfig.formulaDisplay}
                                    </p>
                                </div>

                                {/* Description */}
                                {activeGroupConfig.description && (
                                    <p className="text-[11px] text-white/60 leading-normal">
                                        {activeGroupConfig.description}
                                    </p>
                                )}

                                {/* Extra notes */}
                                {activeGroup === 'pace-merchants' && (
                                    <div className="text-[10px] text-white/40 pt-2 border-t border-white/5 flex items-center gap-1.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                                        <span>Stats include +3 pseudo boost (capped at 100).</span>
                                    </div>
                                )}
                                {activeGroup === 'athleticism' && (
                                    <div className="text-[10px] text-white/40 pt-2 border-t border-white/5 space-y-1">
                                        <div className="flex items-center gap-1.5">
                                            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
                                            <span>Skill boosts: Aerial (+5 Jmp, +3 Phys), Fighting Spirit (+6 Stam, +3 Phys), Acrobatic (+4 Bal).</span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                                            <span>Height & weight normalized to 40-100 scale.</span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Empty State */}
            {rankedPotwPlayers.length === 0 && (
                <div className="py-20 bg-ef-card border border-white/10 rounded-3xl text-center p-8">
                    <Flame className="w-12 h-12 text-white/20 mx-auto mb-3" />
                    <h3 className="text-base font-black uppercase text-white/80">No POTW Cards Found in Squad</h3>
                    <p className="text-xs text-white/40 mt-1 max-w-sm mx-auto">
                        {searchQuery || selectedPosition !== 'all'
                            ? 'No POTW cards match your current filters. Try resetting the filters.'
                            : `You do not have any POTW cards with ${activeGroup === 'pace-merchants' ? 'speed/acceleration' : 'athletic'} data saved in your squad.`}
                    </p>
                    {(searchQuery || selectedPosition !== 'all') && (
                        <button
                            onClick={() => {
                                setSearchQuery('');
                                setSelectedPosition('all');
                            }}
                            className="mt-4 px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all"
                        >
                            Reset Filters
                        </button>
                    )}
                </div>
            )}

            {/* Cards Grid View */}
            {viewMode === 'grid' && rankedPotwPlayers.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {rankedPotwPlayers.map((player) => {
                        const isTop3 = player.rank <= 3;
                        const scoreValue = activeGroup === 'athleticism'
                            ? player.calculatedAthleticismScore
                            : player.calculatedPaceScore;

                        return (
                            <div
                                key={player.id || player._id || `${player.name}-${player.rank}`}
                                onClick={() => onPlayerClick && onPlayerClick(player)}
                                className={`
                                    group relative bg-ef-card border rounded-2xl p-4 transition-all duration-300 hover:shadow-2xl hover:-translate-y-1 flex flex-col cursor-pointer
                                    ${isTop3
                                        ? player.rank === 1
                                            ? 'border-amber-400/40 bg-gradient-to-b from-amber-500/10 to-ef-card shadow-amber-500/5'
                                            : player.rank === 2
                                                ? 'border-slate-300/40 bg-gradient-to-b from-slate-300/10 to-ef-card'
                                                : 'border-amber-700/40 bg-gradient-to-b from-amber-700/10 to-ef-card'
                                        : 'border-white/10 hover:border-white/20'}
                                `}
                            >
                                {/* Top Rank Header */}
                                <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center gap-2">
                                        <span className={`
                                            w-8 h-8 rounded-xl flex items-center justify-center font-black font-mono text-xs
                                            ${player.rank === 1
                                                ? 'bg-amber-400 text-black shadow-lg shadow-amber-400/20'
                                                : player.rank === 2
                                                    ? 'bg-slate-300 text-black shadow-lg shadow-slate-300/20'
                                                    : player.rank === 3
                                                        ? 'bg-amber-700 text-white shadow-lg shadow-amber-700/20'
                                                        : 'bg-white/10 text-white/70'}
                                        `}>
                                            #{player.rank < 10 ? `0${player.rank}` : player.rank}
                                        </span>

                                        <span className="text-[9px] font-black uppercase tracking-widest text-ef-accent bg-ef-accent/10 border border-ef-accent/20 px-2 py-0.5 rounded">
                                            POTW
                                        </span>
                                    </div>

                                    {/* Primary Score Badge */}
                                    <div className="flex flex-col items-end">
                                        <span className="text-[8px] font-black uppercase tracking-wider text-white/40">
                                            {activeGroupConfig.scoreLabel}
                                        </span>
                                        <span className="text-xl font-black italic bg-gradient-to-r from-orange-400 to-amber-300 bg-clip-text text-transparent leading-none">
                                            {scoreValue}
                                        </span>
                                    </div>
                                </div>

                                {/* Player Image & Main Info */}
                                <div className="flex items-center gap-3">
                                    <div className="w-16 h-20 rounded-xl bg-black/40 border border-white/10 overflow-hidden relative shrink-0">
                                        <img
                                            src={resolvePlayerImage(player)}
                                            alt={player.name}
                                            className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform"
                                            loading="lazy"
                                        />
                                        <div className="absolute bottom-0 inset-x-0 bg-black/80 text-[9px] font-black text-center py-0.5 text-white/90">
                                            {player.position} • {player.rating || 90}
                                        </div>
                                    </div>

                                    <div className="flex-1 min-w-0">
                                        <h4 className="font-black text-sm text-white truncate group-hover:text-orange-400 transition-colors">
                                            {player.name}
                                        </h4>
                                        <p className="text-[11px] text-white/40 truncate mt-0.5">
                                            {player.club || player.club_original || '—'}
                                        </p>
                                        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                                            <span className="text-[9px] font-bold text-white/50 bg-white/5 px-1.5 py-0.5 rounded">
                                                {player.nationality || '—'}
                                            </span>
                                            {player.playstyle && player.playstyle !== 'None' && (
                                                <span className="text-[9px] font-bold text-ef-accent/80 bg-ef-accent/5 px-1.5 py-0.5 rounded truncate max-w-[100px]">
                                                    {player.playstyle}
                                                </span>
                                            )}
                                        </div>

                                        {/* Athletic Skill Boost Badges */}
                                        {activeGroup === 'athleticism' && (player.hasAerial || player.hasFighting || player.hasAcrobatic) && (
                                            <div className="flex items-center gap-1 mt-1.5 flex-wrap">
                                                {player.hasAerial && (
                                                    <span className="text-[8px] font-black uppercase tracking-wider text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 px-1 py-0.5 rounded" title="Aerial Superiority: +5 Jump, +3 Physical Contact">
                                                        Aerial (+5/+3)
                                                    </span>
                                                )}
                                                {player.hasFighting && (
                                                    <span className="text-[8px] font-black uppercase tracking-wider text-amber-400 bg-amber-500/10 border border-amber-500/20 px-1 py-0.5 rounded" title="Fighting Spirit: +6 Stamina, +3 Physical Contact">
                                                        Fighting (+6/+3)
                                                    </span>
                                                )}
                                                {player.hasAcrobatic && (
                                                    <span className="text-[8px] font-black uppercase tracking-wider text-purple-400 bg-purple-500/10 border border-purple-500/20 px-1 py-0.5 rounded" title="Acrobatic Finishing/Clearance: +4 Balance">
                                                        Acrobatic (+4)
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Stats Display: eFootballHub Style */}
                                {activeGroup === 'pace-merchants' ? (
                                    <div className="mt-3.5 space-y-1.5">
                                        {/* Speed */}
                                        <div className="flex items-center justify-between bg-[#121622]/90 border border-white/5 px-3 py-1.5 rounded-lg">
                                            <span className={`text-[13px] font-bold tracking-tight ${getStatTierStyle(player.calculatedSpeed).text}`}>
                                                Speed
                                            </span>
                                            <span className={`text-[13px] font-black font-mono text-black px-2 py-0.5 rounded-[5px] min-w-[28px] text-center leading-none ${getStatTierStyle(player.calculatedSpeed).bg}`}>
                                                {player.calculatedSpeed}
                                            </span>
                                        </div>

                                        {/* Acceleration */}
                                        <div className="flex items-center justify-between bg-[#121622]/90 border border-white/5 px-3 py-1.5 rounded-lg">
                                            <span className={`text-[13px] font-bold tracking-tight ${getStatTierStyle(player.calculatedAcc).text}`}>
                                                Acceleration
                                            </span>
                                            <span className={`text-[13px] font-black font-mono text-black px-2 py-0.5 rounded-[5px] min-w-[28px] text-center leading-none ${getStatTierStyle(player.calculatedAcc).bg}`}>
                                                {player.calculatedAcc}
                                            </span>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="mt-3.5 space-y-1.5">
                                        {/* Row 1: Speed & Acceleration */}
                                        <div className="grid grid-cols-2 gap-1.5">
                                            <div className="flex items-center justify-between bg-[#121622]/90 border border-white/5 px-2.5 py-1.5 rounded-lg">
                                                <span className={`text-[11px] font-bold tracking-tight ${getStatTierStyle(player.calculatedSpeed).text}`}>
                                                    Speed
                                                </span>
                                                <span className={`text-[12px] font-black font-mono text-black px-1.5 py-0.5 rounded-[4px] min-w-[26px] text-center leading-none ${getStatTierStyle(player.calculatedSpeed).bg}`}>
                                                    {player.calculatedSpeed}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between bg-[#121622]/90 border border-white/5 px-2.5 py-1.5 rounded-lg">
                                                <span className={`text-[11px] font-bold tracking-tight ${getStatTierStyle(player.calculatedAcc).text}`}>
                                                    Acceleration
                                                </span>
                                                <span className={`text-[12px] font-black font-mono text-black px-1.5 py-0.5 rounded-[4px] min-w-[26px] text-center leading-none ${getStatTierStyle(player.calculatedAcc).bg}`}>
                                                    {player.calculatedAcc}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Row 2: Physical Contact & Balance */}
                                        <div className="grid grid-cols-2 gap-1.5">
                                            <div className="flex items-center justify-between bg-[#121622]/90 border border-white/5 px-2.5 py-1.5 rounded-lg">
                                                <span className={`text-[11px] font-bold tracking-tight ${getStatTierStyle(player.calculatedPhys).text}`}>
                                                    Phys. Contact
                                                </span>
                                                <span className={`text-[12px] font-black font-mono text-black px-1.5 py-0.5 rounded-[4px] min-w-[26px] text-center leading-none ${getStatTierStyle(player.calculatedPhys).bg}`}>
                                                    {player.calculatedPhys}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between bg-[#121622]/90 border border-white/5 px-2.5 py-1.5 rounded-lg">
                                                <span className={`text-[11px] font-bold tracking-tight ${getStatTierStyle(player.calculatedBal).text}`}>
                                                    Balance
                                                </span>
                                                <span className={`text-[12px] font-black font-mono text-black px-1.5 py-0.5 rounded-[4px] min-w-[26px] text-center leading-none ${getStatTierStyle(player.calculatedBal).bg}`}>
                                                    {player.calculatedBal}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Row 3: Jumping & Stamina */}
                                        <div className="grid grid-cols-2 gap-1.5">
                                            <div className="flex items-center justify-between bg-[#121622]/90 border border-white/5 px-2.5 py-1.5 rounded-lg">
                                                <span className={`text-[11px] font-bold tracking-tight ${getStatTierStyle(player.calculatedJump).text}`}>
                                                    Jumping
                                                </span>
                                                <span className={`text-[12px] font-black font-mono text-black px-1.5 py-0.5 rounded-[4px] min-w-[26px] text-center leading-none ${getStatTierStyle(player.calculatedJump).bg}`}>
                                                    {player.calculatedJump}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between bg-[#121622]/90 border border-white/5 px-2.5 py-1.5 rounded-lg">
                                                <span className={`text-[11px] font-bold tracking-tight ${getStatTierStyle(player.calculatedStam).text}`}>
                                                    Stamina
                                                </span>
                                                <span className={`text-[12px] font-black font-mono text-black px-1.5 py-0.5 rounded-[4px] min-w-[26px] text-center leading-none ${getStatTierStyle(player.calculatedStam).bg}`}>
                                                    {player.calculatedStam}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Row 4: Kicking Power & Frame (Height/Weight) */}
                                        <div className="grid grid-cols-2 gap-1.5">
                                            <div className="flex items-center justify-between bg-[#121622]/90 border border-white/5 px-2.5 py-1.5 rounded-lg">
                                                <span className={`text-[11px] font-bold tracking-tight ${getStatTierStyle(player.calculatedKPow).text}`}>
                                                    Kicking Power
                                                </span>
                                                <span className={`text-[12px] font-black font-mono text-black px-1.5 py-0.5 rounded-[4px] min-w-[26px] text-center leading-none ${getStatTierStyle(player.calculatedKPow).bg}`}>
                                                    {player.calculatedKPow}
                                                </span>
                                            </div>
                                            <div
                                                className="flex items-center justify-between bg-[#121622]/90 border border-white/5 px-2.5 py-1.5 rounded-lg"
                                                title={`Height: ${player.heightCm}cm (Score: ${player.heightNorm}) | Weight: ${player.weightKg}kg (Score: ${player.weightNorm})`}
                                            >
                                                <span className="text-[11px] font-bold tracking-tight text-white/60">
                                                    {player.heightCm}cm • {player.weightKg}kg
                                                </span>
                                                <span className={`text-[11px] font-black font-mono text-black px-1.5 py-0.5 rounded-[4px] min-w-[26px] text-center leading-none ${getStatTierStyle((player.heightNorm + player.weightNorm) / 2).bg}`}>
                                                    {Math.round((player.heightNorm + player.weightNorm) / 2)}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Table View */}
            {viewMode === 'table' && rankedPotwPlayers.length > 0 && (
                <div className="bg-ef-card border border-white/10 rounded-2xl overflow-hidden shadow-xl">
                    <div className="overflow-x-auto custom-scrollbar">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-black/60 border-b border-white/10 text-white/40 uppercase font-black tracking-widest text-[10px]">
                                {activeGroup === 'pace-merchants' ? (
                                    <tr>
                                        <th className="py-3 px-4 w-12 text-center">Rank</th>
                                        <th className="py-3 px-4">Player</th>
                                        <th className="py-3 px-3 text-center">Pos</th>
                                        <th className="py-3 px-3 text-center">OVR</th>
                                        <th className="py-3 px-4 text-center">Speed</th>
                                        <th className="py-3 px-4 text-center">Acceleration</th>
                                        <th className="py-3 px-4 text-right text-orange-400">Pace Score</th>
                                    </tr>
                                ) : (
                                    <tr>
                                        <th className="py-3 px-3 w-12 text-center">Rank</th>
                                        <th className="py-3 px-4 min-w-[180px]">Player</th>
                                        <th className="py-3 px-2 text-center">Pos</th>
                                        <th className="py-3 px-2 text-center">OVR</th>
                                        <th className="py-3 px-3 text-center">Height / Weight</th>
                                        <th className="py-3 px-2 text-center">Spd</th>
                                        <th className="py-3 px-2 text-center">Acc</th>
                                        <th className="py-3 px-2 text-center">Phys</th>
                                        <th className="py-3 px-2 text-center">Bal</th>
                                        <th className="py-3 px-2 text-center">Jump</th>
                                        <th className="py-3 px-2 text-center">Stam</th>
                                        <th className="py-3 px-2 text-center">K.Pow</th>
                                        <th className="py-3 px-3 text-center">Skills</th>
                                        <th className="py-3 px-4 text-right text-orange-400">Athleticism</th>
                                    </tr>
                                )}
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {rankedPotwPlayers.map((player) => {
                                    return (
                                        <tr
                                            key={player.id || player._id || `${player.name}-${player.rank}`}
                                            onClick={() => onPlayerClick && onPlayerClick(player)}
                                            className="hover:bg-white/[0.03] transition-colors cursor-pointer"
                                        >
                                            <td className="py-3 px-3 text-center font-mono font-black text-white/50">
                                                #{player.rank}
                                            </td>
                                            <td className="py-3 px-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-8 h-10 rounded-lg bg-black/40 border border-white/10 overflow-hidden shrink-0">
                                                        <img
                                                            src={resolvePlayerImage(player)}
                                                            alt={player.name}
                                                            className="w-full h-full object-cover object-top"
                                                        />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="font-bold text-white hover:text-orange-400 truncate">
                                                            {player.name}
                                                        </div>
                                                        <div className="text-[10px] text-white/40 truncate">
                                                            {player.club || '—'}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-3 px-2 text-center">
                                                <span className="bg-white/5 text-white/70 px-2 py-0.5 rounded font-black text-[10px]">
                                                    {player.position}
                                                </span>
                                            </td>
                                            <td className="py-3 px-2 text-center font-black text-white/90">
                                                {player.rating || 90}
                                            </td>

                                            {activeGroup === 'pace-merchants' ? (
                                                <>
                                                    <td className="py-3 px-4 text-center">
                                                        <span className={`inline-block font-mono font-black text-black px-2 py-0.5 rounded-[4px] text-xs ${getStatTierStyle(player.calculatedSpeed).bg}`}>
                                                            {player.calculatedSpeed}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-4 text-center">
                                                        <span className={`inline-block font-mono font-black text-black px-2 py-0.5 rounded-[4px] text-xs ${getStatTierStyle(player.calculatedAcc).bg}`}>
                                                            {player.calculatedAcc}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-4 text-right">
                                                        <span className="text-base font-black italic text-orange-400 font-mono">
                                                            {player.calculatedPaceScore}
                                                        </span>
                                                    </td>
                                                </>
                                            ) : (
                                                <>
                                                    <td className="py-3 px-3 text-center">
                                                        <div className="font-mono text-[11px] leading-tight">
                                                            <div className="font-bold text-white/90">{player.heightCm}cm • {player.weightKg}kg</div>
                                                            <div className="text-[9px] text-white/40">H:{player.heightNorm} W:{player.weightNorm}</div>
                                                        </div>
                                                    </td>
                                                    <td className="py-3 px-2 text-center">
                                                        <span className={`inline-block font-mono font-black text-black px-1.5 py-0.5 rounded-[4px] text-xs ${getStatTierStyle(player.calculatedSpeed).bg}`}>
                                                            {player.calculatedSpeed}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-2 text-center">
                                                        <span className={`inline-block font-mono font-black text-black px-1.5 py-0.5 rounded-[4px] text-xs ${getStatTierStyle(player.calculatedAcc).bg}`}>
                                                            {player.calculatedAcc}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-2 text-center">
                                                        <span className={`inline-block font-mono font-black text-black px-1.5 py-0.5 rounded-[4px] text-xs ${getStatTierStyle(player.calculatedPhys).bg}`}>
                                                            {player.calculatedPhys}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-2 text-center">
                                                        <span className={`inline-block font-mono font-black text-black px-1.5 py-0.5 rounded-[4px] text-xs ${getStatTierStyle(player.calculatedBal).bg}`}>
                                                            {player.calculatedBal}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-2 text-center">
                                                        <span className={`inline-block font-mono font-black text-black px-1.5 py-0.5 rounded-[4px] text-xs ${getStatTierStyle(player.calculatedJump).bg}`}>
                                                            {player.calculatedJump}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-2 text-center">
                                                        <span className={`inline-block font-mono font-black text-black px-1.5 py-0.5 rounded-[4px] text-xs ${getStatTierStyle(player.calculatedStam).bg}`}>
                                                            {player.calculatedStam}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-2 text-center">
                                                        <span className={`inline-block font-mono font-black text-black px-1.5 py-0.5 rounded-[4px] text-xs ${getStatTierStyle(player.calculatedKPow).bg}`}>
                                                            {player.calculatedKPow}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-3 text-center">
                                                        <div className="flex items-center justify-center gap-1 flex-wrap">
                                                            {player.hasAerial && (
                                                                <span className="text-[8px] font-black uppercase text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 px-1 py-0.5 rounded" title="Aerial Superiority">
                                                                    Aer
                                                                </span>
                                                            )}
                                                            {player.hasFighting && (
                                                                <span className="text-[8px] font-black uppercase text-amber-400 bg-amber-500/10 border border-amber-500/20 px-1 py-0.5 rounded" title="Fighting Spirit">
                                                                    Fgt
                                                                </span>
                                                            )}
                                                            {player.hasAcrobatic && (
                                                                <span className="text-[8px] font-black uppercase text-purple-400 bg-purple-500/10 border border-purple-500/20 px-1 py-0.5 rounded" title="Acrobatic Finishing/Clearance">
                                                                    Acr
                                                                </span>
                                                            )}
                                                            {!player.hasAerial && !player.hasFighting && !player.hasAcrobatic && (
                                                                <span className="text-white/20 text-[10px]">—</span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="py-3 px-4 text-right">
                                                        <span className="text-base font-black italic text-orange-400 font-mono">
                                                            {player.calculatedAthleticismScore}
                                                        </span>
                                                    </td>
                                                </>
                                            )}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
};

export default POTWRanker;
