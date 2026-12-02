# Agent Instructions

## Production Data Access

An agent never connects to, queries, inspects, or changes a production database or other production data store directly.
This covers direct connections and anything run through a client CLI, ORM, script, or MCP or database tool. It also
covers read-only queries.

For production, the only permitted agent output is the query or command text, plus one line saying what it does and what
result to paste back. A human reviews and runs it manually.

This rule limits only an agent's direct access to a production database or data store. It does not cover release or
deploy tooling the user has authorized (including its migration and convergence steps), health, readiness, and revision
probes, or local data such as a vault, local files, and local, test, and agent-created ephemeral databases.
