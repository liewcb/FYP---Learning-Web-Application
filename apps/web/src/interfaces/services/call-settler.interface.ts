export interface CallSettler {
  settle(callIds: readonly number[]): Promise<ReadonlyMap<number, string>>;
}
