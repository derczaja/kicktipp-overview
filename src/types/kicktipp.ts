export interface Match {
    spielId: string;
    heim: string;
    gast: string;
    ergebnis: string | null;
}

export interface Tipp {
    spielId: string;
    heim: string;
    gast: string;
    tipp: string | null;
    punkte: number;
    korrekt: boolean;
}

export interface Player {
    position: string;
    differenz: string;
    name: string;
    tipps: Tipp[];
    spieltagspunkte: number;
    bonuspunkte: number;
    siege: string;
    gesamtpunkte: number;
}

export interface Overview {
    gruppe: string;
    tippsaisonId: number;
    spieltagIndex: number;
    spieltagLabel: string;
    abgerufenAm: string;
    spiele: Match[];
    rangliste: Player[];
    spieltagBoundaryIndex?: number;
}
