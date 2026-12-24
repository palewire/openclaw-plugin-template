import { afterEach, describe, expect, it, vi } from "vitest";
import { ExampleClient, ExampleError } from "./example-client.js";

function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), { status });
}

/** A client whose network returns queued replies in order. */
function clientWith(...replies: Array<Response | Error>) {
    const queue = [...replies];
    const sleep = vi.fn(async () => {});
    const fetch = vi.fn(async () => {
        const next = queue.shift();
        if (next === undefined) {
            throw new Error("unexpected extra request");
        }
        if (next instanceof Error) {
            throw next;
        }
        return next;
    });
    return { client: new ExampleClient({ fetch, sleep }), fetch, sleep };
}

describe("ExampleClient.lookup", () => {
    it("returns the item", async () => {
        const { client, fetch } = clientWith(jsonResponse({ id: "abc", name: "Widget", extra: 1 }));
        await expect(client.lookup("abc")).resolves.toEqual({ id: "abc", name: "Widget" });
        expect(fetch).toHaveBeenCalledWith(
            "https://api.example.com/v1/items/abc",
            expect.anything(),
        );
    });

    it("rejects a bad id before any request", async () => {
        const { client, fetch } = clientWith();
        await expect(client.lookup("../etc")).rejects.toThrow(ExampleError);
        expect(fetch).not.toHaveBeenCalled();
    });

    it("retries once after a rate limit", async () => {
        const { client, sleep } = clientWith(
            jsonResponse({}, 429),
            jsonResponse({ id: "a", name: "A" }),
        );
        await expect(client.lookup("a")).resolves.toEqual({ id: "a", name: "A" });
        expect(sleep).toHaveBeenCalledTimes(1);
    });

    it("does not retry a client error", async () => {
        const { client, fetch } = clientWith(jsonResponse({}, 404));
        await expect(client.lookup("a")).rejects.toThrow(/HTTP 404/);
        expect(fetch).toHaveBeenCalledTimes(1);
    });

    it("gives up after two server errors, and after two network failures", async () => {
        await expect(
            clientWith(jsonResponse({}, 503), jsonResponse({}, 503)).client.lookup("a"),
        ).rejects.toThrow(/HTTP 503/);
        await expect(
            clientWith(new Error("down"), new Error("down")).client.lookup("a"),
        ).rejects.toThrow(/failed before/);
    });

    it("never turns a failure into an empty answer", async () => {
        for (const body of [new Response("nope"), jsonResponse({ id: 1 })]) {
            await expect(clientWith(body).client.lookup("a")).rejects.toBeInstanceOf(ExampleError);
        }
    });
});

describe("ExampleClient defaults", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.useRealTimers();
    });

    it("uses the global fetch and a real timer when none are injected", async () => {
        // Vitest 5 counts these default fallbacks as functions, so they must be covered.
        vi.useFakeTimers();
        const stub = vi
            .fn()
            .mockResolvedValueOnce(jsonResponse({}, 503))
            .mockResolvedValueOnce(jsonResponse({ id: "abc", name: "Widget" }));
        vi.stubGlobal("fetch", stub);
        const pending = new ExampleClient().lookup("abc");
        await vi.runAllTimersAsync();
        await expect(pending).resolves.toEqual({ id: "abc", name: "Widget" });
        expect(stub).toHaveBeenCalledTimes(2);
    });
});
