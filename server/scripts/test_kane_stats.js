const axios = require('axios');
const cheerio = require('cheerio');

async function testStats() {
    const url = 'https://pesdb.net/efootball/players/harry-kane-52903796586679';
    const { data } = await axios.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const $ = cheerio.load(data);
    const json = JSON.parse($('#player-progression-data').html());

    console.log('--- Kane POTW ---');
    console.log('baseOverall:', json.baseOverall);
    console.log('databaseMaxOverall:', json.databaseMaxOverall);
    console.log('maxLevel:', json.maxLevel);
    console.log('cardType:', json.compare.cardType);
    console.log('boosters:', json.boosters);

    // Let's test standard Kane or an Epic
    const stdUrl = 'https://pesdb.net/efootball/players/harry-kane-47287';
    const { data: stdData } = await axios.get(stdUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const $std = cheerio.load(stdData);
    const stdJson = JSON.parse($std('#player-progression-data').html());

    console.log('\n--- Kane Standard ---');
    console.log('baseOverall:', stdJson.baseOverall);
    console.log('databaseMaxOverall:', stdJson.databaseMaxOverall);
    console.log('maxLevel:', stdJson.maxLevel);

    // Secondary position check on Kane POTW
    let secPositions = '';
    $('.position-familiarity-list dt').each((i, el) => {
        if ($(el).text().trim().toLowerCase().includes('secondary')) {
            secPositions = $(el).next('dd').text().trim();
        }
    });
    console.log('Scraped Secondary Positions:', secPositions);
    const primary = $('.player-hero-position').text().trim() || json.positions?.[json.position] || 'CF';
    const secFiltered = secPositions
        .split(',')
        .map(s => s.trim())
        .filter(s => s && s.toUpperCase() !== primary.toUpperCase())
        .join(', ');
    console.log(`Primary: ${primary}, Filtered Secondary: "${secFiltered}"`);
}

testStats().catch(console.error);
