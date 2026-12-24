/** Read-only client for a made-up public HTTP API that needs no key. Replace the endpoint and types. */

const API = "https://api.example.com/v1";
const TIMEOUT_MS = 20_000;
const RETRY_PAUSE_MS = 1_500;

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Options for tests. Both default to the real thing. */
export type ClientOptions = {
    fetch?: FetchLike;
    sleep?: (ms: number) => Promise<void>;
};

/** What the example tool returns. */
export type Item = {
    id: string;
    name: string;
};

/** A failure the agent can read. Messages never contain the request address. */
export class ExampleError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "ExampleError";
    }
}

/**
 * Client with an injectable `fetch` and `sleep`, so tests never touch the network or wait.
 *
 * Keep all HTTP in a class like this one, and keep `index.ts` as thin wiring.
 */
export class ExampleClient {
    private readonly fetchImpl: FetchLike;
    private readonly sleep: (ms: number) => Promise<void>;

    constructor(options: ClientOptions = {}) {
        this.fetchImpl = options.fetch ?? ((input, init) => fetch(input, init));
        this.sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    }

    /**
     * Fetch one address, retrying once on a rate limit, a server error or a network failure.
     *
     * @param address - The full address to request.
     * @param signal - Optional abort signal from the host.
     * @returns The successful response.
     * @throws ExampleError when both tries fail. A failure is never returned as "nothing found".
     */
    private async get(address: string, signal?: AbortSignal): Promise<Response> {
        let last = "The request failed before an answer came back.";
        for (const attempt of [1, 2]) {
            const timeout = AbortSignal.timeout(TIMEOUT_MS);
            try {
                const response = await this.fetchImpl(address, {
                    headers: { Accept: "application/json" },
                    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
                });
                if (response.ok) {
                    return response;
                }
                last = `The API answered HTTP ${response.status}.`;
                if (response.status !== 429 && response.status < 500) {
                    throw new ExampleError(last);
                }
            } catch (error) {
                if (error instanceof ExampleError) {
                    throw error;
                }
                last = "The request failed before an answer came back.";
            }
            if (attempt === 1) {
                await this.sleep(RETRY_PAUSE_MS);
            }
        }
        throw new ExampleError(last);
    }

    /**
     * Look up one item by ID.
     *
     * @param id - The item ID.
     * @param signal - Optional abort signal from the host.
     * @returns The item.
     * @throws ExampleError when the request fails or the answer is not what we expect.
     */
    async lookup(id: string, signal?: AbortSignal): Promise<Item> {
        const cleanId = id.trim();
        if (!/^[A-Za-z0-9_-]{1,64}$/.test(cleanId)) {
            throw new ExampleError(
                "The id must be 1 to 64 letters, digits, dashes or underscores.",
            );
        }
        const response = await this.get(`${API}/items/${cleanId}`, signal);
        const body: unknown = await response.json().catch(() => null);
        if (!body || typeof body !== "object") {
            throw new ExampleError("The API answer was not JSON.");
        }
        const { id: itemId, name } = body as Record<string, unknown>;
        if (typeof itemId !== "string" || typeof name !== "string") {
            throw new ExampleError("The API answer was missing the expected fields.");
        }
        return { id: itemId, name };
    }
}
