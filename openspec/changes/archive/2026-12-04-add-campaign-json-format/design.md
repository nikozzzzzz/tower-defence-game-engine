# Design

## Context

The engine compiles typed campaign definitions into maps, routes, and catalogs. The JSON format represents the authored definition independently of runtime and saved progress.

## Goals / Non-Goals

Support portable campaign files and a browser file workflow. Graphical authoring belongs to a later change.

## Decisions

- Use an envelope with numeric `version: 1` and a `campaign` object. This reserves the version outside the authored definition and keeps TypeScript definitions compatible.
- Validate JSON shape before reading fields. Share campaign semantics with the compiler and report the path of the rejected field. Reject unknown JSON fields so misspelled properties and unsupported extensions are visible.
- Export readable JSON using only the authored definition. Preserve IDs and array order so routes, spawn groups and progression retain their meaning.
- The Phaser example validates the file before switching campaigns and uses the active campaign ID for its progress storage.

## Risks / Trade-offs

Future format versions will need an explicit reader or migration. Version 1 rejects other versions with a diagnostic.
