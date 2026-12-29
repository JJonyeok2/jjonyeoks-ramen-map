import type { MenuItem, RamenShop } from "./ramen-data.ts";

/**
 * 크롤링으로 넣은 매장은 위치만 실제 값이고, 메뉴·가격·영업시간·평점은
 * scripts/data_refiner.py 가 채운 기본값이다. (대표 메뉴가 "<가게명> 대표 라멘")
 */
export function hasPlaceholderDetails(shop: Pick<RamenShop, "name" | "signature">) {
  return shop.signature === `${shop.name} 대표 라멘`;
}

// scripts/build-100-ramen.js 가 모든 매장에 똑같이 덧붙인 메뉴 이름
const GENERATED_MENU =
  /^(카라이 |특제 차슈 |특제 (시오|쇼유) 라멘$|특선 토핑 중화소바$|매콤 아부라소바$|돼지껍데기 \/ 차슈 추가 소바$)/;

/** 화면에 보여도 되는 메뉴만 남긴다. */
export function getDisplayMenu(
  shop: Pick<RamenShop, "name" | "signature" | "menuList">,
): MenuItem[] {
  if (hasPlaceholderDetails(shop)) return [];
  return (shop.menuList ?? []).filter(
    (item) => item.isSignature || !GENERATED_MENU.test(item.name),
  );
}
