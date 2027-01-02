/**
 * [WHO]: Audience, Origin, Visibility, Provenance and AudienceAccess
 * [FROM]: Host-authenticated, tenant-qualified identifiers
 * [TO]: Catui sessions and catui-mem
 * [HERE]: packages/protocol/src/audience.ts - data labels and a non-persisted reader
 */
export type Audience = Readonly<{
  kind: "private" | "channel" | "isolated";
  audienceId: string;
}>;

export type Origin = Readonly<{
  agentId: string;
  surface: "private" | "side-thread" | "channel";
  threadId: string;
  channelId?: string;
  audience: Audience;
}>;

export type Visibility = Audience | Readonly<{ kind: "shared"; audienceIds: readonly string[] }>;
export type Provenance = Readonly<{ origin: Origin; visibility: Visibility }>;
export type AudienceAccess = Readonly<{
  origin: Origin;
  canRead: (record: Provenance) => boolean;
}>;
