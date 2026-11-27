const express = require('express');
const router = express.Router();
const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs');
const path = require('path');
const {
    calculateMaxStats,
    calculateOverallRating,
    DEFAULT_CATEGORIES,
    POSITION_MAP
} = require('../utils/progression');

const stripBOM = (content) => content.startsWith('\uFEFF') ? content.slice(1) : content;

const dataPathServer = path.join(__dirname, '..', 'data', 'pesdb_players.json');
const dataPathClient = path.join(__dirname, '..', '..', 'client', 'public', 'data', 'pesdb_players.json');

// Map countries to flagsapi.com country codes
const countryCodeMap = {
    'England': 'GB-ENG', 'Spain': 'ES', 'France': 'FR', 'Italy': 'IT',
    'Germany': 'DE', 'Brazil': 'BR', 'Argentina': 'AR', 'Portugal': 'PT',
    'Netherlands': 'NL', 'Belgium': 'BE', 'Uruguay': 'UY', 'Colombia': 'CO',
    'Senegal': 'SN', 'Morocco': 'MA', 'USA': 'US', 'Japan': 'JP', 'Türkiye': 'TR',
    'Nigeria': 'NG', 'Poland': 'PL', 'Norway': 'NO', 'Egypt': 'EG', 'Wales': 'GB-WLS',
    'Denmark': 'DK', 'Sweden': 'SE', 'Northern Ireland': 'GB-NIR', 'Hungary': 'HU',
    'Scotland': 'GB-SCT', 'Croatia': 'HR', 'Serbia': 'RS', 'Switzerland': 'CH'
};

// Date extraction from PESDB player ID (Unix timestamp in first 10 digits)
function extractDateFromId(id) {
    if (!id || id.length < 10) return '';
    const ts = parseInt(id.slice(0, 10), 10);
    if (isNaN(ts) || ts < 1000000000 || ts > 9999999999) return '';
    const d = new Date(ts * 1000);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' });
}

function extractFeaturedFromUrl(url) {
    try {
        const u = new URL(url);
        const MONTHS = { jan:0, feb:1, mar:2, apr:3, may:4, jun:5,
                         jul:6, aug:7, sep:8, oct:9, nov:10, dec:11 };
        const MON_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

        const ta = u.searchParams.get('time_added');
        if (ta) {
            const d = new Date(parseInt(ta) * 1000);
            if (!isNaN(d.getTime()))
                return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' });
        }

        const feat = u.searchParams.get('featured') || '';
        if (!feat || /^\d+$/.test(feat)) return '';

        const dateRe1 = /-(\d{1,2})-([a-z]{3})-(\d{2})$/i;
        const dateRe2 = /-([a-z]{3})-(\d{1,2})-(\d{2})$/i;

        let m = feat.match(dateRe1) || feat.match(dateRe2);
        let dateStr = '';
        let packSlug = feat;

        if (m) {
            let mon, day, yr2;
            if (/^\d+$/.test(m[1])) {
                day = parseInt(m[1]); mon = m[2].toLowerCase(); yr2 = parseInt(m[3]);
            } else {
                mon = m[1].toLowerCase(); day = parseInt(m[2]); yr2 = parseInt(m[3]);
            }
            if (MONTHS[mon] !== undefined) {
                const monthName = MON_NAMES[MONTHS[mon]];
                dateStr = `${day} ${monthName} '${yr2.toString().padStart(2,'0')}`;
                packSlug = feat.slice(0, feat.length - m[0].length);
            }
        }

        const ACRONYMS = new Set(['POTW','GK','J','MLS','UEFA','FIFA','LA','FC']);
        const packName = packSlug
            .split('-')
            .filter(Boolean)
            .map(w => {
                const upper = w.toUpperCase();
                return ACRONYMS.has(upper) ? upper : w.charAt(0).toUpperCase() + w.slice(1);
            })
            .join(' ');

        if (packName && dateStr) return `${packName} ${dateStr}`;
        if (packName) return packName;
        if (dateStr) return dateStr;
    } catch(_) {}
    return '';
}

const SCRAPE_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9'
};

/**
 * Fetches an HTML page with automatic retry/backoff on HTTP 429 or transient 5xx.
 */
async function fetchWithRetry(url, { timeout = 25000, maxRedirects = 5, maxRetries = 3 } = {}) {
    for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
        try {
            return await axios.get(url, {
                headers: SCRAPE_HEADERS,
                timeout,
                maxRedirects
            });
        } catch (err) {
            const status = err.response?.status;
            const retryable = status === 429 || status === 503 || status === 502;
            if (retryable && attempt <= maxRetries) {
                const retryAfterSec = parseInt(err.response?.headers?.['retry-after'], 10);
                const delayMs = !isNaN(retryAfterSec) && retryAfterSec > 0
                    ? retryAfterSec * 1000
                    : 2000 * attempt;
                console.warn(`[Scraper] HTTP ${status} on ${url}. Retrying in ${delayMs}ms (attempt ${attempt}/${maxRetries})...`);
                await new Promise(r => setTimeout(r, delayMs));
                continue;
            }
            throw err;
        }
    }
}

async function scrapeSinglePlayer(url, packMeta = null) {
    console.log('[Scraper] Fetching Single Player URL:', url);
    const { data, request } = await fetchWithRetry(url, {
        timeout: 25000,
        maxRedirects: 5
    });

    const finalUrl = request?.res?.responseUrl || url;
    const $ = cheerio.load(data);

    // 1. Check for embedded progression data JSON in new UI
    let jsonParsed = null;
    const scriptJson = $('#player-progression-data').html();
    if (scriptJson) {
        try {
            jsonParsed = JSON.parse(scriptJson);
        } catch (e) {
            console.warn('[Scraper] Error parsing #player-progression-data:', e.message);
        }
    }

    const idMatch = finalUrl.match(/-(\d+)$/) || finalUrl.match(/id=(\d+)/) || url.match(/-(\d+)$/) || url.match(/id=(\d+)/);
    const id = jsonParsed?.compare?.playerId || (idMatch ? idMatch[1] : '');

    if (!id) throw new Error('Could not extract player ID from URL: ' + url);

    const player = {
        id: String(id),
        name: '',
        image: '',
        nationality: '',
        club: '',
        league: 'Other',
        position: '',
        secondaryPosition: '',
        fullFamiliarity: [],
        partialFamiliarity: [],
        card_type: 'Normal',
        cardType: 'Normal',
        offensivePlaystyle: 'Basic',
        defensivePlaystyle: 'Basic',
        playstyle: 'None',
        rating: 0,
        baseOverall: 0,
        databaseMaxOverall: 0,
        maxLevel: 1,
        skills: [],
        aiPlayingStyles: [],
        height: '',
        weight: '',
        age: '',
        strongFoot: '',
        'Date Added': packMeta?.date || '',
        'Featured Players': packMeta?.name || '',
        'Weak Foot Usage': '',
        'Weak Foot Accuracy': '',
        'Form': '',
        'Injury Resistance': '',
        staticStats: {},
        physique: {},
        derivedPhysics: {},
        baseStats: {},
        maxStats: {},
        progressionAllocations: {},
        boosters: [],
        categories: {}
    };

    if (jsonParsed) {
        // --- Populate from new UI JSON data ---
        const compare = jsonParsed.compare || {};
        const details = compare.details || {};
        const staticStats = compare.staticStats || {};

        player.name = compare.playerName || $('#player-name').text().trim() || $('h1').first().text().trim();
        player.position = $('.player-hero-position').text().trim() || (jsonParsed.positions && jsonParsed.positions[jsonParsed.position]) || 'CF';
        
        // Card type: map 'Trending' to 'POTW'
        let rawCardType = compare.cardType || $('.player-hero-card-type').text().trim() || 'Normal';
        if (rawCardType.toLowerCase() === 'trending' || finalUrl.includes('potw') || (player['Featured Players'] && player['Featured Players'].toLowerCase().includes('potw'))) {
            rawCardType = 'POTW';
        }
        player.card_type = rawCardType;
        player.cardType = rawCardType;

        player.offensivePlaystyle = compare.attackingPlayingStyle || 'Basic';
        player.defensivePlaystyle = compare.defensivePlayingStyle || 'Basic';
        player.playstyle = (player.offensivePlaystyle && player.offensivePlaystyle !== 'Basic')
            ? player.offensivePlaystyle
            : (player.defensivePlaystyle || 'None');

        player.nationality = compare.nationality || $('.player-club-row span').first().text().trim();
        player.club = compare.teamName || $('.player-club-row span').last().text().trim();
        player.skills = Array.isArray(compare.playerSkills) ? compare.playerSkills : [];
        player.aiPlayingStyles = Array.isArray(compare.aiPlayingStyles) ? compare.aiPlayingStyles : [];

        // Ratings & Levels
        // Every POTW has only 1 level, epics/featured have 20-40 levels
        if (player.card_type === 'POTW') {
            player.maxLevel = 1;
        } else {
            player.maxLevel = jsonParsed.maxLevel || 1;
        }

        player.baseOverall = Number(jsonParsed.baseOverall) || 0;
        player.databaseMaxOverall = Number(jsonParsed.databaseMaxOverall) || player.baseOverall;

        // Physical & Technical Specs
        player.height = Number(jsonParsed.height) || 175;
        player.weakFootAccuracy = Number(jsonParsed.weakFootAccuracy) || 2;
        player.boosters = jsonParsed.boosters || [];
        player.categories = jsonParsed.categories || DEFAULT_CATEGORIES;
        player.baseStats = jsonParsed.baseStats || {};

        // Calculate max stats (without manager boost, including slot 1 booster if active)
        const maxResult = calculateMaxStats(player);
        player.maxStats = maxResult.maxStats;
        player.progressionAllocations = maxResult.allocations;
        
        // Make sure maxrating showing in pesdb is without manager, including booster slot 1 if active
        player.rating = player.databaseMaxOverall || maxResult.maxOverall || player.baseOverall;

        // Details mapping
        player['Weak Foot Usage'] = details.weak_foot_usage || '';
        player['Weak Foot Accuracy'] = details.weak_foot_accuracy || '';
        player['Form'] = details.form || '';
        player['Injury Resistance'] = details.injury_resistance || '';

        // Physique Parameters and Derived Physique Metrics
        player.staticStats = staticStats;
        player.physique = {
            armLength: staticStats.arm_length,
            shoulderWidth: staticStats.shoulder_width,
            neckLength: staticStats.neck_length,
            chestMeasurement: staticStats.chest_measurement,
            neckSize: staticStats.neck_size,
            shoulderHeight: staticStats.shoulder_height,
            legLength: staticStats.leg_length,
            thighSize: staticStats.thigh_size,
            waistSize: staticStats.waist_size,
            armSize: staticStats.arm_size,
            calfSize: staticStats.calf_size
        };
        player.derivedPhysics = {
            legCoverageRadius: staticStats.leg_coverage_radius,
            armCoverageRadius: staticStats.arm_coverage_radius,
            jumpingHeight: staticStats.jump_height,
            torsoCollision: staticStats.torso_collision,
            legLengthHeight: staticStats.leg_length_height
        };

        // Extract weight, age, strongFoot from hero summary
        $('.player-hero-summary dl div').each((_, el) => {
            const dt = $(el).find('dt').text().trim().toLowerCase();
            const dd = $(el).find('dd').text().trim();
            if (dt === 'weight') player.weight = parseInt(dd.replace(/[^0-9]/g, ''), 10) || dd;
            if (dt === 'age') player.age = parseInt(dd, 10) || dd;
            if (dt.includes('foot')) player.strongFoot = dd;
        });

        // Pack info
        if (!player['Featured Players']) {
            player['Featured Players'] = compare.featuredName || $('.player-version-row a').first().text().trim() || '';
        }
        if (!player['Date Added']) {
            player['Date Added'] = extractDateFromId(id);
        }

        // Extract Full and Partial Position Familiarity from .position-pitch
        const ariaLabel = $('.position-pitch').attr('aria-label') || '';
        let fullList = [];
        let partialList = [];

        if (ariaLabel) {
            const fullMatch = ariaLabel.match(/Full Familiarity:\s*([^.]+?)(?:\.|$)/i);
            if (fullMatch && fullMatch[1] && !fullMatch[1].toLowerCase().includes('none')) {
                fullList = fullMatch[1].split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
            }
            const partialMatch = ariaLabel.match(/Partial Familiarity:\s*([^.]+?)(?:\.|$)/i);
            if (partialMatch && partialMatch[1] && !partialMatch[1].toLowerCase().includes('none')) {
                partialList = partialMatch[1].split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
            }
        }

        // Fallback to DOM zone classes if aria-label wasn't found or empty
        if (fullList.length === 0 && partialList.length === 0) {
            $('.position-pitch .position-pitch-zone').each((_, el) => {
                const cls = $(el).attr('class') || '';
                const posMatch = cls.match(/position-pitch-(?!zone)([a-z]+)/i);
                if (posMatch) {
                    const pos = posMatch[1].toUpperCase();
                    if (cls.includes('is-full') && !fullList.includes(pos)) {
                        fullList.push(pos);
                    } else if (cls.includes('is-partial') && !partialList.includes(pos)) {
                        partialList.push(pos);
                    }
                }
            });
        }

        const primaryUpper = (player.position || '').trim().toUpperCase();
        if (primaryUpper && !fullList.includes(primaryUpper)) {
            fullList.unshift(primaryUpper);
        }

        player.fullFamiliarity = fullList;
        player.partialFamiliarity = partialList;

        // In players details in secondary positions text ONLY THE full familiarity positions should be written (hide partial familiarity)
        player.secondaryPosition = fullList
            .filter(s => s && s.toUpperCase() !== primaryUpper)
            .join(', ');

        // Card image
        const imgAttr = $('[data-player-card-image]').attr('src');
        if (imgAttr) {
            player.image = imgAttr.startsWith('http') ? imgAttr : 'https://pesdb.net' + (imgAttr.startsWith('/') ? '' : '/') + imgAttr;
        }

    } else {
        // --- Fallback: Legacy PESDB HTML Table parsing ---
        $('tr').each((idx, tr) => {
            const th = $(tr).find('th').first();
            const nextTd = $(tr).find('td').first();
            if (!th.length || !nextTd.length) return;

            const headerText = th.text().trim().toLowerCase().replace(/:$/, '').trim();
            const val = nextTd.text().trim();

            if (headerText === 'player name') player.name = val;
            if (headerText === 'nationality') player.nationality = val;
            if (headerText === 'team name' || headerText === 'team') player.club = val;
            if (headerText === 'league') player.league = val;
            if (headerText === 'position') player.position = val;
            if (headerText === 'overall rating') {
                player.rating = parseInt(val, 10) || 0;
                player.baseOverall = player.rating;
                player.databaseMaxOverall = player.rating;
            }

            if (headerText === 'height') player.height = parseInt(val, 10) || val;
            if (headerText === 'weight') player.weight = parseInt(val, 10) || val;
            if (headerText === 'age') player.age = parseInt(val, 10) || val;
            if (headerText === 'foot') player.strongFoot = val;

            if (headerText === 'date added' || headerText === 'release date') player['Date Added'] = val;
            if (headerText === 'featured players' || headerText === 'featured' || headerText === 'pack') player['Featured Players'] = val;

            if (headerText === 'weak foot usage' || headerText === 'weak foot use') player['Weak Foot Usage'] = val;
            if (headerText === 'weak foot accuracy' || headerText === 'weak foot acc') player['Weak Foot Accuracy'] = val;
            if (headerText === 'form' || headerText === 'player form' || headerText === 'condition') player['Form'] = val;
            if (headerText === 'injury resistance' || headerText === 'injury') player['Injury Resistance'] = val;
        });

        // Scan for playstyles and skills
        $('table.playing_styles tr, tr').each((_, tr) => {
            const trText = $(tr).text().trim();
            if (/Att:\s*/i.test(trText)) {
                const match = trText.match(/Att:\s*([^\n\r\t]+)/i);
                if (match && match[1]) {
                    const v = match[1].trim();
                    if (v && v !== '-' && v !== 'None') player.offensivePlaystyle = v;
                }
            }
            if (/Def:\s*/i.test(trText)) {
                const match = trText.match(/Def:\s*([^\n\r\t]+)/i);
                if (match && match[1]) {
                    const v = match[1].trim();
                    if (v && v !== '-' && v !== 'None') player.defensivePlaystyle = v;
                }
            }
        });

        $('th').each((i, th) => {
            const headerText = $(th).text().trim().toLowerCase().replace(/:$/, '').trim();
            if (headerText === 'playing style' || headerText === 'offensive playing style' || headerText === 'playing style (att)') {
                const nextTd = $(th).next('td').text().trim();
                if (nextTd && nextTd !== 'None' && nextTd !== 'Basic' && nextTd !== '-') {
                    player.offensivePlaystyle = nextTd.replace(/^att:\s*/i, '').trim();
                }
            }
            if (headerText === 'playing style (def)' || headerText === 'defensive playing style') {
                const nextTd = $(th).next('td').text().trim();
                if (nextTd && nextTd !== 'None' && nextTd !== 'Basic' && nextTd !== '-') {
                    player.defensivePlaystyle = nextTd.replace(/^def:\s*/i, '').trim();
                }
            }
            if (headerText === 'player skills' || headerText === 'skills') {
                $(th).parent().nextAll('tr').each((j, row) => {
                    if ($(row).find('th').length > 0) return false;
                    $(row).find('td').each((k, td) => {
                        const skill = $(td).text().trim();
                        if (skill && skill !== '-' && skill.length > 2) {
                            const norm = skill.toLowerCase().replace(/[-_]/g, ' ').replace(/\s+/g, ' ').trim();
                            if (!player.skills.some(s => s.toLowerCase().replace(/[-_]/g, ' ').replace(/\s+/g, ' ').trim() === norm)) {
                                player.skills.push(skill);
                            }
                        }
                    });
                });
            }
            if (headerText === 'ai playing styles' || headerText === 'ai playing style') {
                $(th).parent().nextAll('tr').each((j, row) => {
                    if ($(row).find('th').length > 0) return false;
                    $(row).find('td').each((k, td) => {
                        const aiStyle = $(td).text().trim();
                        if (aiStyle && aiStyle !== '-' && aiStyle.length > 2 && !player.aiPlayingStyles.includes(aiStyle)) {
                            player.aiPlayingStyles.push(aiStyle);
                        }
                    });
                });
            }
        });

        player.playstyle = (player.offensivePlaystyle && player.offensivePlaystyle !== 'Basic') 
            ? player.offensivePlaystyle 
            : (player.defensivePlaystyle || 'None');

        if (id.length >= 14) player.card_type = 'Featured';
        if (finalUrl.includes('epic=')) player.card_type = 'Epic';
        if (finalUrl.includes('featured=')) player.card_type = 'Featured';
        if (finalUrl.includes('potw')) player.card_type = 'POTW';
        player.cardType = player.card_type;

        if (player.card_type === 'POTW') player.maxLevel = 1;
    }

    // Fallback image
    if (!player.image) {
        $('img').each((i, img) => {
            const src = $(img).attr('src');
            if (src && (src.includes('img/card/') || src.includes('assets/img/card/'))) {
                let realImageUrl = src;
                if (!realImageUrl.startsWith('http')) {
                    realImageUrl = realImageUrl.replace(/^\.\//, '');
                    if (!realImageUrl.startsWith('/')) realImageUrl = '/' + realImageUrl;
                    realImageUrl = 'https://pesdb.net' + realImageUrl;
                }
                if (realImageUrl.includes('/f') || !player.image) {
                    player.image = realImageUrl;
                    if (realImageUrl.includes('/f')) return false;
                }
            }
        });
    }

    // Default card image fallback if still empty
    if (!player.image && id) {
        player.image = `https://pesdb.net/assets/img/card/f${id}.png`;
    }

    // Nationality Flag URL
    const nationalityLower = (player.nationality || '').toLowerCase();
    const countryEntry = Object.entries(countryCodeMap).find(([name]) => name.toLowerCase() === nationalityLower);
    const cc = countryEntry ? countryEntry[1] : null;
    player.nationality_flag_url = cc ? `https://flagsapi.com/${cc}/flat/64.png` : '';

    if (!player['Date Added']) {
        player['Date Added'] = extractDateFromId(id);
    }
    if (!player['Featured Players'] && packMeta?.name) {
        player['Featured Players'] = packMeta.name;
    }

    player.search_name = (player.name || '').normalize("NFD").replace(/[\u0300-\u036f]/g, "");

    return player;
}

/**
 * Scrapes a list of PESDB player URLs in rate-limit-safe batches (BATCH_SIZE = 2).
 */
async function scrapePlayersInBatches(playerUrls, packMeta = null) {
    const scrapedPlayers = [];
    const BATCH_SIZE = 2;
    const BATCH_DELAY_MS = 1200;

    for (let i = 0; i < playerUrls.length; i += BATCH_SIZE) {
        if (i > 0) {
            await new Promise(r => setTimeout(r, BATCH_DELAY_MS));
        }
        const batch = playerUrls.slice(i, i + BATCH_SIZE);
        const results = await Promise.all(batch.map(async pUrl => {
            try {
                return await scrapeSinglePlayer(pUrl, packMeta);
            } catch (err) {
                console.error(`[Scraper] Error scraping ${pUrl}:`, err.message);
                return null;
            }
        }));
        results.filter(Boolean).forEach(p => scrapedPlayers.push(p));
    }

    return scrapedPlayers;
}

/**
 * Extracts a formatted pack date (e.g. "26 Nov '26") from a pack title or URL slug.
 */
function extractPackDateFromText(text) {
    if (!text) return '';
    const match = text.match(/(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s*'?(\d{2})/i);
    if (match) {
        const day = parseInt(match[1], 10);
        const mon = match[2].charAt(0).toUpperCase() + match[2].slice(1, 3).toLowerCase();
        const yr = match[3].padStart(2, '0');
        return `${day} ${mon} '${yr}`;
    }
    return '';
}

/**
 * Scrapes an eFHUB player or pack URL using the Smart Hybrid Bridge:
 * - Player URL -> resolves directly via PESDB ?id=<id>
 * - Pack URL -> extracts pack metadata + {id, slug} pairs from eFHUB SSR HTML,
 *   then scrapes canonical PESDB player URLs in safe batches.
 */
async function scrapeEfhub(url) {
    console.log('[Scraper] Processing eFHUB URL:', url);
    const parsed = new URL(url);
    const pathname = parsed.pathname;

    // 1. Single Player URL (/players/<id> or /<lang>/players/<slug>-<id>)
    if (pathname.includes('/players/')) {
        const idMatch = pathname.match(/\/players\/(?:.*-)?(\d{5,})(?:\/|$)/) || url.match(/(?:id=|\/)(\d{5,})/);
        if (!idMatch) {
            throw new Error('Could not extract player ID from eFHUB URL: ' + url);
        }
        const playerId = idMatch[1];
        const pesdbUrl = `https://pesdb.net/efootball/?id=${playerId}`;
        console.log(`[Scraper] Resolved eFHUB player ${playerId} -> ${pesdbUrl}`);
        const player = await scrapeSinglePlayer(pesdbUrl);
        return [player];
    }

    // 2. Pack URL (/packs/<slug> or /<lang>/packs/<slug>)
    if (pathname.includes('/packs/')) {
        console.log('[Scraper] Fetching eFHUB Pack URL:', url);
        const { data: pkHtml } = await fetchWithRetry(url, { timeout: 20000 });
        const $pk = cheerio.load(pkHtml);
        const packName = $pk('h1').first().text().trim() || 'Featured Pack';
        const packDate = extractPackDateFromText(packName) || extractPackDateFromText(pathname.replace(/-/g, ' '));

        // Extract { id, slug } pairs from Next.js RSC payload so PESDB hits canonical URLs (1 HTTP hop, no redirect)
        const unescapedHtml = String(pkHtml).replace(/\\"/g, '"');
        const entriesById = new Map();
        const rscRe = /"id":"(\d{5,})"[^}]*?"slug":"([a-z0-9-]+)"/g;
        let match;
        while ((match = rscRe.exec(unescapedHtml)) !== null) {
            if (!entriesById.has(match[1])) {
                entriesById.set(match[1], match[2]);
            }
        }

        // Fallback: collect any /players/<id> links in DOM/HTML that didn't match the RSC pattern
        const rawIdRe = /\/players\/(\d{5,})/g;
        while ((match = rawIdRe.exec(String(pkHtml))) !== null) {
            if (!entriesById.has(match[1])) {
                entriesById.set(match[1], '');
            }
        }

        const pesdbUrls = Array.from(entriesById.entries()).map(([id, slug]) =>
            slug ? `https://pesdb.net/efootball/players/${slug}-${id}` : `https://pesdb.net/efootball/?id=${id}`
        );

        console.log(`[Scraper] Extracted ${pesdbUrls.length} players from eFHUB pack "${packName}". Scraping via PESDB...`);
        if (pesdbUrls.length === 0) return [];

        return await scrapePlayersInBatches(pesdbUrls, { name: packName, date: packDate });
    }

    throw new Error('Unsupported eFHUB URL format. Please provide an eFHUB player (/players/...) or pack (/packs/...) link.');
}

async function scrapePesdb(url) {
    console.log('[Scraper] Processing URL:', url);

    // 1. Single Player URL (/efootball/players/... or with ?id=)
    if (url.includes('/players/') || (url.includes('id=') && !url.includes('all=') && !url.includes('featured=') && !url.includes('epic='))) {
        const player = await scrapeSinglePlayer(url);
        return [player];
    }

    // 2. New Pack URL (/efootball/packs/...)
    if (url.includes('/packs/')) {
        console.log('[Scraper] Fetching Pack URL:', url);
        const { data: pkData } = await fetchWithRetry(url, { timeout: 15000 });
        const $pk = cheerio.load(pkData);
        const packName = $pk('h1').first().text().trim() || 'Featured Pack';
        const packDate = $pk('time').first().text().trim() || '';

        const playerUrls = [];
        $pk('.pack-player-grid article.home-player-card, article.home-player-card, .pack-player-grid a').each((i, el) => {
            const link = $pk(el).is('a') ? $pk(el).attr('href') : $pk(el).find('a').attr('href');
            if (link && link.includes('/players/')) {
                const fullUrl = link.startsWith('http') ? link : 'https://pesdb.net' + (link.startsWith('/') ? '' : '/') + link;
                if (!playerUrls.includes(fullUrl)) {
                    playerUrls.push(fullUrl);
                }
            }
        });

        console.log(`[Scraper] Found ${playerUrls.length} players in pack "${packName}". Scraping each...`);
        return await scrapePlayersInBatches(playerUrls, { name: packName, date: packDate });
    }

    // 3. Legacy list page / table.players
    console.log('[Scraper] Fetching Legacy List URL:', url);
    const { data } = await fetchWithRetry(url, { timeout: 15000 });

    const $ = cheerio.load(data);
    const playerLinks = [];

    // Check if new cards exist on the page
    $('.home-player-card a, .pack-player-grid a').each((i, el) => {
        const link = $(el).attr('href');
        if (link && link.includes('/players/')) {
            const fullUrl = link.startsWith('http') ? link : 'https://pesdb.net' + (link.startsWith('/') ? '' : '/') + link;
            if (!playerLinks.includes(fullUrl)) playerLinks.push(fullUrl);
        }
    });

    if (playerLinks.length > 0) {
        console.log(`[Scraper] Detected ${playerLinks.length} modern player cards. Scraping detail pages...`);
        return await scrapePlayersInBatches(playerLinks);
    }

    // Fallback: table.players
    const scrapedPlayers = [];
    let offColIdx = -1;
    let defColIdx = -1;
    $('table.players tr').first().find('th').each((i, el) => {
        const text = $(el).text().trim().toLowerCase();
        if (text.includes('def') && (text.includes('style') || text.includes('playing'))) {
            defColIdx = i;
        } else if (text.includes('playing style') || text.includes('style (att)') || text.includes('offensive') || text === 'playing style' || text === 'style') {
            offColIdx = i;
        }
    });

    $('table.players tr').each((i, el) => {
        if (i === 0) return;
        const tds = $(el).find('td');
        if (tds.length === 0) return;

        const aTag = tds.eq(1).find('a');
        const href = aTag.attr('href') || '';
        const idMatch = href.match(/id=(\d+)/) || href.match(/-(\d+)$/);

        if (idMatch) {
            const id = idMatch[1];
            const name = aTag.text().trim();
            const position = tds.eq(0).text().trim();
            const club = tds.eq(2).text().trim();
            const nationality = tds.eq(3).text().trim();

            let outsideOff = offColIdx !== -1 ? tds.eq(offColIdx).text().trim() : 'Basic';
            let outsideDef = defColIdx !== -1 ? tds.eq(defColIdx).text().trim() : 'Basic';
            if (!outsideOff || outsideOff === '-' || outsideOff === 'None') outsideOff = 'Basic';
            if (!outsideDef || outsideDef === '-' || outsideDef === 'None') outsideDef = 'Basic';

            let card_type = 'Normal';
            if (url.includes('featured=')) card_type = 'Featured';
            if (url.includes('epic=')) card_type = 'Epic';
            if (url.includes('potw')) card_type = 'POTW';

            const dateAdded = extractDateFromId(id);
            const featuredPack = extractFeaturedFromUrl(url);

            const isSpecialCard = id.length >= 10 && (id.startsWith('1') || id.startsWith('8'));
            const prefix = isSpecialCard ? 'f' : '';
            const suffix = isSpecialCard ? 'max.png' : '.png';
            const imageUrl = `https://pesdb.net/assets/img/card/${prefix}${id}${suffix}`;

            const cc = countryCodeMap[nationality];
            const flagUrl = cc ? `https://flagsapi.com/${cc}/flat/64.png` : '';

            scrapedPlayers.push({
                id,
                name,
                image: imageUrl,
                nationality,
                club,
                league: 'Other',
                position,
                secondaryPosition: '',
                card_type,
                cardType: card_type,
                search_name: name.normalize("NFD").replace(/[\u0300-\u036f]/g, ""),
                nationality_flag_url: flagUrl,
                club_original: club,
                club_badge_url: '',
                offensivePlaystyle: outsideOff,
                defensivePlaystyle: outsideDef,
                playstyle: outsideOff !== 'Basic' ? outsideOff : (outsideDef || 'None'),
                skills: [],
                aiPlayingStyles: [],
                height: '', weight: '', age: '', strongFoot: '',
                'Date Added': dateAdded,
                'Featured Players': featuredPack,
                'Weak Foot Usage': '', 'Weak Foot Accuracy': '',
                'Form': '', 'Injury Resistance': '',
                staticStats: {},
                physique: {},
                derivedPhysics: {},
                baseStats: {},
                maxStats: {},
                progressionAllocations: {},
                boosters: []
            });
        }
    });

    const urlObj = new URL(url);
    const baseUrl = urlObj.origin + urlObj.pathname;

    console.log(`[Scraper] Found ${scrapedPlayers.length} table players. Fetching details using base: ${baseUrl}`);

    const BATCH_SIZE = 2;
    for (let i = 0; i < scrapedPlayers.length; i += BATCH_SIZE) {
        if (i > 0) await new Promise(r => setTimeout(r, 1200));
        const batch = scrapedPlayers.slice(i, i + BATCH_SIZE);
        await Promise.all(batch.map(async (player) => {
            try {
                const detailUrl = `${baseUrl}?id=${player.id}`;
                const enriched = await scrapeSinglePlayer(detailUrl);
                Object.assign(player, enriched);
            } catch (err) {
                console.error(`[Scraper] Warning: Failed to fetch detail for ${player.name}:`, err.message);
            }
        }));
    }

    return scrapedPlayers;
}

function normalizeAndClassifyUrl(rawUrl) {
    let candidate = String(rawUrl || '').trim();
    if (!candidate) return null;
    if (!/^https?:\/\//i.test(candidate)) {
        candidate = 'https://' + candidate;
    }
    try {
        const parsed = new URL(candidate);
        const host = parsed.hostname.toLowerCase();
        if (host === 'pesdb.net' || host.endsWith('.pesdb.net')) {
            return { url: parsed.toString(), source: 'pesdb' };
        }
        if (host === 'efhub.com' || host.endsWith('.efhub.com')) {
            return { url: parsed.toString(), source: 'efhub' };
        }
    } catch (_) {}
    return null;
}

router.post('/', async (req, res) => {
    try {
        const { url, urls, saveToLocal = false } = req.body;
        console.log('[Scraper] Received request with body keys:', Object.keys(req.body || {}), 'saveToLocal:', saveToLocal);

        let inputUrls = urls || url || [];
        let rawTargetUrls = [];

        if (Array.isArray(inputUrls)) {
            rawTargetUrls = [...inputUrls];
        } else if (typeof inputUrls === 'string') {
            rawTargetUrls = inputUrls.split(/[\n,]/).map(u => u.trim()).filter(u => u);
        } else if (inputUrls) {
            rawTargetUrls = [String(inputUrls)];
        }

        if (!Array.isArray(rawTargetUrls)) {
            rawTargetUrls = [];
        }

        const targetEntries = rawTargetUrls.map(normalizeAndClassifyUrl).filter(Boolean);

        if (targetEntries.length === 0) {
            return res.status(400).json({ error: 'Please provide at least one valid PESDB or eFHUB URL.' });
        }

        let allScrapedPlayers = [];

        for (const entry of targetEntries) {
            try {
                const playersFromUrl = entry.source === 'efhub'
                    ? await scrapeEfhub(entry.url)
                    : await scrapePesdb(entry.url);
                allScrapedPlayers = [...allScrapedPlayers, ...playersFromUrl];
            } catch (err) {
                console.error(`[Scraper] Error scraping ${entry.url}:`, err.message);
            }
        }

        // Deduplicate if same player appeared multiple times
        const uniqueMap = new Map();
        allScrapedPlayers.forEach(p => uniqueMap.set(p.id, p));
        const scrapedPlayers = Array.from(uniqueMap.values());

        if (scrapedPlayers.length === 0) {
            return res.status(400).json({ error: 'No players could be scraped from the provided URL(s).' });
        }

        // Fast path: if caller does not need local file persistence (e.g. batch squad enrichment)
        if (!saveToLocal) {
            console.log(`[Scraper] Returning ${scrapedPlayers.length} scraped players directly (saveToLocal: false)`);
            return res.json({
                success: true,
                message: `Scraped ${scrapedPlayers.length} players successfully.`,
                players: scrapedPlayers
            });
        }

        console.log(`[Scraper] Scraped ${scrapedPlayers.length} players. Updating local DB...`);

        let newCount = 0;
        let updateCount = 0;

        try {
            let currentPlayers = [];
            if (fs.existsSync(dataPathServer)) {
                try {
                    const content = fs.readFileSync(dataPathServer, 'utf-8');
                    currentPlayers = JSON.parse(stripBOM(content));
                } catch (parseErr) {
                    console.error('[Scraper] Error parsing local DB, starting fresh:', parseErr.message);
                    currentPlayers = [];
                }
            }

            scrapedPlayers.forEach(p => {
                const index = currentPlayers.findIndex(existing => String(existing.id) === String(p.id));
                if (index !== -1) {
                    currentPlayers[index] = { ...currentPlayers[index], ...p };
                    updateCount++;
                } else {
                    currentPlayers.unshift(p);
                    newCount++;
                }
            });

            // Write to Server Data
            fs.writeFileSync(dataPathServer, JSON.stringify(currentPlayers, null, 2));

            // Write to Client Public Data
            if (fs.existsSync(path.dirname(dataPathClient))) {
                fs.writeFileSync(dataPathClient, JSON.stringify(currentPlayers, null, 2));
            }

            // Sync to Firestore Cloud Database if admin initialized
            try {
                const admin = require('firebase-admin');
                if (admin.apps && admin.apps.length > 0) {
                    const db = admin.firestore();
                    const batch = db.batch();
                    scrapedPlayers.forEach(p => {
                        const docRef = db.collection('global_database').doc(String(p.id));
                        batch.set(docRef, {
                            ...p,
                            search_name: (p.name || '').toLowerCase(),
                            lastUpdated: new Date().toISOString()
                        }, { merge: true });
                    });
                    await batch.commit();
                    console.log(`[Scraper] Synced ${scrapedPlayers.length} players to Firestore!`);
                }
            } catch (dbErr) {
                console.warn('[Scraper] Firestore Cloud sync note:', dbErr.message);
            }
        } catch (fsError) {
            console.warn('[Scraper] Could not save to local filesystem:', fsError.message);
            newCount = scrapedPlayers.length;
            updateCount = 0;
        }

        return res.json({
            success: true,
            message: `Scraped successfully. ${newCount} players added, ${updateCount} players updated.`,
            added: newCount,
            updated: updateCount,
            players: scrapedPlayers
        });

    } catch (err) {
        console.error('[Scraper] Error:', err);
        return res.status(500).json({ error: err.message || 'Server error during scraping.' });
    }
});

module.exports = router;
