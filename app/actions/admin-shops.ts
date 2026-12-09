"use server";

import { db } from "../../db/drizzle";
import { ramenShops } from "../../db/drizzle-schema";
import { eq, desc } from "drizzle-orm";
import { revalidatePath } from "next/cache";

async function geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (!apiKey) return null;

    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${apiKey}&language=ko`;
    const res = await fetch(url);
    if (!res.ok) return null;

    const data = await res.json();
    if (data.status === "OK" && data.results && data.results[0]) {
      const location = data.results[0].geometry.location;
      return { lat: location.lat, lng: location.lng };
    }
  } catch (error) {
    console.error("Geocoding failed:", error);
  }
  return null;
}

async function sha256(value: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return new Uint8Array(digest);
}

// 비밀번호는 ADMIN_PASSWORD 환경변수에서만 읽는다. 코드에 기본값을 두지 않는다.
// 양쪽을 해시한 뒤 끝까지 비교해서 길이나 일치 위치가 응답 시간으로 드러나지 않게 한다.
async function verifyPassword(password: string) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) {
    throw new Error("서버에 관리자 비밀번호가 설정되지 않았습니다.");
  }

  const [given, target] = await Promise.all([sha256(password ?? ""), sha256(expected)]);
  let diff = 0;
  for (let i = 0; i < target.length; i++) diff |= given[i] ^ target[i];

  if (diff !== 0) {
    throw new Error("비밀번호가 일치하지 않습니다.");
  }
}

export async function getPendingShops(password: string) {
  try {
    await verifyPassword(password);
    const pending = await db
      .select()
      .from(ramenShops)
      .where(eq(ramenShops.status, "PENDING"))
      .orderBy(desc(ramenShops.created_at));
      
    return { success: true, data: pending };
  } catch (error: any) {
    console.error("Failed to fetch pending shops:", error);
    return { success: false, error: error.message };
  }
}

export async function approveShop(id: string, password: string) {
  try {
    await verifyPassword(password);

    // Fetch shop details to ensure lat/lng are set
    const existing = await db.select().from(ramenShops).where(eq(ramenShops.id, id));
    const targetShop = existing[0];

    let lat = targetShop?.latitude;
    let lng = targetShop?.longitude;

    if ((!lat || !lng) && targetShop?.address) {
      const coords = await geocodeAddress(targetShop.address);
      if (coords) {
        lat = coords.lat.toString();
        lng = coords.lng.toString();
      }
    }

    await db
      .update(ramenShops)
      .set({ 
        status: "APPROVED",
        latitude: lat,
        longitude: lng
      })
      .where(eq(ramenShops.id, id));
      
    revalidatePath("/admin");
    return { success: true };
  } catch (error: any) {
    console.error("Failed to approve shop:", error);
    return { success: false, error: error.message };
  }
}

export async function rejectShop(id: string, password: string) {
  try {
    await verifyPassword(password);
    await db
      .update(ramenShops)
      .set({ status: "REJECTED" })
      .where(eq(ramenShops.id, id));
      
    revalidatePath("/admin");
    return { success: true };
  } catch (error: any) {
    console.error("Failed to reject shop:", error);
    return { success: false, error: error.message };
  }
}
