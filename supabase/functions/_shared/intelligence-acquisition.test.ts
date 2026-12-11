import { expect, test } from "bun:test";
import { classifyRecordType, parseFeedItems, parseJsonItems } from "./intelligence-acquisition";

test("RSS items extract source metadata without verifying claims", () => {
  const items = parseFeedItems(
    "<rss><channel><item><title>New cold storage supplier opens in Tema</title><description><![CDATA[Refrigerated storage services]]></description><link>https://example.org/story/1</link><pubDate>Mon, 01 Dec 2026 10:00:00 GMT</pubDate><guid>story-1</guid></item></channel></rss>",
  );
  expect(items).toHaveLength(1);
  expect(items[0].title).toBe("New cold storage supplier opens in Tema");
  expect(items[0].url).toBe("https://example.org/story/1");
  expect(items[0].externalId).toBe("story-1");
});

test("JSON API field maps and nested item paths are respected", () => {
  const items = parseJsonItems(
    { data: { results: [{ headline: "Steel distributor profile", link: "https://example.org/a?api_key=do-not-store&utm_source=feed&item=1", record_id: "a1" }] } },
    {
      items_path: "data.results",
      fields: { title: "headline", url: "link", id: "record_id" },
    },
  );
  expect(items[0].title).toBe("Steel distributor profile");
  expect(items[0].url).toBe("https://example.org/a?item=1");
  expect(items[0].externalId).toBe("a1");
});

test("classification remains descriptive and does not imply verification", () => {
  expect(classifyRecordType("Regional fertilizer supplier")).toBe("supplier");
  expect(classifyRecordType("Agriculture sector price report")).toBe("market_information");
});
