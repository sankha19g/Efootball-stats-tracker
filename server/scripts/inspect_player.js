const axios = require('axios');
const cheerio = require('cheerio');

async function inspect() {
    const url = 'https://pesdb.net/efootball/players/harry-kane-52903796586679';
    const { data } = await axios.get(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
    });
    const $ = cheerio.load(data);
    const jsonStr = $('#player-progression-data').html();
    const json = JSON.parse(jsonStr);

    console.log('Top-level JSON keys:', Object.keys(json));
    console.log('compare keys:', Object.keys(json.compare || {}));
    if (json.compare?.staticStats) {
        console.log('compare.staticStats:', json.compare.staticStats);
    }
    console.log('HTML secondary positions:');
    $('.position-familiarity-list dt, .position-familiarity-list dd, [class*="position"]').each((i, el) => {
        const text = $(el).text().trim();
        if (text.toLowerCase().includes('position') || text.toLowerCase().includes('secondary')) {
            console.log(`[${el.tagName}.${$(el).attr('class')}]:`, text);
        }
    });

    // Also check position diagram or familiarity elements
    $('dl dt').each((i, el) => {
        const t = $(el).text().trim();
        if (t.toLowerCase().includes('secondary') || t.toLowerCase().includes('position')) {
            console.log('DT match:', t, '-> DD:', $(el).next('dd').text().trim());
        }
    });

    // Let's check physics / physique in HTML or JSON
    console.log('Physique in JSON:', {
        physique: json.physique,
        physics: json.physics,
        staticStats: json.compare?.staticStats
    });
}

inspect().catch(console.error);
