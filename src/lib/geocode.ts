// 住所から地図の位置を求める(国土地理院の住所検索)
export async function geocode(address: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const res = await fetch(
      `https://msearch.gsi.go.jp/address-search/AddressSearch?q=${encodeURIComponent(address)}`,
      { signal: AbortSignal.timeout(6000) },
    );
    if (!res.ok) return null;
    const hits = (await res.json()) as { geometry?: { coordinates?: [number, number] } }[];
    for (const hit of hits.slice(0, 10)) {
      const [lng, lat] = hit.geometry?.coordinates ?? [0, 0];
      // 大阪府の範囲だけを使う
      if (lat > 34.2 && lat < 35.1 && lng > 135.0 && lng < 135.8) return { lat, lng };
    }
  } catch (err) {
    console.error('[geocode]', err);
  }
  return null;
}

// 公開する「エリア」。番地は出さない
export function areaOf(address: string): string | null {
  return address.match(/^大阪府(?:大阪市[^市区]+区|堺市[^市区]+区|[^郡]+郡[^町村]+[町村]|[^市]+市)/)?.[0] ?? null;
}
