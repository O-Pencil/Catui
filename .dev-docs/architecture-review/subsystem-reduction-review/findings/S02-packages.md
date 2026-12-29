# S02. Package and resource resolution

DefaultPackageManager combines side-effecting install and update with discovery. Keep the public declarations and effect orchestration in the manager. Shared discovery can live in a private sibling core/package-resources.ts with type-only dependencies and no new runtime cycle. Express repeated traversal through existing resource keys and explicit scope ordering. Keep the resource loader responsible for collision diagnostics, overrides, restricted text, source attribution and prompt lookup.

Check manifest order, filtered set order, omitted versus empty categories, first-wins metadata, ancestor skills, CLI precedence and ignored entries. Compare npm and Git commands, pins, progress and errors under isolated stubs, without installing packages or contacting registries. Keep extension loading lazy and within the existing trust boundary.
