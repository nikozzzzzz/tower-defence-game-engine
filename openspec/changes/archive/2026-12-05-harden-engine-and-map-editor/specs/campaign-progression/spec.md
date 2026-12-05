## ADDED Requirements

### Requirement: Valid terminal records

Progression SHALL accept victory only after all waves are cleared with positive base health. It SHALL accept defeat only with zero base health and at least one wave remaining. It SHALL apply the same validation when reading a save.

#### Scenario: Reject a nonterminal result

- **WHEN** a result reports defeat while the base is still standing
- **THEN** progression leaves the current record and unlock state unchanged
