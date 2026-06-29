import * as cheerio from "cheerio";
import type {Overview, Match, Player, Tipp, BonusOverview, BonusFrage, BonusPlayer, BonusAntwort} from "@/types/kicktipp";

const BASE_URL = "https://www.kicktipp.de";
const USER_AGENT =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

const KO_LABELS: Record<string, number> = {
    Sechzehntelfinale: 11,
    Achtelfinale: 12,
    Viertelfinale: 13,
    Halbfinale: 14,
    Finale: 15,
};

export async function fetchCurrentSpieltag(
    group: string,
    saisonId: number
): Promise<number> {
    const url = `${BASE_URL}/${group}/tippuebersicht?tippsaisonId=${saisonId}`;
    const resp = await fetch(url, {
        headers: {"User-Agent": USER_AGENT},
        next: {revalidate: 300},
    });
    if (!resp.ok) return 1;

    const html = await resp.text();
    const $ = cheerio.load(html);
    const label = $("a.dropdowntitle").first().text().trim();

    const numbered = label.match(/^(\d+)\./);
    if (numbered) return parseInt(numbered[1]);

    return KO_LABELS[label] ?? 1;
}

function limitTo8Games(overview: Overview): Overview {
    if (overview.spiele.length <= 8) return overview;

    const lastPlayedIndex = overview.spiele.reduce(
        (acc, s, i) => (s.ergebnis !== null ? i : acc),
        -1
    );
    const end = lastPlayedIndex >= 0 ? lastPlayedIndex : 7;
    const start = Math.max(0, end - 7);
    const games = overview.spiele.slice(start, start + 8);
    const ids = new Set(games.map(s => s.spielId));

    return {
        ...overview,
        spiele: games,
        rangliste: overview.rangliste.map(p => ({
            ...p,
            tipps: p.tipps.filter(t => ids.has(t.spielId)),
        })),
        spieltagBoundaryIndex: overview.spieltagBoundaryIndex !== undefined
            ? overview.spieltagBoundaryIndex - start
            : undefined,
    };
}

export async function fetchLiveOverview(
    group: string,
    saisonId: number
): Promise<Overview> {
    const currentSpieltag = await fetchCurrentSpieltag(group, saisonId);

    // KO phase: only show current KO round, never mix with group phase
    if (currentSpieltag >= 11) {
        const overview = await fetchOverview(group, saisonId, currentSpieltag);
        return limitTo8Games(overview);
    }

    const current = await fetchOverview(group, saisonId, currentSpieltag);
    const currentPlayed = current.spiele.filter(s => s.ergebnis !== null);

    // Current spieltag already has 8 played games, or it's the first spieltag
    if (currentPlayed.length >= 8 || currentSpieltag === 1) {
        const last8 = currentPlayed.slice(-8);
        return filterToGames(current, last8);
    }

    // Need to supplement from previous spieltag
    const needed = 8 - currentPlayed.length;
    const prev = await fetchOverview(group, saisonId, currentSpieltag - 1);
    const prevPlayed = prev.spiele.filter(s => s.ergebnis !== null);
    const prevFill = prevPlayed.slice(-needed);

    const combinedGames = [...prevFill, ...currentPlayed];

    // Build name→tippMap for previous spieltag players
    const prevTippsByName = new Map<string, Map<string, Tipp>>();
    for (const player of prev.rangliste) {
        prevTippsByName.set(player.name, new Map(player.tipps.map(t => [t.spielId, t])));
    }

    const prevGameIds = new Set(prevFill.map(s => s.spielId));

    const combinedRangliste = current.rangliste.map(player => {
        const prevMap = prevTippsByName.get(player.name) ?? new Map<string, Tipp>();
        const tipps = combinedGames.map(game => {
            if (prevGameIds.has(game.spielId)) {
                return prevMap.get(game.spielId) ?? emptyTipp(game);
            }
            return player.tipps.find(t => t.spielId === game.spielId) ?? emptyTipp(game);
        });
        return {...player, tipps};
    });

    return {
        ...current,
        spieltagLabel: `${current.spieltagLabel} – Live`,
        spiele: combinedGames,
        rangliste: combinedRangliste,
        spieltagBoundaryIndex: prevFill.length,
    };
}

function filterToGames(overview: Overview, games: Match[]): Overview {
    const ids = new Set(games.map(s => s.spielId));
    return {
        ...overview,
        spiele: games,
        rangliste: overview.rangliste.map(p => ({
            ...p,
            tipps: p.tipps.filter(t => ids.has(t.spielId)),
        })),
    };
}

function emptyTipp(game: Match): Tipp {
    return {spielId: game.spielId, heim: game.heim, gast: game.gast, tipp: null, punkte: 0, korrekt: false};
}

export async function fetchOverview(
    group: string,
    saisonId: number,
    spieltag: number
): Promise<Overview> {
    const url = `${BASE_URL}/${group}/tippuebersicht?tippsaisonId=${saisonId}&spieltagIndex=${spieltag}`;
    const resp = await fetch(url, {
        headers: {"User-Agent": USER_AGENT},
        next: {revalidate: 55},
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

    const html = await resp.text();
    const overview = parseOverview(html, group, saisonId, spieltag);
    return spieltag >= 11 ? limitTo8Games(overview) : overview;
}

function parseOverview(
    html: string,
    group: string,
    saisonId: number,
    spieltag: number
): Overview {
    const $ = cheerio.load(html);

    const spieltagLabel = $("a.dropdowntitle").first().text().trim();
    const matches = parseMatches($);
    const rangliste = parseRankings($, matches);

    return {
        gruppe: group,
        tippsaisonId: saisonId,
        spieltagIndex: spieltag,
        spieltagLabel,
        abgerufenAm: new Date().toISOString(),
        spiele: matches,
        rangliste,
    };
}

function parseMatches($: cheerio.CheerioAPI): Match[] {
    const matches: Match[] = [];

    $("#ranking thead th.ereignis").each((_, th) => {
        const $th = $(th);
        const boxes = $th.find("div.headerbox");
        if (boxes.length < 2) return;

        const heim = $(boxes[0]).text().trim();
        const gast = $(boxes[1]).text().trim();

        const heimScore = $th.find(".kicktipp-heim").first().text().trim();
        const gastScore = $th.find(".kicktipp-gast").first().text().trim();
        const ergebnis = /^\d+$/.test(heimScore) && /^\d+$/.test(gastScore)
            ? `${heimScore}:${gastScore}`
            : null;

        const href = $th.find("a").attr("href") || "";
        const m = href.match(/tippspielId=(\d+)/);

        matches.push({spielId: m?.[1] ?? "", heim, gast, ergebnis});
    });

    return matches;
}

export async function fetchBonusOverview(
    group: string,
    saisonId: number
): Promise<BonusOverview> {
    const url = `${BASE_URL}/${group}/bonusuebersicht?tippsaisonId=${saisonId}`;
    const resp = await fetch(url, {
        headers: {"User-Agent": USER_AGENT},
        next: {revalidate: 300},
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

    const html = await resp.text();
    return parseBonusOverview(html, group, saisonId);
}

function parseBonusOverview(html: string, group: string, saisonId: number): BonusOverview {
    const $ = cheerio.load(html);
    const fragen = parseBonusFragen($);
    const rangliste = parseBonusRankings($, fragen);
    return {
        gruppe: group,
        tippsaisonId: saisonId,
        abgerufenAm: new Date().toISOString(),
        fragen,
        rangliste,
    };
}

function parseBonusFragen($: cheerio.CheerioAPI): BonusFrage[] {
    const fragen: BonusFrage[] = [];
    let index = 0;

    $("#ranking thead th").each((_, th) => {
        const $th = $(th);
        const cls = $th.attr("class") || "";
        if (!cls.match(/\bfrage\d+\b/) && !cls.match(/\bereignis\d+\b/)) return;

        const boxes = $th.find("div.headerbox");
        if (boxes.length === 0) return;

        const text = $(boxes[0]).text().trim();
        const raw = boxes.length > 1 ? $(boxes[1]).text().trim() : null;
        const ergebnis = raw && raw !== "?" && raw !== "" ? raw : null;

        fragen.push({fragId: `${index}`, text, ergebnis});
        index++;
    });

    return fragen;
}

function parseBonusRankings($: cheerio.CheerioAPI, fragen: BonusFrage[]): BonusPlayer[] {
    const rangliste: BonusPlayer[] = [];

    $("#ranking tbody tr.teilnehmer").each((_, row) => {
        const $row = $(row);

        const position = $row.find("td.position div").text().trim().replace(".", "");

        const diffTd = $row.find("td.positionsdifferenz");
        const diffClasses = diffTd.attr("class") || "";
        let differenz = "0";
        if (diffClasses.includes("position-icon-up")) {
            differenz = `+${diffTd.find("span.d1, span.d2").text().trim()}`;
        } else if (diffClasses.includes("position-icon-down")) {
            differenz = `-${diffTd.find("span.d1, span.d2").text().trim()}`;
        }

        const name = $row.find("div.mg_name").text().trim();

        const antworten: BonusAntwort[] = fragen.map((frage, i) => {
            const cell = $row.find(`td.frage${i}, td.ereignis${i}`).first();
            if (!cell.length) return {fragId: frage.fragId, antwort: null, punkte: 0, korrekt: false};

            const punkte = parseInt(cell.find("sub.p").text().trim()) || 0;
            cell.find("sub").remove();
            const antwort = cell.text().trim() || null;
            const korrekt = /\bt\b/.test(cell.attr("class") || "");

            return {fragId: frage.fragId, antwort, punkte, korrekt};
        });

        const bonuspunkte = parseInt($row.find("td.bonuspunkte, td.bonus").text().trim()) || 0;
        const gesamtpunkte = parseInt($row.find("td.gesamtpunkte").text().trim()) || 0;

        rangliste.push({position, differenz, name, antworten, bonuspunkte, gesamtpunkte});
    });

    return rangliste;
}

function parseRankings(
    $: cheerio.CheerioAPI,
    matches: Match[]
): Player[] {
    const rangliste: Player[] = [];

    $("#ranking tbody tr.teilnehmer").each((_, row) => {
        const $row = $(row);

        const position = $row.find("td.position div").text().trim().replace(".", "");

        const diffTd = $row.find("td.positionsdifferenz");
        const diffClasses = diffTd.attr("class") || "";
        let differenz = "0";
        if (diffClasses.includes("position-icon-up")) {
            const v = diffTd.find("span.d1, span.d2").text().trim();
            differenz = `+${v}`;
        } else if (diffClasses.includes("position-icon-down")) {
            const v = diffTd.find("span.d1, span.d2").text().trim();
            differenz = `-${v}`;
        }

        const name = $row.find("div.mg_name").text().trim();
        const tipps: Tipp[] = matches.map((match, i) => {
            const tippTd = $row.find(`td.ereignis${i}`);
            if (!tippTd.length) {
                return {
                    spielId: match.spielId,
                    heim: match.heim,
                    gast: match.gast,
                    tipp: null,
                    punkte: 0,
                    korrekt: false
                };
            }

            const punkte = parseInt(tippTd.find("sub.p").text().trim()) || 0;
            tippTd.find("sub").remove();
            const tipp = tippTd.text().trim() || null;
            const cls = tippTd.attr("class") || "";
            const korrekt = /\bt\b/.test(cls);

            return {spielId: match.spielId, heim: match.heim, gast: match.gast, tipp, punkte, korrekt};
        });

        const spieltagspunkte = parseInt($row.find("td.spieltagspunkte").text().trim()) || 0;
        const bonuspunkte = parseInt($row.find("td.bonus").text().trim()) || 0;
        const siege = $row.find("td.siege").text().trim();
        const gesamtpunkte = parseInt($row.find("td.gesamtpunkte").text().trim()) || 0;

        rangliste.push({
            position,
            differenz,
            name,
            tipps,
            spieltagspunkte,
            bonuspunkte,
            siege,
            gesamtpunkte
        });
    });

    return rangliste;
}
