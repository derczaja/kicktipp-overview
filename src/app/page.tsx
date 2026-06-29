"use client";

import {useEffect, useState, useCallback, useRef} from "react";
import type {Overview, Tipp, Match, Player, BonusOverview, BonusPlayer, BonusFrage} from "@/types/kicktipp";

const SPIELTAG_TABS = [
    {index: 1}, {index: 2}, {index: 3}, {index: 4}, {index: 5},
    {index: 6}, {index: 7}, {index: 8}, {index: 9}, {index: 10},
];
const KO_TABS = [
    {index: 11, label: "1/16"},
    {index: 12, label: "1/8"},
    {index: 13, label: "VF"},
    {index: 14, label: "HF"},
    {index: 15, label: "Finale"},
];

const REFRESH_INTERVAL = 300;

function tippCellClass(t: Tipp, matchErgebnis: string | null): string {
    if (!t.tipp) return "bg-gray-100 text-gray-300";
    if (t.tipp === "-:-" || matchErgebnis === null) return "bg-gray-200 text-gray-500";
    if (!t.korrekt) return "bg-red-100 text-black";
    if (t.punkte >= 4) return "bg-green-600 text-black";
    if (t.punkte >= 3) return "bg-green-400 text-black";
    return "bg-yellow-300 text-black";
}

function DiffBadge({diff}: { diff: string }) {
    if (diff.startsWith("+"))
        return <span className="text-green-600 font-bold">▲{diff.slice(1)}</span>;
    if (diff.startsWith("-"))
        return <span className="text-red-500 font-bold">▼{diff.slice(1)}</span>;
    return <span className="text-gray-300">–</span>;
}

function CountdownRing({seconds}: { seconds: number }) {
    const r = 8;
    const circ = 2 * Math.PI * r;
    const dash = circ * (seconds / REFRESH_INTERVAL);
    return (
        <div className="relative inline-flex items-center justify-center" title={`Refresh in ${seconds}s`}>
            <svg width="22" height="22" className="-rotate-90">
                <circle cx="11" cy="11" r={r} fill="none" stroke="#e5e7eb" strokeWidth="2"/>
                <circle cx="11" cy="11" r={r} fill="none" stroke="#3b82f6" strokeWidth="2"
                        strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"/>
            </svg>
            <span className="absolute text-[8px] font-mono text-gray-500">{seconds}</span>
        </div>
    );
}

function RankingTable({players, spiele, boundaryIndex}: {
    players: Player[];
    spiele: Match[];
    boundaryIndex?: number
}) {
    return (
        <table className="w-full text-[11px] border-collapse table-fixed">
            <thead className="sticky top-0 z-10">
            <tr className="bg-gray-100 border-b-2 border-gray-300">
                <th className="sticky left-0 z-20 bg-gray-100 text-right text-gray-500 font-semibold px-1.5 py-1 w-8 border-r border-gray-200">
                    #
                </th>
                <th className="sticky left-8 z-20 bg-gray-100 text-center text-gray-500 font-semibold px-1 py-1 w-8 border-r border-gray-200">
                    ±
                </th>
                <th className="sticky left-16 z-20 bg-gray-100 text-left text-gray-600 font-semibold px-2 py-1 w-32 border-r border-gray-200">
                    Name
                </th>
                {spiele.map((s, i) => (
                    <th key={s.spielId}
                        className={["text-center text-gray-500 font-semibold px-0.5 py-0.5 w-[52px]", i === boundaryIndex ? "border-l-2 border-l-gray-200" : ""].join(" ")}>
                        <div className="text-gray-600 leading-tight text-[9px] break-all">{s.heim}:{s.gast}</div>
                        <div
                            className={["font-bold leading-tight", s.ergebnis ? "text-gray-800" : "text-gray-300"].join(" ")}>
                            {s.ergebnis ?? "–:–"}
                        </div>
                    </th>
                ))}
                <th className="text-center text-blue-600 font-bold px-1.5 py-1 w-9 border-l border-gray-200">P</th>
                <th className="text-center text-gray-500 font-semibold px-1.5 py-1 w-7">B</th>
                <th className="text-center text-gray-800 font-bold px-1.5 py-1 w-9 border-l border-gray-200">G</th>
            </tr>
            </thead>
            <tbody>
            {players.map((p, i) => (
                <tr
                    key={p.name + p.position}
                    className={[
                        "border-b border-gray-100 hover:bg-blue-50 transition-colors",
                        i % 2 === 1 ? "bg-gray-50/60" : "bg-white",
                    ].join(" ")}
                >
                    <td className="sticky left-0 z-10 bg-inherit text-right text-gray-400 font-mono px-1.5 py-[3px] border-r border-gray-100">
                        {p.position}.
                    </td>
                    <td className="sticky left-8 z-10 bg-inherit text-center px-1 py-[3px] border-r border-gray-100">
                        <DiffBadge diff={p.differenz}/>
                    </td>
                    <td className="sticky left-16 z-10 bg-inherit px-2 py-[3px] border-r border-gray-200 max-w-[128px]">
                        <div className="flex items-center gap-1 min-w-0">
                            <span className="font-medium truncate">{p.name}</span>
                        </div>
                    </td>
                    {p.tipps.map((t, i) => {
                        const ergebnis = spiele[i]?.ergebnis ?? null;
                        const showPunkte = t.tipp !== null && t.tipp !== "-:-" && ergebnis !== null;
                        return (
                            <td key={t.spielId}
                                className={["px-0.5 py-[3px] text-center", i === boundaryIndex ? "border-l-2 border-l-gray-200" : ""].join(" ")}>
                                <div
                                    className={["inline-flex flex-col items-center rounded px-1 py-0.5 min-w-[44px]", tippCellClass(t, ergebnis)].join(" ")}>
                                    <span className="font-mono font-semibold leading-tight">{t.tipp ?? "–"}</span>
                                    <span
                                        className={["text-[9px] leading-none opacity-70", !showPunkte ? "invisible" : ""].join(" ")}>{t.punkte}P</span>
                                </div>
                            </td>
                        );
                    })}
                    <td className="text-center px-1.5 py-[3px] font-semibold text-blue-700 border-l border-gray-200">
                        {p.spieltagspunkte}
                    </td>
                    <td className="text-center px-1.5 py-[3px] text-gray-500">
                        {p.bonuspunkte}
                    </td>
                    <td className="text-center px-1.5 py-[3px] font-bold text-gray-900 border-l border-gray-200">
                        {p.gesamtpunkte}
                    </td>
                </tr>
            ))}
            </tbody>
        </table>
    );
}

function bonusCellClass(antwort: string | null, ergebnis: string | null, korrekt: boolean): string {
    if (!antwort) return "bg-gray-100 text-gray-300";
    if (ergebnis === null) return "bg-gray-200 text-gray-600";
    if (korrekt) return "bg-green-600 text-black";
    return "bg-red-100 text-black";
}

function BonusTable({players, fragen}: { players: BonusPlayer[]; fragen: BonusFrage[] }) {
    return (
        <table className="w-full text-[11px] border-collapse table-fixed">
            <thead className="sticky top-0 z-10">
            <tr className="bg-gray-100 border-b-2 border-gray-300">
                <th className="sticky left-0 z-20 bg-gray-100 text-right text-gray-500 font-semibold px-1.5 py-1 w-8 border-r border-gray-200">#</th>
                <th className="sticky left-8 z-20 bg-gray-100 text-center text-gray-500 font-semibold px-1 py-1 w-8 border-r border-gray-200">±</th>
                <th className="sticky left-16 z-20 bg-gray-100 text-left text-gray-600 font-semibold px-2 py-1 w-32 border-r border-gray-200">Name</th>
                {fragen.map((f) => (
                    <th key={f.fragId} className="text-center text-gray-500 font-semibold px-0.5 py-0.5 w-[90px]">
                        <div className="text-gray-600 leading-tight truncate" title={f.text}>{f.text}</div>
                        <div className={["font-bold leading-tight", f.ergebnis ? "text-gray-800" : "text-gray-300"].join(" ")}>
                            {f.ergebnis ?? "?"}
                        </div>
                    </th>
                ))}
                <th className="text-center text-blue-600 font-bold px-1.5 py-1 w-9 border-l border-gray-200">B</th>
                <th className="text-center text-gray-800 font-bold px-1.5 py-1 w-9 border-l border-gray-200">G</th>
            </tr>
            </thead>
            <tbody>
            {players.map((p, i) => (
                <tr
                    key={p.name + p.position}
                    className={[
                        "border-b border-gray-100 hover:bg-blue-50 transition-colors",
                        i % 2 === 1 ? "bg-gray-50/60" : "bg-white",
                    ].join(" ")}
                >
                    <td className="sticky left-0 z-10 bg-inherit text-right text-gray-400 font-mono px-1.5 py-[3px] border-r border-gray-100">{p.position}.</td>
                    <td className="sticky left-8 z-10 bg-inherit text-center px-1 py-[3px] border-r border-gray-100">
                        <DiffBadge diff={p.differenz}/>
                    </td>
                    <td className="sticky left-16 z-10 bg-inherit px-2 py-[3px] border-r border-gray-200 max-w-[128px]">
                        <span className="font-medium truncate block">{p.name}</span>
                    </td>
                    {p.antworten.map((a, j) => {
                        const frage = fragen[j];
                        const showPunkte = a.antwort !== null && frage?.ergebnis !== null;
                        return (
                            <td key={a.fragId} className="px-0.5 py-[3px] text-center">
                                <div className={["inline-flex flex-col items-center rounded px-1 py-0.5 min-w-[80px] max-w-[88px]", bonusCellClass(a.antwort, frage?.ergebnis ?? null, a.korrekt)].join(" ")}>
                                    <span className="font-semibold leading-tight truncate w-full text-center">{a.antwort ?? "–"}</span>
                                    <span className={["text-[9px] leading-none opacity-70", !showPunkte ? "invisible" : ""].join(" ")}>{a.punkte}P</span>
                                </div>
                            </td>
                        );
                    })}
                    <td className="text-center px-1.5 py-[3px] font-semibold text-blue-700 border-l border-gray-200">{p.bonuspunkte}</td>
                    <td className="text-center px-1.5 py-[3px] font-bold text-gray-900 border-l border-gray-200">{p.gesamtpunkte}</td>
                </tr>
            ))}
            </tbody>
        </table>
    );
}

export default function Home() {
    const [isLiveMode, setIsLiveMode] = useState(true);
    const [selectedSpieltag, setSelectedSpieltag] = useState<number | null>(null);
    const [currentSpieltag, setCurrentSpieltag] = useState<number | null>(null);
    const [showBonus, setShowBonus] = useState(false);
    const [data, setData] = useState<Overview | null>(null);
    const [bonusData, setBonusData] = useState<BonusOverview | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [countdown, setCountdown] = useState(REFRESH_INTERVAL);

    const doFetch = useCallback(async (live: boolean, spieltag: number | null, bonus: boolean) => {
        setLoading(true);
        setError(null);
        try {
            if (bonus) {
                const res = await fetch("/api/bonus");
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                setBonusData(await res.json());
            } else {
                const url = live ? "/api/overview-live" : `/api/overview?spieltag=${spieltag}`;
                const res = await fetch(url);
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                setData(await res.json());
            }
        } catch (e) {
            setError(e instanceof Error ? e.message : "Fehler");
        } finally {
            setLoading(false);
            setCountdown(REFRESH_INTERVAL);
        }
    }, []);

    // Detect current spieltag but stay in live mode on initial load
    useEffect(() => {
        fetch("/api/current-spieltag")
            .then((r) => r.json())
            .then(({spieltag}) => setCurrentSpieltag(spieltag))
            .catch(() => setCurrentSpieltag(1));
        doFetch(true, null, false);
    }, [doFetch]);

    // Refetch when mode/spieltag/bonus changes (skip initial mount, handled above)
    const isFirstMount = useRef(true);
    useEffect(() => {
        if (isFirstMount.current) {
            isFirstMount.current = false;
            return;
        }
        doFetch(isLiveMode, selectedSpieltag, showBonus);
    }, [isLiveMode, selectedSpieltag, showBonus, doFetch]);

    // Countdown + auto-refresh
    useEffect(() => {
        const tick = setInterval(() => {
            setCountdown((c) => {
                if (c <= 1) {
                    doFetch(isLiveMode, selectedSpieltag, showBonus);
                    return REFRESH_INTERVAL;
                }
                return c - 1;
            });
        }, 1000);
        return () => clearInterval(tick);
    }, [isLiveMode, selectedSpieltag, showBonus, doFetch]);

    const switchToSpieltag = (idx: number) => {
        setShowBonus(false);
        setIsLiveMode(false);
        setSelectedSpieltag(idx);
    };

    const switchToLive = () => {
        setShowBonus(false);
        setIsLiveMode(true);
        setSelectedSpieltag(null);
    };

    const switchToBonus = () => {
        setShowBonus(true);
    };

    const MAX_PER_COL = 26;
    const leftPlayers = data?.rangliste.slice(0, MAX_PER_COL) ?? [];
    const rightPlayers = data?.rangliste.slice(MAX_PER_COL, MAX_PER_COL * 2) ?? [];

    return (
        <div className="h-screen flex flex-col overflow-hidden bg-gray-50">
            {/* ── Header ── */}
            <header className="bg-white border-b border-gray-200 shadow-sm shrink-0">
                {/* Title row */}
                <div className="px-4 pt-2 pb-1 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-red-600 shrink-0"/>
                        <span className="font-bold text-sm tracking-tight">DE-7 Kicktipp</span>
                        {data && (
                            <span className="text-xs text-gray-500 font-medium">{data.spieltagLabel}</span>
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                        {data && (
                            <span className="text-[10px] text-gray-400 font-mono">
                                {new Date(data.abgerufenAm).toLocaleTimeString("de-DE", {
                                    hour: "2-digit",
                                    minute: "2-digit"
                                })}
                            </span>
                        )}
                        <CountdownRing seconds={countdown}/>
                    </div>
                </div>

                {/* Spieltag tabs */}
                <div className="px-4 pb-1.5 flex items-center gap-1 overflow-x-auto">
                    {/* Live button */}
                    <button
                        onClick={switchToLive}
                        className={[
                            "px-2.5 py-0.5 rounded text-[11px] font-semibold transition-colors shrink-0 mr-1",
                            isLiveMode
                                ? "bg-blue-600 text-white"
                                : "text-gray-500 hover:bg-gray-100",
                        ].join(" ")}
                    >
                        Live
                    </button>
                    <div className="w-px h-4 bg-gray-300 mx-0.5 shrink-0"/>
                    <div className="flex gap-0.5 shrink-0">
                        {SPIELTAG_TABS.map((tab) => (
                            <button
                                key={tab.index}
                                onClick={() => switchToSpieltag(tab.index)}
                                className={[
                                    "px-2 py-0.5 rounded text-[11px] font-medium transition-colors",
                                    !isLiveMode && selectedSpieltag === tab.index
                                        ? "bg-blue-600 text-white"
                                        : !isLiveMode && tab.index === currentSpieltag
                                            ? "bg-blue-100 text-blue-700"
                                            : "text-gray-500 hover:bg-gray-100",
                                ].join(" ")}
                            >
                                {tab.index}
                            </button>
                        ))}
                    </div>
                    <div className="w-px h-4 bg-gray-300 mx-1 shrink-0"/>
                    <div className="flex gap-0.5 shrink-0">
                        {KO_TABS.map((tab) => (
                            <button
                                key={tab.index}
                                onClick={() => switchToSpieltag(tab.index)}
                                className={[
                                    "px-2 py-0.5 rounded text-[11px] font-medium transition-colors",
                                    !isLiveMode && selectedSpieltag === tab.index
                                        ? "bg-blue-600 text-white"
                                        : !isLiveMode && tab.index === currentSpieltag
                                            ? "bg-blue-100 text-blue-700"
                                            : "text-gray-500 hover:bg-gray-100",
                                ].join(" ")}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                    <div className="w-px h-4 bg-gray-300 mx-1 shrink-0"/>
                    <button
                        onClick={switchToBonus}
                        className={[
                            "px-2.5 py-0.5 rounded text-[11px] font-semibold transition-colors shrink-0",
                            showBonus
                                ? "bg-purple-600 text-white"
                                : "text-gray-500 hover:bg-gray-100",
                        ].join(" ")}
                    >
                        Bonus
                    </button>
                    <div className="ml-auto flex items-center gap-2 text-[10px] text-gray-400 shrink-0">
                        <span className="flex items-center gap-1">
                            <span className="w-2.5 h-2.5 rounded-sm bg-green-600 inline-block"/>Exakt
                        </span>
                        <span className="flex items-center gap-1">
                            <span className="w-2.5 h-2.5 rounded-sm bg-green-400 inline-block"/>Differenz
                        </span>
                        <span className="flex items-center gap-1">
                            <span className="w-2.5 h-2.5 rounded-sm bg-yellow-300 inline-block"/>Tendenz
                        </span>
                        <span className="flex items-center gap-1">
                            <span className="w-2.5 h-2.5 rounded-sm bg-red-100 inline-block"/>Falsch
                        </span>
                    </div>
                </div>
            </header>

            {/* ── Main ── */}
            <main className="flex-1 flex flex-col gap-2 px-3 py-2 overflow-hidden min-h-0">
                {loading && (showBonus ? !bonusData : !data) && (
                    <div className="flex-1 flex items-center justify-center text-gray-400">
                        <div className="flex flex-col items-center gap-2">
                            <div
                                className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"/>
                            <span className="text-xs">Lade...</span>
                        </div>
                    </div>
                )}

                {error && (
                    <div className="flex-1 flex items-center justify-center">
                        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700 text-sm">
                            {error}
                        </div>
                    </div>
                )}

                {!showBonus && data && (
                    <div className="flex gap-2 items-start">
                        {/* Left half */}
                        <div
                            className="flex-1 bg-white rounded-lg border border-gray-200 shadow-sm overflow-auto min-w-0">
                            <RankingTable players={leftPlayers} spiele={data.spiele}
                                          boundaryIndex={data.spieltagBoundaryIndex}/>
                        </div>
                        {/* Right half */}
                        <div
                            className="flex-1 bg-white rounded-lg border border-gray-200 shadow-sm overflow-auto min-w-0">
                            <RankingTable players={rightPlayers} spiele={data.spiele}
                                          boundaryIndex={data.spieltagBoundaryIndex}/>
                        </div>
                    </div>
                )}

                {showBonus && bonusData && (
                    <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-auto">
                        <BonusTable players={bonusData.rangliste} fragen={bonusData.fragen}/>
                    </div>
                )}

                {/* ── Footer ── */}
                <footer className="text-center text-xs text-gray-400 py-2">
                    © Philip Czaja – 2026
                </footer>
            </main>
        </div>
    );
}
