// "4 h 30 min behind you" for a zone `minutes` ahead of (or behind) the local one.
export function offsetText(minutes) {
    if (minutes === 0)
        return 'same time as you';
    const total = Math.abs(minutes), h = Math.floor(total / 60), m = total % 60;
    const span = [h && `${h} h`, m && `${m} min`].filter(Boolean).join(' ');
    return `${span} ${minutes < 0 ? 'behind' : 'ahead of'} you`;
}
