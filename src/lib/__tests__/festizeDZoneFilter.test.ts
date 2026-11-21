/**
 * COGNIZIUM 2026 — D ZONE RESULTS FILTER & REGRESSION TEST SUITE
 * 
 * Comprehensive regression tests verifying:
 * 1. Whitespace resilience (trailing space in "D Zone " and "P Zone ").
 * 2. Official Festize Category ID mapping (77dssmx67w6x5wp for D Zone, etc.).
 * 3. Exact category matching for all 5 official categories:
 *    - ALL (returns all published results)
 *    - D Zone (returns all official D Zone items)
 *    - General (returns all official General items)
 *    - Hi Zone (returns all official Hi Zone items)
 *    - Hi Zone Campus (returns all official Hi Zone Campus items)
 *    - P Zone (returns all official P Zone items)
 * 4. Case-insensitivity & trimming tolerance.
 * 5. Search filtering within D Zone and across categories.
 * 6. Category switching and clearing.
 * 7. Result sorting preservation (resultNumber descending).
 * 8. Winner integrity (places, names, teams preserved).
 */

import { fetchOfficialResults, fetchOfficialCategories } from "../festize/client";
import { FestizeResultItem, FestizeCategoryItem, OFFICIAL_FESTIZE_CATEGORY_IDS } from "../festize/types";

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`[FAIL] ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
  console.log(`[PASS] ${message}`);
}

/**
 * Pure simulation of the ResultsClient.tsx filtering logic
 */
function applyResultsFilter(
  results: FestizeResultItem[],
  categories: FestizeCategoryItem[],
  selectedCategory: string,
  searchQuery: string
): FestizeResultItem[] {
  const selected = (selectedCategory || "").trim().toLowerCase();

  const activeCategoryObj = categories.find(
    (c) => c.id === selectedCategory || (c.name || "").trim().toLowerCase() === selected
  );

  return [...results]
    .filter((item) => {
      const itemCatName = (item.categoryName || "").trim().toLowerCase();

      let matchesCategory = selected === "all";
      if (!matchesCategory) {
        if (activeCategoryObj) {
          matchesCategory =
            itemCatName === activeCategoryObj.name.trim().toLowerCase() ||
            (Boolean(item.categoryId) && item.categoryId === activeCategoryObj.id);
        } else {
          matchesCategory = itemCatName === selected;
        }
      }

      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        item.programName.toLowerCase().includes(q) ||
        itemCatName.includes(q) ||
        `result ${item.resultNumber}`.includes(q) ||
        item.winners?.some(
          (w) =>
            w.memberName.toLowerCase().includes(q) ||
            w.teamName.toLowerCase().includes(q)
        );

      return matchesCategory && matchesSearch;
    })
    .sort((a, b) => b.resultNumber - a.resultNumber);
}

async function runTests() {
  console.log("=================================================================");
  console.log("COGNIZIUM 2026: D ZONE FILTER & CATEGORY REGRESSION TEST SUITE");
  console.log("=================================================================\n");

  // ---------------------------------------------------------------------------
  // PART 1: UNIT LOGIC & WHITESPACE RESILIENCE (Isolated Test Fixtures)
  // ---------------------------------------------------------------------------
  console.log("--- PART 1: UNIT LOGIC & WHITESPACE RESILIENCE ---");

  const mockCategories: FestizeCategoryItem[] = [
    { id: "77dssmx67w6x5wp", name: "D Zone" },
    { id: "j6otewg91x9d2vi", name: "General" },
    { id: "vbge95pzouffbmz", name: "Hi Zone" },
    { id: "oj8nxy6ylmnlitd", name: "Hi Zone Campus" },
    { id: "7fw4n8hbyxk340m", name: "P Zone" },
  ];

  const mockResults: FestizeResultItem[] = [
    {
      programId: "p1",
      programName: "Calligraphy D",
      categoryName: "D Zone ", // Untrimmed upstream format
      categoryId: "77dssmx67w6x5wp",
      resultNumber: 42,
      winners: [{ place: 1, memberName: "Alice", teamName: "MATRIX" }],
    },
    {
      programId: "p2",
      programName: "Essay Writing D",
      categoryName: "D Zone", // Clean format
      categoryId: "77dssmx67w6x5wp",
      resultNumber: 43,
      winners: [{ place: 1, memberName: "Bob", teamName: "LOGIPHY" }],
    },
    {
      programId: "p3",
      programName: "Qira'ath P",
      categoryName: "P Zone ", // Untrimmed upstream format
      categoryId: "7fw4n8hbyxk340m",
      resultNumber: 41,
      winners: [{ place: 1, memberName: "Charlie", teamName: "NABLAX" }],
    },
    {
      programId: "p4",
      programName: "Elocution General",
      categoryName: "General",
      categoryId: "j6otewg91x9d2vi",
      resultNumber: 10,
      winners: [{ place: 1, memberName: "Diana", teamName: "NOMOPHY" }],
    },
    {
      programId: "p5",
      programName: "Debate Hi Zone",
      categoryName: "Hi Zone",
      categoryId: "vbge95pzouffbmz",
      resultNumber: 20,
      winners: [{ place: 1, memberName: "Evan", teamName: "DECIPHY" }],
    },
    {
      programId: "p6",
      programName: "Quiz Campus",
      categoryName: "Hi Zone Campus",
      categoryId: "oj8nxy6ylmnlitd",
      resultNumber: 30,
      winners: [{ place: 1, memberName: "Fiona", teamName: "RADIPHY" }],
    },
  ];

  // Test 1: ALL filter returns everything
  const allFiltered = applyResultsFilter(mockResults, mockCategories, "ALL", "");
  assert(allFiltered.length === 6, "1. 'ALL' filter returns all 6 mock items");

  // Test 2: D Zone filter matches both trimmed and untrimmed categoryName items
  const dZoneFiltered = applyResultsFilter(mockResults, mockCategories, "D Zone", "");
  assert(dZoneFiltered.length === 2, "2. 'D Zone' filter matches both 'D Zone ' and 'D Zone' items");
  assert(dZoneFiltered[0].programId === "p2" && dZoneFiltered[1].programId === "p1", "3. Results are sorted resultNumber desc (43 before 42)");

  // Test 3: Official Category ID filter works identically
  const dZoneById = applyResultsFilter(mockResults, mockCategories, "77dssmx67w6x5wp", "");
  assert(dZoneById.length === 2, "4. Filter by official ID '77dssmx67w6x5wp' matches D Zone results");

  // Test 4: P Zone filter matches untrimmed 'P Zone '
  const pZoneFiltered = applyResultsFilter(mockResults, mockCategories, "P Zone", "");
  assert(pZoneFiltered.length === 1 && pZoneFiltered[0].programId === "p3", "5. 'P Zone' filter matches untrimmed 'P Zone ' item");

  // Test 5: Search within D Zone
  const dZoneSearchAlice = applyResultsFilter(mockResults, mockCategories, "D Zone", "Alice");
  assert(dZoneSearchAlice.length === 1 && dZoneSearchAlice[0].programId === "p1", "6. Search for 'Alice' within D Zone returns p1");

  const dZoneSearchBob = applyResultsFilter(mockResults, mockCategories, "D Zone", "Bob");
  assert(dZoneSearchBob.length === 1 && dZoneSearchBob[0].programId === "p2", "7. Search for 'Bob' within D Zone returns p2");

  const dZoneSearchNonExistent = applyResultsFilter(mockResults, mockCategories, "D Zone", "Charlie");
  assert(dZoneSearchNonExistent.length === 0, "8. Searching for 'Charlie' (P Zone) within D Zone returns 0 items");

  // Test 6: Switching between categories
  const generalFiltered = applyResultsFilter(mockResults, mockCategories, "General", "");
  assert(generalFiltered.length === 1 && generalFiltered[0].programId === "p4", "9. Switched to 'General': returns General item");

  const hiZoneFiltered = applyResultsFilter(mockResults, mockCategories, "Hi Zone", "");
  assert(hiZoneFiltered.length === 1 && hiZoneFiltered[0].programId === "p5", "10. Switched to 'Hi Zone': returns Hi Zone item");

  const hiCampusFiltered = applyResultsFilter(mockResults, mockCategories, "Hi Zone Campus", "");
  assert(hiCampusFiltered.length === 1 && hiCampusFiltered[0].programId === "p6", "11. Switched to 'Hi Zone Campus': returns Hi Zone Campus item");

  // Test 7: Clearing category filter (back to ALL)
  const cleared = applyResultsFilter(mockResults, mockCategories, "ALL", "");
  assert(cleared.length === 6, "12. Clearing filter back to 'ALL' returns all items");

  // ---------------------------------------------------------------------------
  // PART 2: LIVE FESTIZE API INTEGRATION VERIFICATION
  // ---------------------------------------------------------------------------
  console.log("\n--- PART 2: LIVE FESTIZE API VERIFICATION ---");

  const categoriesRes = await fetchOfficialCategories();
  assert(categoriesRes.success && Boolean(categoriesRes.data?.items), "13. Official /categories API returned successfully");
  const liveCategories = categoriesRes.data?.items || [];
  assert(liveCategories.length === 5, "14. Exact 5 official Festize categories present");

  const dZoneCat = liveCategories.find((c) => c.name.trim() === "D Zone");
  assert(Boolean(dZoneCat), "15. 'D Zone' category exists in live categories response");
  assert(dZoneCat?.id === "77dssmx67w6x5wp", `16. 'D Zone' has verified official ID '77dssmx67w6x5wp' (actual: ${dZoneCat?.id})`);

  const resultsRes = await fetchOfficialResults();
  assert(resultsRes.success && Boolean(resultsRes.data?.items), "17. Official /results API returned successfully");
  const liveResults = resultsRes.data?.items || [];
  assert(liveResults.length >= 95, `18. Verified total published results fetched (count: ${liveResults.length})`);

  // Verify all 5 categories against live data
  const liveAll = applyResultsFilter(liveResults, liveCategories, "ALL", "");
  assert(liveAll.length === liveResults.length, `19. Live 'ALL' filter returns full dataset (${liveAll.length})`);

  const liveDZone = applyResultsFilter(liveResults, liveCategories, "D Zone", "");
  console.log(`    Live D Zone results found: ${liveDZone.length}`);
  assert(liveDZone.length === 19, `20. Live 'D Zone' filter returns exactly 19 official items (got: ${liveDZone.length})`);
  assert(liveDZone.every((item) => item.categoryName.trim() === "D Zone"), "21. Every item in D Zone results belongs to D Zone");

  const livePZone = applyResultsFilter(liveResults, liveCategories, "P Zone", "");
  console.log(`    Live P Zone results found: ${livePZone.length}`);
  assert(livePZone.length === 13, `22. Live 'P Zone' filter returns exactly 13 official items (got: ${livePZone.length})`);

  const liveGeneral = applyResultsFilter(liveResults, liveCategories, "General", "");
  console.log(`    Live General results found: ${liveGeneral.length}`);
  assert(liveGeneral.length === 8, `23. Live 'General' filter returns exactly 8 official items (got: ${liveGeneral.length})`);

  const liveHiZone = applyResultsFilter(liveResults, liveCategories, "Hi Zone", "");
  console.log(`    Live Hi Zone results found: ${liveHiZone.length}`);
  assert(liveHiZone.length === 15, `24. Live 'Hi Zone' filter returns exactly 15 official items (got: ${liveHiZone.length})`);

  const liveHiZoneCampus = applyResultsFilter(liveResults, liveCategories, "Hi Zone Campus", "");
  console.log(`    Live Hi Zone Campus results found: ${liveHiZoneCampus.length}`);
  assert(liveHiZoneCampus.length === 40, `25. Live 'Hi Zone Campus' filter returns exactly 40 official items (got: ${liveHiZoneCampus.length})`);

  const sumCategories = liveDZone.length + livePZone.length + liveGeneral.length + liveHiZone.length + liveHiZoneCampus.length;
  assert(sumCategories === liveResults.length, `26. Sum of all 5 category results (${sumCategories}) equals total published results (${liveResults.length})`);

  // Verify sorting order: resultNumber strictly descending
  let isSorted = true;
  for (let i = 0; i < liveDZone.length - 1; i++) {
    if (liveDZone[i].resultNumber < liveDZone[i + 1].resultNumber) {
      isSorted = false;
      break;
    }
  }
  assert(isSorted, "27. Live D Zone results are strictly sorted newest first (resultNumber descending)");

  // Verify search within live D Zone
  const firstDZoneItem = liveDZone[0];
  const searchByProgram = applyResultsFilter(liveResults, liveCategories, "D Zone", firstDZoneItem.programName.slice(0, 5));
  assert(searchByProgram.length > 0, `28. Search within D Zone by program substring found ${searchByProgram.length} item(s)`);

  const winnerName = firstDZoneItem.winners[0]?.memberName;
  if (winnerName) {
    const searchByWinner = applyResultsFilter(liveResults, liveCategories, "D Zone", winnerName.slice(0, 4));
    assert(searchByWinner.length > 0, `29. Search within D Zone by winner name '${winnerName.slice(0, 4)}' found matches`);
  }

  // Verify official category ID constant integrity
  for (const [name, expectedId] of Object.entries(OFFICIAL_FESTIZE_CATEGORY_IDS)) {
    const liveMatch = liveCategories.find((c) => c.name.trim() === name);
    assert(liveMatch?.id === expectedId, `30. Category '${name}' verified ID matches constant '${expectedId}'`);
  }

  console.log("\n=================================================================");
  console.log("ALL 30 D ZONE & CATEGORY FILTER REGRESSION TESTS PASSED!");
  console.log("=================================================================\n");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
