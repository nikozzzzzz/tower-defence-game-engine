# Proposal

## Why

Campaign authors need a portable file they can share and play without editing the engine source. A versioned format also gives future authoring tools a stable contract.

## What Changes

- Define a versioned JSON document for campaign definitions.
- Expose validated import and export through the engine API.
- Add campaign file import and export to the Phaser example.

## Capabilities

### Modified Capabilities

- `campaign-definition` gains portable JSON documents and field-level validation.

## Impact

The engine API, Phaser example, tests, and campaign documentation gain support for JSON. TypeScript campaign definitions continue to compile with their existing shape.
