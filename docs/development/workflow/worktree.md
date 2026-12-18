# Workspace resources and cleanup

<a id="工作資源與收尾"></a>

- **MUST NOT** Stop, reset or remove another task’s processes, environments, data or other resources, including those used by mocks, scripts and tests.

- A single task may use a clean, synchronized `work` directly. For concurrent writes or isolation, use separate worktrees. If `work` is already in use, create a detached worktree from the verified `origin/work` and avoid checking out the same branch twice.
- For direct delivery to `work`, verify that only task commits will reach `origin/work` and that the push is a fast-forward. Never force-push. If the remote has advanced, fetch and reconcile in isolation, then recheck affected behavior. Confirm the remote contains the expected commit before cleanup. Retain the worktree if delivery fails.
- Wait for the outermost test process to exit. Record its exit code and retain diagnostic logs before reporting completion.
- The task that creates a temporary worktree, stash, or copy owns its cleanup. Before cleanup, confirm that user changes are recoverable, necessary artifacts have been saved, and no process is using the resource. Check the result afterward. If a resource must be retained, document its location, the responsible task, and the conditions for cleanup.
