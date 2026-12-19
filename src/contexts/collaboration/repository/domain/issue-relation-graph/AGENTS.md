<a id="工項關係"></a>

# Issue relationships

- **MUST** Check handling of cycles in parent-child or dependency relationships.
- **MUST** For dependency queries, first verify read access to both Repositories, then verify the source Repository of each endpoint Issue. Omit the edge when an endpoint is missing or misplaced; preserve unknown status when closure fields are missing.
