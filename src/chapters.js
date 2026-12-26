export const STOPS = 6; // works in a drift chapter

const prefer = (list, test) => { const l = list.filter(test); return l.length ? l : list; };

/**
 * A chapter's stops: one work from each sixth of the mark's history, so time never runs backwards. They're dealt from
 * the works not shown yet, so the whole collection gets its turn; among those, an echo of the previous stop wins.
 * `works` is one mark's works, oldest first; `shown` is a Set of ids. A sixth that has all been shown is dealt afresh.
 */
export function chapterStops(works, shown) {
    const stops = [], edge = (i) => Math.round((i * works.length) / STOPS);
    for (let i = 0; i < STOPS; i++) {
        const sixth = works.slice(edge(i), edge(i + 1));
        if (sixth.every((w) => shown.has(w.data.id))) for (const w of sixth) shown.delete(w.data.id);
        let pool = sixth.filter((w) => !shown.has(w.data.id));
        const prev = stops.at(-1);
        if (prev) {
            pool = prefer(pool, (w) => w.data.year > prev.data.year);
            pool = prefer(pool, (w) => prev.echoes.includes(w) || w.echoes.includes(prev));
        }
        stops.push(pool[Math.floor(Math.random() * pool.length)]);
    }
    return stops;
}
