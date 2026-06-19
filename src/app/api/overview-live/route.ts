import {NextResponse} from "next/server";
import {fetchLiveOverview} from "@/lib/kicktipp";

const GROUP = "de-7";
const SAISON_ID = 4287545;

export async function GET() {
    try {
        const data = await fetchLiveOverview(GROUP, SAISON_ID);
        return NextResponse.json(data, {
            headers: {"Cache-Control": "public, s-maxage=55, stale-while-revalidate=30"},
        });
    } catch {
        return NextResponse.json({error: "Fehler beim Laden"}, {status: 502});
    }
}
