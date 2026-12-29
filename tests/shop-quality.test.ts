import assert from "node:assert/strict";
import test from "node:test";
import { RAMEN_SHOPS } from "../app/ramen-data.ts";
import { recommendShops } from "../app/recommendation.ts";
import { getDisplayMenu, hasPlaceholderDetails } from "../app/shop-quality.ts";

test("크롤링 매장의 자동 생성 메뉴는 노출하지 않는다", () => {
  const crawled = RAMEN_SHOPS.filter((shop) => shop.id.startsWith("crawled-"));
  assert.ok(crawled.length > 0);
  for (const shop of crawled) {
    assert.equal(hasPlaceholderDetails(shop), true, shop.name);
    assert.deepEqual(getDisplayMenu(shop), []);
  }
});

test("직접 정리한 매장은 대표 메뉴를 유지하고 자동 생성 메뉴는 빠진다", () => {
  for (const shop of RAMEN_SHOPS.filter((item) => !item.id.startsWith("crawled-"))) {
    const menu = getDisplayMenu(shop);
    assert.equal(menu.filter((item) => item.isSignature).length, 1, shop.name);
    assert.ok(!menu.some((item) => item.name === "특제 차슈 추가 라멘"), shop.name);
  }
});

test("실제로 정리된 세부 메뉴는 남는다", () => {
  const shop = RAMEN_SHOPS.find((item) => item.name === "멘큐단 (안양)");
  assert.ok(shop);
  assert.equal(getDisplayMenu(shop).length, 5);
});

test("맛을 물으면 메뉴가 확인된 매장만 추천한다", () => {
  for (const prompt of ["진한 돈코츠 추천해줘", "매운 라멘 추천해줘", "스트레스 받아", "츠케멘 추천해줘"]) {
    const { recommendations } = recommendShops(prompt, "전국");
    assert.ok(recommendations.length > 0, prompt);
    assert.ok(recommendations.every(({ shop }) => !hasPlaceholderDetails(shop)), prompt);
  }
});

test("확인된 매장이 없는 지역은 메뉴 확인이 필요하다고 알린다", () => {
  const result = recommendShops("대전에서 진한 백탕 추천해줘", "전국");
  assert.ok(result.recommendations.length > 0);
  assert.equal(result.brothMatch, null);
  for (const { shop, reason } of result.recommendations) {
    assert.equal(shop.region, "대전");
    assert.match(reason, /메뉴 확인 필요/);
  }
});

test("돼지고기 제외 요청에는 메뉴를 모르는 매장을 추천하지 않는다", () => {
  const { recommendations } = recommendShops("대전에서 돼지고기 빼고 추천해줘", "전국");
  assert.ok(recommendations.every(({ shop }) => !hasPlaceholderDetails(shop)));
});

test("근처만 물으면 위치만 확인된 매장도 가까운 순으로 나온다", () => {
  const { recommendations } = recommendShops("내 위치 근처 추천해줘", "전국", { lat: 35.5407, lng: 129.3362 });
  assert.equal(recommendations[0].shop.region, "울산");
});
