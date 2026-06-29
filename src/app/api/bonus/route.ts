import {NextResponse} from "next/server";
import {fetchBonusOverview} from "@/lib/kicktipp";

const GROUP = "de-7";
const SAISON_ID = 4287545;

export async function GET() {
    try {
        const data = await fetchBonusOverview(GROUP, SAISON_ID);
        return NextResponse.json(data, {
            headers: {"Cache-Control": "public, s-maxage=300, stale-while-revalidate=60"},
        });
    } catch {
        return NextResponse.json({error: "Fehler beim Laden"}, {status: 502});
    }
}