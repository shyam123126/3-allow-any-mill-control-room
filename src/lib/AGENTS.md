# src/lib rules

- One movement of grain is several sources into one destination or one source into several destinations, never several into several: pickers check `canAddSource`/`canAddDestination` (`src/lib/transfer-shape.ts`), and a split over several machines is saved in one go by the `issue_to_machines` database function, which refuses the forbidden shape too. Why: with several of each nobody can tell which grain went where.
