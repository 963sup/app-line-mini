<a id="project-視圖"></a>

# Project views

[Current architecture · Reads, caching, and rereads](../../../../../docs/development/architecture.md#讀取快取與重讀)

Same authorized Project Items → selectProjectItems unifies title filtering, source ordering, and ID tie-breaks for equal names; selectProjectItems unifies title filtering, source ordering, and ID tie-breaks for equal names → Production page and Tools share ProjectSavedView; Production page and Tools share ProjectSavedView → Table; Production page and Tools share ProjectSavedView → Board; Production page and Tools share ProjectSavedView → Roadmap.

No new data sources or copies of fields.

[GitHub view layout design](https://docs.github.com/en/issues/planning-and-tracking-with-projects/customizing-views-in-your-project/changing-the-layout-of-a-view)

## Table

Default and saved Tables share \`ProjectTableView\`. Replace the second Row Model used only for filtering and ordering with a shared array projection, retaining TanStack Virtual, stable Item IDs, virtualization beyond 60 rows, and the full-display switch. Empty Projects retain headers and draft entry. Default table filters, archive state, and Item details are saved via Router Search Params. Saved views and Tools tables reuse Field Cell operations.

<a id="board-與-roadmap"></a>

## Board and Roadmap

Board groups by single-select or Iteration fields, moving cards through the same field-value command. Roadmap displays a timeline using selected Date, Iteration, or source Milestone dates; unscheduled and contradictory start/end Items remain visible. Both share Table filtering and ordering, without separate work resources. Drag and order extensions still follow the [Project charter](../../../../contexts/collaboration/project/CONTEXT.md#實作基準與目標模型).

Field definitions, values, defaults, and option retirement use named source contracts and version control; do not assume Project Status equals Issue closure. Verification: [shared projection (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/contract/project-view-selection.test.ts) · [Project journeys (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/project-collaboration.spec.ts) · [long tables (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/projects.spec.ts).

## Matrix

[Issue matrix](../../../../contexts/collaboration/project/CONTEXT.md#工項矩陣) uses the same filtering and ordering. Each source Repository displays up to 18 columns per page, with first column fixed for horizontal scrolling on small screens. Row totals span pages. Expanding cells opens existing Item details. [Mobile document-to-matrix verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/repository-versions.spec.ts) covers partial failure and replay.
