const path = require('path');
const axios = require('axios');

async function testScraperRoute() {
    try {
        console.log('Sending POST to http://localhost:5001/api/scrape ...');
        const res = await axios.post('http://localhost:5001/api/scrape', {
            url: 'https://pesdb.net/efootball/players/harry-kane-52903796586679'
        });
        console.log('Response status:', res.status);
        console.log('Result message:', res.data.message);
        const p = res.data.players[0];
        console.log('Scraped Kane POTW summary:', {
            id: p.id,
            name: p.name,
            card_type: p.card_type,
            maxLevel: p.maxLevel,
            rating: p.rating,
            baseOverall: p.baseOverall,
            databaseMaxOverall: p.databaseMaxOverall,
            position: p.position,
            secondaryPosition: p.secondaryPosition,
            physique: p.physique,
            derivedPhysics: p.derivedPhysics,
            boosters: p.boosters?.length,
            baseStatsSample: {
                offensive_awareness: p.baseStats?.offensive_awareness,
                finishing: p.baseStats?.finishing
            },
            maxStatsSample: {
                offensive_awareness: p.maxStats?.offensive_awareness,
                finishing: p.maxStats?.finishing
            }
        });
    } catch (err) {
        console.error('Error running test:', err.response?.data || err.message);
    }
}

testScraperRoute();
