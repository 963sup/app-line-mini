<a id="庫與歸屬"></a>

# Repositories and ownership

- **MUST** Use the same Team assignment criteria in both management views. Verify that cross-organization and old-generation assignments are excluded and that legacy-format Teams retain their ID as the initial generation.
- **MUST** Have the source use case verify Owner or Maintain eligibility. Use domain rules to decide authorization, transfer, and visibility changes, and recheck current eligibility and version at commit.
- **MUST** Compare Repository ID and direct assignments before and after transfer.
- **MUST** Let Repository determine the conditions under which history may be discarded and the retention checklist for deleting an empty Repository. Check every item in the same transaction; any retained fact prevents dereferencing and deletion.
