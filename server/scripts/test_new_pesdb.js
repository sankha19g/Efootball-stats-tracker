const axios = require('axios');
const cheerio = require('cheerio');

async function test() {
    console.log('--- 1. Testing Single Player Scrape ---');
    const playerUrl = 'https://pesdb.net/efootball/players/harry-kane-52903796586679';
    const { data: pData } = await axios.get(playerUrl, {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
    });
    const $ = cheerio.load(pData);
    
    // Check embedded JSON
    const scriptJson = $('#player-progression-data').html();
    let jsonParsed = null;
    if (scriptJson) {
        try {
            jsonParsed = JSON.parse(scriptJson);
            console.log('✅ Found embedded #player-progression-data JSON!');
        } catch(e) {
            console.error('JSON parse error:', e.message);
        }
    }

    const idMatch = playerUrl.match(/-(\d+)$/) || playerUrl.match(/id=(\d+)/);
    const id = idMatch ? idMatch[1] : '';

    const name = jsonParsed?.compare?.playerName || $('#player-name').text().trim();
    const position = $('.player-hero-position').text().trim();
    const cardType = jsonParsed?.compare?.cardType || $('.player-hero-card-type').text().trim();
    const ovr = jsonParsed?.baseOverall || $('[data-current-overall]').text().trim();
    const maxOvr = jsonParsed?.databaseMaxOverall || $('[data-current-max]').text().trim();
    const offensivePlaystyle = jsonParsed?.compare?.attackingPlayingStyle || $('.playing-style-row strong').first().text().trim();
    const defensivePlaystyle = jsonParsed?.compare?.defensivePlayingStyle || $('.playing-style-row strong').last().text().trim();
    const nationality = jsonParsed?.compare?.nationality || $('.player-club-row span').first().text().trim();
    const club = jsonParsed?.compare?.teamName || $('.player-club-row span').last().text().trim();
    const pack = jsonParsed?.compare?.featuredName || $('.player-version-row a').first().text().trim();
    const image = $('[data-player-card-image]').attr('src');
    const skills = jsonParsed?.compare?.playerSkills || [];
    const aiStyles = jsonParsed?.compare?.aiPlayingStyles || [];
    const details = jsonParsed?.compare?.details || {};

    // Extract physical attributes from dl in hero or details
    const height = jsonParsed?.height || '';
    let weight = '';
    let age = '';
    let strongFoot = '';
    $('.player-hero-summary dl div').each((_, el) => {
        const dt = $(el).find('dt').text().trim().toLowerCase();
        const dd = $(el).find('dd').text().trim();
        if (dt === 'weight') weight = dd.replace(/[^0-9]/g, '');
        if (dt === 'age') age = dd;
        if (dt.includes('foot')) strongFoot = dd;
    });

    console.log('Player Result:', {
        id,
        name,
        position,
        cardType,
        rating: ovr,
        maxRating: maxOvr,
        offensivePlaystyle,
        defensivePlaystyle,
        nationality,
        club,
        height,
        weight,
        age,
        strongFoot,
        pack,
        image: image ? (image.startsWith('http') ? image : 'https://pesdb.net' + image) : '',
        details,
        skillsCount: skills.length,
        skills,
        aiStyles,
        baseStatsCount: jsonParsed?.baseStats ? Object.keys(jsonParsed.baseStats).length : 0,
        boosters: jsonParsed?.boosters
    });

    console.log('\n--- 2. Testing Pack Page Scrape ---');
    const packUrl = 'https://pesdb.net/efootball/packs/national-8-oct-26-2026-10-08';
    const { data: pkData } = await axios.get(packUrl, {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
    });
    const $pk = cheerio.load(pkData);
    const packName = $pk('h1').text().trim();
    const packType = $pk('.pack-detail-type').text().trim();
    const packDate = $pk('time').text().trim();
    
    const players = [];
    $pk('.pack-player-grid article.home-player-card').each((i, el) => {
        const link = $pk(el).find('a').attr('href');
        const img = $pk(el).find('img').attr('src');
        const pName = $pk(el).find('h2').text().trim();
        const pIdMatch = link?.match(/-(\d+)$/);
        players.push({
            id: pIdMatch ? pIdMatch[1] : '',
            name: pName,
            url: link ? 'https://pesdb.net' + link : '',
            image: img ? (img.startsWith('http') ? img : 'https://pesdb.net' + img) : ''
        });
    });

    console.log('\n--- 4. Testing Max Level Progression Calculation ---');
    // Test on Standard Harry Kane (has maxLevel ~28-35)
    const stdUrl = 'https://pesdb.net/efootball/players/harry-kane-47287';
    const { data: stdData } = await axios.get(stdUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
    });
    const $std = cheerio.load(stdData);
    const stdJson = JSON.parse($std('#player-progression-data').html());

    console.log('Standard Player:', {
        name: stdJson.compare.playerName,
        baseOverall: stdJson.baseOverall,
        databaseMaxOverall: stdJson.databaseMaxOverall,
        maxLevel: stdJson.maxLevel,
        boosters: stdJson.boosters
    });

    // Let's implement the pesdb progression optimization in node
    const positionWeights = {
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

    function calculateMaxStats(playerObj, managerProficiency = 88) {
        const catDefs = playerObj.categories || {};
        const allCatKeys = Object.keys(catDefs).filter(k => playerObj.position === 0 || !k.startsWith('gk_'));
        const availablePts = (playerObj.maxLevel - 1) * 2;

        function nextCost(val) {
            return Math.floor(Math.max(0, val) / 4) + 1;
        }

        function allocCost(val) {
            val = Math.max(0, Math.floor(val));
            const groups = Math.floor(val / 4);
            const rem = val % 4;
            return (groups + 1) * (2 * groups + rem);
        }

        function totalUsed(allocs) {
            return allCatKeys.reduce((tot, k) => tot + allocCost(allocs[k] || 0), 0);
        }

        function getStatsWithAllocs(allocs) {
            const res = { ...playerObj.baseStats };
            allCatKeys.forEach(k => {
                const amt = allocs[k] || 0;
                Object.keys(catDefs[k].stats || {}).forEach(st => {
                    res[st] = Math.min(99, (res[st] || 0) + amt);
                });
            });
            return res;
        }

        function getRawOvr(st) {
            const pos = playerObj.position;
            let tot = (playerObj.height - 136) * positionWeights.height[pos];
            Object.keys(playerObj.baseStats).forEach(s => {
                tot += (st[s] - 25) * positionWeights[s][pos];
            });
            const wf = Math.floor(59 * (playerObj.weakFootAccuracy || 2) / 3 + 40);
            tot += (wf - 25) * 4 + 500;
            return tot / 1000;
        }

        // Optimize points
        const allocs = {};
        allCatKeys.forEach(k => allocs[k] = 0);

        while (totalUsed(allocs) < availablePts) {
            const currentStats = getStatsWithAllocs(allocs);
            const currentOvr = getRawOvr(currentStats);
            const currentUsed = totalUsed(allocs);
            let bestKey = null;
            let bestGain = -1;

            allCatKeys.forEach(k => {
                const cost = nextCost(allocs[k]);
                if (currentUsed + cost > availablePts) return;
                const testAllocs = { ...allocs, [k]: allocs[k] + 1 };
                const gain = (getRawOvr(getStatsWithAllocs(testAllocs)) - currentOvr) / cost;
                if (gain > bestGain) {
                    bestGain = gain;
                    bestKey = k;
                }
            });

            if (!bestKey) break;
            allocs[bestKey]++;
        }

        // Apply training allocations
        const trainedStats = getStatsWithAllocs(allocs);
        const finalMaxStats = { ...trainedStats };

        // Apply Boosters
        (playerObj.boosters || []).forEach(b => {
            if (b.stats) {
                Object.keys(b.stats).forEach(st => {
                    if (finalMaxStats[st] !== undefined) {
                        finalMaxStats[st] = Math.min(99, finalMaxStats[st] + Number(b.stats[st]));
                    }
                });
            }
        });

        // Apply Manager Proficiency
        if (managerProficiency && playerObj.manager?.proficiencyThresholds) {
            const thresholds = playerObj.manager.proficiencyThresholds[String(managerProficiency)] || [40, 57, 85];
            Object.keys(finalMaxStats).forEach(st => {
                const initVal = Number(finalMaxStats[st]);
                const inc = thresholds.reduce((tot, th) => tot + (initVal >= Number(th) ? 1 : 0), 0);
                finalMaxStats[st] = Math.min(99, initVal + inc);
            });
        }

        const maxOvrCalculated = Math.floor(getRawOvr(finalMaxStats));

        return {
            allocations: allocs,
            trainedStats,
            finalMaxStats,
            calculatedMaxOvr: maxOvrCalculated
        };
    }

    const maxResult = calculateMaxStats(stdJson);
    console.log('Progression Allocations:', maxResult.allocations);
    console.log('Sample Base Stats vs Maxed Stats:');
    ['offensive_awareness', 'finishing', 'speed', 'acceleration', 'kicking_power', 'stamina'].forEach(st => {
        console.log(`  ${st}: Base ${stdJson.baseStats[st]} -> Maxed (Trained + Booster + Manager) = ${maxResult.finalMaxStats[st]}`);
    });
    console.log('\n--- 5. Testing Epic / Double Booster Player ---');
    const { data: packsData } = await axios.get('https://pesdb.net/efootball/packs/', {
        headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    const $packs = cheerio.load(packsData);
    const epicPack = [];
    $packs('a[href*="/efootball/packs/"]').each((i, el) => {
        const text = $packs(el).text();
        const href = $packs(el).attr('href');
        if (/epic|show time|big time/i.test(text) || /epic|show-time/i.test(href)) {
            epicPack.push({ text: text.trim(), href });
        }
    });

    if (epicPack.length > 0) {
        console.log('Found Epic/ShowTime Pack:', epicPack[0]);
        const packUrl = 'https://pesdb.net' + epicPack[0].href;
        const { data: pkData } = await axios.get(packUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
        const $pk = cheerio.load(pkData);
        const playerHref = $pk('.pack-player-grid a').first().attr('href');
        console.log('Player URL:', playerHref);

        if (playerHref) {
            const { data: pData } = await axios.get('https://pesdb.net' + playerHref, { headers: { 'User-Agent': 'Mozilla/5.0' } });
            const $p = cheerio.load(pData);
            const epicJson = JSON.parse($p('#player-progression-data').html());
            console.log('Epic/ShowTime Player Data:', {
                name: epicJson.compare.playerName,
                cardType: epicJson.compare.cardType,
                baseOverall: epicJson.baseOverall,
                databaseMaxOverall: epicJson.databaseMaxOverall,
                maxLevel: epicJson.maxLevel,
                boosters: epicJson.boosters
            });
            const epicMax = calculateMaxStats(epicJson, 88);
            console.log('Epic Progression Allocations:', epicMax.allocations);
            console.log('Epic Calculated Max Overall (with Manager 88 + Boosters):', epicMax.calculatedMaxOvr);
        }
    }
}

test().catch(console.error);
