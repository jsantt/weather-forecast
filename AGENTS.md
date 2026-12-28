# Lit render guidance

- Do not update variables or call helper functions from `render()`, including in template bindings.
- Prepare values needed by the template in a Lit lifecycle hook such as `willUpdate()` and store derived values in `@state` fields.
- Keep `render()` limited to returning the template using existing properties and state.
