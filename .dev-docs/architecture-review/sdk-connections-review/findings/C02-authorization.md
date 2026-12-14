# C02 — authorization is host-mediated

The CLI Figma extension is not an embedding API. The host selects trusted servers and supplies secure storage and interactive authorization UI. Keep OAuth state and the PKCE verifier ephemeral. Bind persisted registrations and tokens to the endpoint and account; never send credentials to model-visible status or errors. Explicit local revocation removes stored credentials; it does not promise provider-side revocation or undo a completed write. Do not automatically replay an ambiguous tool write.
