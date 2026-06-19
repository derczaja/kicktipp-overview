#!/usr/bin/env python3
"""Lädt die Tippübersicht von kicktipp.de und speichert sie als JSON."""

import json
import sys
from datetime import datetime

import requests
from bs4 import BeautifulSoup

BASE_URL = "https://www.kicktipp.de"
DEFAULT_GROUP = "de-7"
DEFAULT_SEASON_ID = 4287545
DEFAULT_SPIELTAG = 3


def fetch_overview(group: str, saison_id: int, spieltag: int) -> dict:
    url = f"{BASE_URL}/{group}/tippuebersicht"
    params = {"tippsaisonId": saison_id, "spieltagIndex": spieltag}
    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/120.0.0.0 Safari/537.36"
        )
    }

    resp = requests.get(url, params=params, headers=headers, timeout=15)
    resp.raise_for_status()
    return parse_overview(resp.text, group, saison_id, spieltag)


def parse_overview(html: str, group: str, saison_id: int, spieltag: int) -> dict:
    soup = BeautifulSoup(html, "html.parser")

    matches = _parse_matches(soup)
    rankings = _parse_rankings(soup, matches)

    return {
        "gruppe": group,
        "tippsaisonId": saison_id,
        "spieltagIndex": spieltag,
        "abgerufen_am": datetime.now().isoformat(timespec="seconds"),
        "spiele": matches,
        "rangliste": rankings,
    }


def _parse_matches(soup: BeautifulSoup) -> list[dict]:
    matches = []
    ranking_table = soup.find("table", id="ranking")
    if not ranking_table:
        return matches

    for th in ranking_table.select("thead th.ereignis"):
        home_boxes = th.select("div.headerbox")
        if len(home_boxes) < 3:
            continue

        heim = home_boxes[0].get_text(strip=True)
        gast = home_boxes[1].get_text(strip=True)

        ergebnis_heim = th.select_one(".kicktipp-heim")
        ergebnis_gast = th.select_one(".kicktipp-gast")
        ergebnis = None
        if ergebnis_heim and ergebnis_gast:
            ergebnis = f"{ergebnis_heim.get_text(strip=True)}:{ergebnis_gast.get_text(strip=True)}"

        link = th.find("a")
        spiel_id = None
        if link:
            href = link.get("href", "")
            for part in href.split("&"):
                if "tippspielId=" in part:
                    spiel_id = part.split("=")[1]

        matches.append({"spielId": spiel_id, "heim": heim, "gast": gast, "ergebnis": ergebnis})

    return matches


def _parse_rankings(soup: BeautifulSoup, matches: list[dict]) -> list[dict]:
    rankings = []
    ranking_table = soup.find("table", id="ranking")
    if not ranking_table:
        return rankings

    for row in ranking_table.select("tbody tr.teilnehmer"):
        pos_td = row.select_one("td.position div")
        position = pos_td.get_text(strip=True).rstrip(".") if pos_td else None

        diff_td = row.select_one("td.positionsdifferenz")
        if diff_td:
            if "position-icon-up" in diff_td.get("class", []):
                diff_val = diff_td.select_one("span.d1, span.d2")
                differenz = f"+{diff_val.get_text(strip=True)}" if diff_val else "+?"
            elif "position-icon-down" in diff_td.get("class", []):
                diff_val = diff_td.select_one("span.d1, span.d2")
                differenz = f"-{diff_val.get_text(strip=True)}" if diff_val else "-?"
            else:
                differenz = "0"
        else:
            differenz = None

        name_div = row.select_one("div.mg_name")
        name = name_div.get_text(strip=True) if name_div else None

        tipps = []
        for i, spiel in enumerate(matches):
            tipp_td = row.select_one(f"td.ereignis{i}")
            if not tipp_td:
                tipps.append({"spielId": spiel["spielId"], "tipp": None, "punkte": None, "korrekt": False})
                continue

            raw = tipp_td.get_text(separator=" ", strip=True)
            punkte_sub = tipp_td.select_one("sub.p")
            punkte = int(punkte_sub.get_text(strip=True)) if punkte_sub else 0

            # Remove the points sub-text to get just the tipp
            if punkte_sub:
                punkte_sub.decompose()
            tipp = tipp_td.get_text(strip=True)

            korrekt = "nw t " in (tipp_td.get("class", " ".join([])) if isinstance(tipp_td.get("class"), str) else " ".join(tipp_td.get("class", [])))

            tipps.append({
                "spielId": spiel["spielId"],
                "heim": spiel["heim"],
                "gast": spiel["gast"],
                "tipp": tipp if tipp else None,
                "punkte": punkte,
                "korrekt": korrekt,
            })

        sp_td = row.select_one("td.spieltagspunkte")
        spieltagspunkte = int(sp_td.get_text(strip=True)) if sp_td else None

        bonus_td = row.select_one("td.bonus")
        bonus = int(bonus_td.get_text(strip=True)) if bonus_td else None

        siege_td = row.select_one("td.siege")
        siege = siege_td.get_text(strip=True) if siege_td else None

        gesamt_td = row.select_one("td.gesamtpunkte")
        gesamtpunkte = int(gesamt_td.get_text(strip=True)) if gesamt_td else None

        ist_sieger = "sptsieger" in row.get("class", [])

        rankings.append({
            "position": position,
            "differenz": differenz,
            "name": name,
            "spieltagssieger": ist_sieger,
            "tipps": tipps,
            "spieltagspunkte": spieltagspunkte,
            "bonuspunkte": bonus,
            "siege": siege,
            "gesamtpunkte": gesamtpunkte,
        })

    return rankings


def main():
    group = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_GROUP
    saison_id = int(sys.argv[2]) if len(sys.argv) > 2 else DEFAULT_SEASON_ID
    spieltag = int(sys.argv[3]) if len(sys.argv) > 3 else DEFAULT_SPIELTAG

    print(f"Lade Spieltag {spieltag} für Gruppe '{group}' (Saison {saison_id})...")
    data = fetch_overview(group, saison_id, spieltag)

    output_file = f"uebersicht_spieltag{spieltag}.json"
    with open(output_file, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

    print(f"Gespeichert: {output_file}")
    print(f"  {len(data['spiele'])} Spiele, {len(data['rangliste'])} Teilnehmer")
    if data["rangliste"]:
        leader = data["rangliste"][0]
        print(f"  Führend: {leader['name']} mit {leader['gesamtpunkte']} Gesamtpunkten")


if __name__ == "__main__":
    main()
