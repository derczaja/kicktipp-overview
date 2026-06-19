"use client";

import {useEffect, useState, useCallback} from "react";
import type {Overview, Tipp} from "@/types/kicktipp";

const SPIELTAG_TABS = [
    {index: 1, short: "1"}, {index: 2, short: "2"}, {index: 3, short: "3"},
    {index: 4, short: "4"}, {index: 5, short: "5"}, {index: 6, short: "6"},
    {index: 7, short: "7"}, {index: 8, short: "8"}, {index: 9, short: "9"},
    {index: 10, short: "10"},
];
const KO_TABS = [
    {index: 11, short: "1/16"},
    {index: 12, short: "1/8"},
    {index: 13, short: "VF"},
    {index: 14, short: "HF"},
    {index: 15, short: "Finale"},
];

const REFRESH_INTERVAL = 60;

function tippCellClass(t: Tipp): string {
    if (!t.tipp) return "bg-gray-100 text-gray-400";
    if (!t.korrekt) return "bg-red-100 text-red-700";
    if (t.punkte >= 4) return "bg-green-600 text-white";
    if (t.punkte >= 3) return "bg-green-400 text-white";
    return "bg-yellow-300 text-yellow-900";
}

function DiffBadge({diff}: { diff: string }) {
    if (diff.startsWith("+"))
        return <span className="text-green-600 font-semibold text-xs">▲{diff.slice(1)}</span>;
    if (diff.startsWith("-"))
        return <span className="text-red-500 font-semibold text-xs">▼{diff.slice(1)}</span>;
    return <span className="text-gray-300 text-xs">—</span>;
}

function CountdownRing({seconds}: { seconds: number }) {
    const pct = seconds / REFRESH_INTERVAL;
    const r = 10;
    const circ = 2 * Math.PI * r;
    const dash = circ * pct;

    return (
        <div className="relative inline-flex items-center justify-center" title={`Aktualisierung in ${seconds}s`}>
            <svg width="28" height="28" className="-rotate-90">
                <circle cx="14" cy="14" r={r} fill="none" stroke="#e5e7eb" strokeWidth="2.5"/>
                <circle
                    cx="14" cy="14" r={r} fill="none"
                    stroke="#3b82f6" strokeWidth="2.5"
                    strokeDasharray={`${dash} ${circ}`}
                    strokeLinecap="round"
                />
            </svg>
            <span className="absolute text-[9px] font-mono text-gray-500">{seconds}</span>
        </div>
    );
}

export default function Home() {
    const [selectedSpieltag, setSelectedSpieltag] = useState<number | null>(null);
    const [currentSpieltag, setCurrentSpieltag] = useState<number | null>(null);
    const [data, setData] = useState<Overview | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [countdown, setCountdown] = useState(REFRESH_INTERVAL);

    const fetchData = useCallback(async (spieltag: number) => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch(`/api/overview?spieltag=${spieltag}`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const json: Overview = await res.json();
            setData(json);
        } catch (e) {
            setError(e instanceof Error ? e.message : "Unbekannter Fehler");
        } finally {
            setLoading(false);
            setCountdown(REFRESH_INTERVAL);
        }
    }, []);

    // Detect current spieltag on mount
    useEffect(() => {
        fetch("/api/current-spieltag")
            .then((r) => r.json())
            .then(({spieltag}) => {
                setCurrentSpieltag(spieltag);
                setSelectedSpieltag(spieltag);
            })
            .catch(() => {
                setCurrentSpieltag(1);
                setSelectedSpieltag(1);
            });
    }, []);

    // Fetch data when spieltag changes
    useEffect(() => {
        if (selectedSpieltag !== null) fetchData(selectedSpieltag);
    }, [selectedSpieltag, fetchData]);

    // Countdown + auto-refresh
    useEffect(() => {
        const tick = setInterval(() => {
            setCountdown((c) => {
                if (c <= 1) {
                    if (selectedSpieltag !== null) fetchData(selectedSpieltag);
                    return REFRESH_INTERVAL;
                }
                return c - 1;
            });
        }, 1000);
        return () => clearInterval(tick);
    }, [selectedSpieltag, fetchData]);

    const handleTabChange = (idx: number) => {
        if (idx === selectedSpieltag) return;
        setSelectedSpieltag(idx);
    };

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header */}
            <header className="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-20">
                <div className="max-w-screen-2xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="w-2 h-2 rounded-full bg-red-600"/>
                        <h1 className="text-lg font-bold tracking-tight">DE-7 Kicktipp</h1>
                        {data && (
                            <span className="hidden sm:inline text-sm text-gray-500 font-medium">
                {data.spieltagLabel}
              </span>
                        )}
                    </div>
                    <div className="flex items-center gap-3">
                        {data && (
                            <span className="hidden md:inline text-xs text-gray-400">
                {new Date(data.abgerufenAm).toLocaleTimeString("de-DE", {hour: "2-digit", minute: "2-digit"})} Uhr
              </span>
                        )}
                        <CountdownRing seconds={countdown}/>
                    </div>
                </div>

                {/* Spieltag Tabs */}
                <div
                    className="max-w-screen-2xl mx-auto px-4 pb-2 flex items-center gap-1 overflow-x-auto scrollbar-none">
                    <div className="flex gap-1 shrink-0">
                        {SPIELTAG_TABS.map((tab) => (
                            <button
                                key={tab.index}
                                onClick={() => handleTabChange(tab.index)}
                                className={[
                                    "px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap",
                                    selectedSpieltag === tab.index
                                        ? "bg-blue-600 text-white"
                                        : tab.index === currentSpieltag
                                            ? "bg-blue-100 text-blue-700 hover:bg-blue-200"
                                            : "text-gray-600 hover:bg-gray-100",
                                ].join(" ")}
                            >
                                ST {tab.short}
                            </button>
                        ))}
                    </div>
                    <div className="w-px h-5 bg-gray-300 mx-1 shrink-0"/>
                    <div className="flex gap-1 shrink-0">
                        {KO_TABS.map((tab) => (
                            <button
                                key={tab.index}
                                onClick={() => handleTabChange(tab.index)}
                                className={[
                                    "px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap",
                                    selectedSpieltag === tab.index
                                        ? "bg-blue-600 text-white"
                                        : tab.index === currentSpieltag
                                            ? "bg-blue-100 text-blue-700 hover:bg-blue-200"
                                            : "text-gray-600 hover:bg-gray-100",
                                ].join(" ")}
                            >
                                {tab.short}
                            </button>
                        ))}
                    </div>
                </div>
            </header>

            <main className="max-w-screen-2xl mx-auto px-4 py-4">
                {loading && !data && (
                    <div className="flex items-center justify-center py-20 text-gray-400">
                        <div className="flex flex-col items-center gap-3">
                            <div
                                className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"/>
                            <span className="text-sm">Lade Daten...</span>
                        </div>
                    </div>
                )}

                {error && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700 text-sm">
                        Fehler beim Laden: {error}
                    </div>
                )}

                {data && (
                    <>
                        {/* Match results bar */}
                        <div className="mb-3 flex flex-wrap gap-2">
                            {data.spiele.map((spiel) => (
                                <div
                                    key={spiel.spielId}
                                    className="bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-xs flex items-center gap-1.5 shadow-xs"
                                >
                                    <span className="font-medium text-gray-700">{spiel.heim}</span>
                                    <span
                                        className={[
                                            "font-bold px-1.5 py-0.5 rounded",
                                            spiel.ergebnis ? "bg-gray-800 text-white" : "bg-gray-100 text-gray-400",
                                        ].join(" ")}
                                    >
                    {spiel.ergebnis ?? "–:–"}
                  </span>
                                    <span className="font-medium text-gray-700">{spiel.gast}</span>
                                </div>
                            ))}
                        </div>

                        {/* Ranking table */}
                        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm border-collapse">
                                    <thead>
                                    <tr className="bg-gray-50 border-b border-gray-200">
                                        <th className="sticky left-0 z-10 bg-gray-50 text-right text-xs font-semibold text-gray-500 px-2 py-2.5 w-10 border-r border-gray-100">
                                            #
                                        </th>
                                        <th className="sticky left-10 z-10 bg-gray-50 text-center text-xs font-semibold text-gray-500 px-2 py-2.5 w-10 border-r border-gray-100">
                                            ±
                                        </th>
                                        <th className="sticky left-20 z-10 bg-gray-50 text-left text-xs font-semibold text-gray-500 px-3 py-2.5 min-w-36 border-r border-gray-200">
                                            Name
                                        </th>
                                        {data.spiele.map((spiel) => (
                                            <th
                                                key={spiel.spielId}
                                                className="text-center text-xs font-semibold text-gray-500 px-1 py-1.5 min-w-16"
                                            >
                                                <div className="text-gray-600">{spiel.heim}</div>
                                                <div className="text-gray-400 text-[10px]">:{spiel.gast}</div>
                                            </th>
                                        ))}
                                        <th className="text-center text-xs font-semibold text-blue-600 px-2 py-2.5 w-10 border-l border-gray-200">
                                            P
                                        </th>
                                        <th className="text-center text-xs font-semibold text-gray-500 px-2 py-2.5 w-8">
                                            B
                                        </th>
                                        <th className="text-center text-xs font-semibold text-gray-500 px-2 py-2.5 w-10">
                                            S
                                        </th>
                                        <th className="text-center text-xs font-bold text-gray-800 px-3 py-2.5 w-12 border-l border-gray-200">
                                            G
                                        </th>
                                    </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                    {data.rangliste.map((player, rowIdx) => (
                                        <tr
                                            key={player.name + player.position}
                                            className={[
                                                "hover:bg-blue-50 transition-colors",
                                                rowIdx % 2 === 0 ? "" : "bg-gray-50/50",
                                                player.spieltagssieger ? "ring-1 ring-inset ring-amber-300" : "",
                                            ].join(" ")}
                                        >
                                            {/* Position */}
                                            <td className="sticky left-0 z-10 bg-inherit text-right px-2 py-2 font-mono text-xs text-gray-500 border-r border-gray-100">
                                                {player.position}.
                                            </td>

                                            {/* Position change */}
                                            <td className="sticky left-10 z-10 bg-inherit text-center px-2 py-2 border-r border-gray-100">
                                                <DiffBadge diff={player.differenz}/>
                                            </td>

                                            {/* Name */}
                                            <td className="sticky left-20 z-10 bg-inherit px-3 py-2 border-r border-gray-200">
                                                <div className="flex items-center gap-1.5">
                                                    {player.spieltagssieger && (
                                                        <span className="text-amber-500 text-xs leading-none">★</span>
                                                    )}
                                                    <span className="font-medium truncate max-w-32">{player.name}</span>
                                                </div>
                                            </td>

                                            {/* Tipps */}
                                            {player.tipps.map((tipp) => (
                                                <td key={tipp.spielId} className="px-1 py-1.5 text-center">
                                                    <div
                                                        className={[
                                                            "inline-flex flex-col items-center rounded px-1.5 py-0.5 min-w-10",
                                                            tippCellClass(tipp),
                                                        ].join(" ")}
                                                    >
                              <span className="font-mono text-xs font-semibold leading-tight">
                                {tipp.tipp ?? "–"}
                              </span>
                                                        {tipp.tipp && (
                                                            <span
                                                                className="text-[9px] leading-none opacity-75 font-medium">
                                  {tipp.punkte}P
                                </span>
                                                        )}
                                                    </div>
                                                </td>
                                            ))}

                                            {/* Summary */}
                                            <td className="text-center px-2 py-2 font-semibold text-blue-700 border-l border-gray-200">
                                                {player.spieltagspunkte}
                                            </td>
                                            <td className="text-center px-2 py-2 text-gray-600 text-xs">
                                                {player.bonuspunkte}
                                            </td>
                                            <td className="text-center px-2 py-2 text-gray-500 text-xs">
                                                {player.siege}
                                            </td>
                                            <td className="text-center px-3 py-2 font-bold text-gray-900 border-l border-gray-200">
                                                {player.gesamtpunkte}
                                            </td>
                                        </tr>
                                    ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Legend */}
                            <div
                                className="border-t border-gray-100 px-4 py-2 flex flex-wrap gap-3 text-xs text-gray-500">
                <span className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded bg-green-600 inline-block"/> Exakt (4P)
                </span>
                                <span className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded bg-green-400 inline-block"/> Differenz (3P)
                </span>
                                <span className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded bg-yellow-300 inline-block"/> Tendenz (2P)
                </span>
                                <span className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded bg-red-100 inline-block"/> Falsch (0P)
                </span>
                                <span className="ml-auto">
                  P = Spieltagspunkte · B = Bonus · S = Siege · G = Gesamtpunkte
                </span>
                            </div>
                        </div>

                        <p className="mt-2 text-xs text-gray-400 text-right">
                            {data.rangliste.length} Teilnehmer ·
                            aktualisiert {new Date(data.abgerufenAm).toLocaleTimeString("de-DE")}
                        </p>
                    </>
                )}
            </main>
        </div>
    );
}
