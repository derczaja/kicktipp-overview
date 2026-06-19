import * as cheerio from "cheerio";
import type {Overview, Match, Player, Tipp} from "@/types/kicktipp";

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
    return parseOverview(html, group, saisonId, spieltag);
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
        const spieltagssieger = ($row.attr("class") || "").includes("sptsieger");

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
            spieltagssieger,
            tipps,
            spieltagspunkte,
            bonuspunkte,
            siege,
            gesamtpunkte
        });
    });

    return rangliste;
}
