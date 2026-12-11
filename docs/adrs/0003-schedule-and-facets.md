# ADR 0003. Schedule, visibility and facets

Accepted for v0.1.0.

Each endpoint of the official contest period is a date in the organizer's IANA zone or an instant. Date-only ends include the entire day in that zone, including daylight-saving transitions. Store the original precision, derive an exclusive upper bound and classify using database time. Mark just the two endpoints on the Shanghai calendar while preserving literal all-day dates.

Discipline and competition type are curated bilingual dictionaries. Status is a derived third dimension. Selected values match with OR within a dimension and AND between dimensions. By default all manual values and the upcoming and ongoing statuses are selected. An explicitly empty dimension matches nothing. Future dimensions can extend the dictionary. Withdrawn and moderated publications are excluded from public reads independently.

Before v1.0.0 the development baseline can change. Empty development databases and continuous integration runs can be rebuilt explicitly. Operators run migrations before serving a deployed release.
