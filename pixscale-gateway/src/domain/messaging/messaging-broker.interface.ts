export interface MessagingBroker {
  publish(topic: string, key: string, payload: unknown): Promise<void>;
}
