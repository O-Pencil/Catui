# Enduring Bot prerequisites

Design reviewed on 2027-01-02 against e35a01d6 for [plan 020](../../plans/enduring-bot/2027-01-02-plan-020.md). The maintainer requested branch implementation of R1 and R2 only. Use synthetic, offline controls. Live comparisons, host integration, deployment and release remain unapproved.

## Decisions

* [Request composition](findings/EB01-request.md) belongs to the shared runtime factory. The sole new root SDK type is TurnTailSource.
* [Isolation](findings/EB02-audience.md) belongs to journal and memory owners. Only the labels and bound reader cross the package boundary in catui-protocol. Membership and dispatch remain host decisions.
* No new extension, migration, worker, host storage integration or change to provider messages in the journal. Existing local callers retain unlabeled storage. Use separate host-controlled directories and serialized writers.

## Acceptance

Compare matched serialized request prefixes, tool pairs, request counts, cancellation, switching, extension order, retries and reopened history. Pair allowed reads with denied ones across journal and memory paths. Check that hidden candidates cannot alter projections or mutations. Run phase tests, package builds, consumer compilation and workflow gates. Record limitations and release conditions in [closure](closure.md).
