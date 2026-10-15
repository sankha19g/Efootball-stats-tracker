const axios = require('axios');

async function testPackScrape() {
    try {
        console.log('Testing pack scrape via POST /api/scrape...');
        const res = await axios.post('http://localhost:5001/api/scrape', {
            url: 'https://pesdb.net/efootball/packs/national-8-oct-26-2026-10-08'
        }, { timeout: 60000 });
        console.log('Response:', res.data.message);
        console.log(`Scraped ${res.data.players?.length} players!`);
        if (res.data.players?.length > 0) {
            const p = res.data.players[0];
            console.log('First player in pack:', {
                name: p.name,
                card_type: p.card_type,
                position: p.position,
                rating: p.rating,
                secondaryPosition: p.secondaryPosition,
                featuredPack: p['Featured Players'],
                dateAdded: p['Date Added'],
                physiqueKeys: Object.keys(p.physique || {}).length,
                derivedPhysicsKeys: Object.keys(p.derivedPhysics || {}).length
            });
        }
    } catch (err) {
        console.error('Pack test failed:', err.response?.data || err.message);
    }
}

testPackScrape();
