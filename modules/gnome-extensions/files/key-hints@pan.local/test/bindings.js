// gjs -m test/bindings.js
import {layerName, parse, readActions} from '../bindings.js';

const eq = (got, want) => {
    if (JSON.stringify(got) !== JSON.stringify(want))
        throw new Error(`${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};
eq(parse('<Super>q'), {layer: 'super', key: 'q'});
eq(parse('<Super><Shift>comma'), {layer: 'shift+super', key: ','});
eq(parse('<Primary><Shift><Super>1'), parse('<Super><Control><Shift>1'));
eq(parse('<Super>Above_Tab'), {layer: 'super', key: '`'});
eq(layerName(['super', 'ctrl']), parse('<Super><Primary>1').layer);

const actions = readActions(import.meta.url.replace('file://', '').replace('test/bindings.js', 'actions.tsv'));
eq(actions.filter(a => a.key.startsWith('switch-to-application-')).length, 9);
eq(actions.filter(a => a.label.length > 10), []);
print('ok');
