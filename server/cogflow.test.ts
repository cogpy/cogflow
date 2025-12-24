import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-user-123",
    email: "test@example.com",
    name: "Test User",
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  return {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

function createUnauthContext(): TrpcContext {
  return {
    user: null,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

describe("CogFlow Core Functionality", () => {
  describe("auth.me", () => {
    it("returns user when authenticated", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);
      
      const result = await caller.auth.me();
      
      expect(result).toBeDefined();
      expect(result?.openId).toBe("test-user-123");
      expect(result?.email).toBe("test@example.com");
    });

    it("returns null when not authenticated", async () => {
      const ctx = createUnauthContext();
      const caller = appRouter.createCaller(ctx);
      
      const result = await caller.auth.me();
      
      expect(result).toBeNull();
    });
  });

  describe("auth.logout", () => {
    it("clears session cookie and returns success", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);
      
      const result = await caller.auth.logout();
      
      expect(result).toEqual({ success: true });
    });
  });
});

describe("Workspace Router", () => {
  describe("workspace.getPersonal", () => {
    it("requires authentication", async () => {
      const ctx = createUnauthContext();
      const caller = appRouter.createCaller(ctx);
      
      await expect(caller.workspace.getPersonal()).rejects.toThrow();
    });
  });
});

describe("Provider Router", () => {
  describe("provider.list", () => {
    it("requires authentication", async () => {
      const ctx = createUnauthContext();
      const caller = appRouter.createCaller(ctx);
      
      await expect(caller.provider.list({ workspaceId: 1 })).rejects.toThrow();
    });
  });
});

describe("App Router", () => {
  describe("app.listPublic", () => {
    it("allows public access to list public apps", async () => {
      const ctx = createUnauthContext();
      const caller = appRouter.createCaller(ctx);
      
      // Should not throw - public endpoint
      const result = await caller.app.listPublic();
      expect(Array.isArray(result)).toBe(true);
    });
  });
});

describe("Telemetry Router", () => {
  describe("telemetry.emit", () => {
    it("requires authentication", async () => {
      const ctx = createUnauthContext();
      const caller = appRouter.createCaller(ctx);
      
      await expect(
        caller.telemetry.emit({
          kernelId: "K1-Core",
          eventType: "test_event",
        })
      ).rejects.toThrow();
    });
  });
});
