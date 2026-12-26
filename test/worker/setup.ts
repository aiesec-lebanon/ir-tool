import { fakeExpa } from '../fake-expa/expa.ts';

// No test reaches the network.
globalThis.fetch = (input, init) => fakeExpa(new Request(input as RequestInfo, init as RequestInit));
