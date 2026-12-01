# Agent Instructions

## Production Data Access

An agent never connects to, queries, or changes a production database or other production data store. This covers direct
connections and anything run through a client CLI, ORM, migration tool, script, pipeline step, or MCP or database tool.
It also covers read-only queries.

For production, the only permitted agent output is the query or command text, plus one line saying what it does and what
result to paste back. A human reviews and runs it manually.

Local, test, and agent-created ephemeral databases are not production.
