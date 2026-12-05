## ADDED Requirements

### Requirement: Bounded simulation catch-up

The clock SHALL run at most 30 steps per advance. Each battle tick SHALL spawn at most 256 enemies. Additional due spawns SHALL remain queued in chronological order, with authored group order breaking ties.

#### Scenario: Process a crowded wave

- **WHEN** more than 256 enemies are due on the same tick
- **THEN** the battle spawns the first 256 and keeps the rest queued for following ticks
