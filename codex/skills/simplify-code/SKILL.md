---
name: simplify-code
disable-model-invocation: true
description: Reuse existing code, remove duplication, avoid unnecessary complexity, and simplify control flow without hurting readability.
---

# Simplify code changes

Now do a pass through the diff and look for any simplification opportunities (result in net less code). we want to avoid overdefensive validations that are already checked / asserted ahead of time or result in acceptable errors downstream. We want to avoid overly generalized functions or small one-time-use helpers. We want to avoid tests that are redundant or not valuable enough. There may be none. If so, just say so.
