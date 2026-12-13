# 0015. Publication, scheduling and delegated entry

Accepted for v0.4.0. Supersedes the required schedule boundaries in [ADR 0008](0008-start.md). The existing application and campus identity model continue to apply.

## One record throughout

A competition has a stable ID and a publication flag. Incomplete records stay under their author's control until publication. Withdrawal becomes unpublishing. Moderation remains a separate visibility decision. Publication requires a complete listing and clears private review notes. Permanent removal requires ownership and the unpublished state. A transaction removes related follows and labels by cascade. Idempotency receipts survive deletion to prevent replay.

## Independent schedules

A listing can have a registration period and a competition period. Store known instants and permit gaps. A shared database view calculates the effective status and next transition. The author supplies the fallback status if timing is incomplete. Independent rounds and regions can share hashtags without inheriting ownership, dates, visibility or follows. Keep the curated subject and type catalogs bounded and suggest custom labels from visible listings on demand.

## Delegation

External assistants can read the catalog and create unpublished competitions under an authorized account. The site remains the OAuth client for school sign-in and separately grants a scoped OAuth connection for remote MCP. Credentials stay outside model input. Use the existing session store for grants, PostgreSQL for listings, and the normal edit page for publication. Only short edit URLs cross the chat boundary on return. The client handles images, related documents and follow-up questions. The site validates fields and authorization, while the contributor verifies claims.
