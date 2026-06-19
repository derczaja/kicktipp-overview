import {NextRequest, NextResponse} from "next/server";
import {fetchOverview} from "@/lib/kicktipp";

const GROUP = "de-7";
const SAISON_ID = 4287545;

export async function GET(req: NextRequest) {
    const spieltag = parseInt(req.nextUrl.searchParams.get("spieltag") ?? "1");

    if (isNaN(spieltag) || spieltag < 1 || spieltag > 15) {
        return NextResponse.json({error: "Spieltag 1–15"}, {status: 400});
    }

    try {
        const data = await fetchOverview(GROUP, SAISON_ID, spieltag);
        return NextResponse.json(data, {
            headers: {"Cache-Control": "public, s-maxage=55, stale-while-revalidate=30"},
        });
    } catch {
        return NextResponse.json({error: "Fehler beim Laden"}, {status: 502});
    }
}
