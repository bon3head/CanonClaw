import { test, expect, describe } from "bun:test";
import { NetworkNamespaceIsolation } from "../../../src/ash-core/sandbox/network-isolation";

describe("Network Namespace Isolation (MASTER_SPEC §4.1)", () => {
  test("network isolation is enforced with network: none policy", () => {
    const isolation = new NetworkNamespaceIsolation();
    const config = isolation.getNetworkConfig();

    expect(config.network).toBe("none");
    expect(config.outboundRoutes).toEqual([]);
  });

  test("outbound connections are blocked", () => {
    const isolation = new NetworkNamespaceIsolation();
    const canConnect = isolation.isOutboundAllowed("8.8.8.8", 53);

    expect(canConnect).toBe(false);
  });

  test("localhost connections are blocked when network: none is enforced", () => {
    const isolation = new NetworkNamespaceIsolation();
    const canConnectLoopback = isolation.isOutboundAllowed("127.0.0.1", 9000);

    // With network: none, even localhost is blocked
    expect(canConnectLoopback).toBe(false);
  });

  test("network access attempt triggers timeout and is logged", async () => {
    const isolation = new NetworkNamespaceIsolation();
    const logs: string[] = [];

    isolation.onNetworkAttempt((log) => {
      logs.push(log);
    });

    const result = await isolation.attemptNetworkAccess("example.com", 443, 100);

    expect(result.success).toBe(false);
    expect(result.timedOut).toBe(true);
    expect(logs.length).toBeGreaterThan(0);
    expect(logs[0]).toContain("network access attempt blocked");
  });

  test("network isolation config is immutable after creation", () => {
    const isolation = new NetworkNamespaceIsolation();
    const config = isolation.getNetworkConfig();

    expect(() => {
      (config as any).network = "bridge";
    }).toThrow();
  });

  test("docker container config includes network: none for subagent sandboxes", () => {
    const isolation = new NetworkNamespaceIsolation();
    const dockerConfig = isolation.generateDockerConfig();

    expect(dockerConfig.HostConfig.NetworkMode).toBe("none");
    expect(dockerConfig.HostConfig.Dns).toBeUndefined();
    expect(dockerConfig.HostConfig.DnsSearch).toBeUndefined();
  });

  test("network policy prevents DNS resolution", async () => {
    const isolation = new NetworkNamespaceIsolation();
    const result = await isolation.resolveDns("google.com", 100);

    expect(result.resolved).toBe(false);
    expect(result.timedOut).toBe(true);
  });

  test("attempting to establish socket connection blocks immediately", async () => {
    const isolation = new NetworkNamespaceIsolation();
    const startTime = Date.now();

    const result = await isolation.attemptSocketConnect("tcp", "8.8.8.8", 53, 100);
    const elapsed = Date.now() - startTime;

    expect(result.success).toBe(false);
    // Should timeout, not just fail instantly (reflects network namespace blocking)
    expect(elapsed).toBeLessThan(200);
    expect(result.reason).toContain("blocked");
  });

  test("network namespace enforcement is idempotent", () => {
    const isolation1 = new NetworkNamespaceIsolation();
    const isolation2 = new NetworkNamespaceIsolation();

    const config1 = isolation1.getNetworkConfig();
    const config2 = isolation2.getNetworkConfig();

    expect(config1.network).toBe(config2.network);
    expect(config1.network).toBe("none");
  });
});
