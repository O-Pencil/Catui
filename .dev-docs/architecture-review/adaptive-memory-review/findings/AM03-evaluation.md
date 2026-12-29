# AM03 Evaluation plan

A is the immediately preceding event-memory implementation on 372ea999,
frozen in the preceding patch with SHA-256
`85729f5886ec51add1a4e4b4899cf4a91bc9664399f2192089d217f72b6c181b`.
B is the adaptive implementation. Reuse the pinned historical corpus,
same files, checkers and ranking budgets. Measure top-five hits, errors
or attempts on executable repairs, checks passed, latency and prompt cost.
Include chronological windows over hundreds of tasks and a no-learning
comparison where possible. Expose regressions. A zero denominator gives
no finite multiplier. Do not manufacture a 100-fold result by selecting a
weak control, omitting failures or treating scripted checks as model repairs.
Use deterministic local tests first. Cap new live trials at four small
provider requests with no retries. Use only the historical benchmark inputs.
