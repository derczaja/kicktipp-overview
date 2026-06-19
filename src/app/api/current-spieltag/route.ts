import {NextResponse} from "next/server";
import {fetchCurrentSpieltag} from "@/lib/kicktipp";

const GROUP = "de-7";
const SAISON_ID = 4287545;

export async function GET() {
    try {
        const spieltag = await fetchCurrentSpieltag(GROUP, SAISON_ID);
        return NextResponse.json({spieltag}, {
            headers: {"Cache-Control": "public, s-maxage=300, stale-while-revalidate=60"},
        });
    } catch {
        return NextResponse.json({spieltag: 1});
    }
}
