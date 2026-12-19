// gjs -m test/offset.js
import {offsetText} from '../offset.js';

const cases = {
    '-270': '4 h 30 min behind you',
    '-210': '3 h 30 min behind you',
    '0': 'same time as you',
    '60': '1 h ahead of you',
    '-45': '45 min behind you',
};
for (const [minutes, want] of Object.entries(cases)) {
    const got = offsetText(Number(minutes));
    if (got !== want)
        throw new Error(`${minutes}: ${got}, want ${want}`);
}
print('ok');
