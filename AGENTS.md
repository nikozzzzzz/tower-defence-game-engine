# Engine development

- Write an OpenSpec change under `openspec/changes` before implementing new capabilities or changing documented behavior. Record the proposal, design, requirements, scenarios, and tasks.
- Keep the engine under `src/` free of Phaser, DOM, storage, and game-specific dependencies. Keep the Phaser consumer under `example/`.
- Run dependency installation, builds, and tests in Docker on the designated preview host. Use a dedicated directory for this engine.
- Validate the change with `npm run spec -- validate <change> --strict`. Complete its tasks after the checks pass, archive it, and validate the canonical specs with `npm run spec -- validate --all --strict`.
- Commit verified changes with their specifications and push them to this repository.
