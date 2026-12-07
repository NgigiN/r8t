import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

type Service = {
  ports?: string[];
  depends_on?: Record<string, { condition: string }>;
  healthcheck?: unknown;
  restart?: string;
  volumes?: string[];
  image?: string;
  env_file?: string | string[];
};
const compose = parse(readFileSync("docker-compose.yml", "utf8")) as {
  services: Record<string, Service>;
  volumes?: Record<string, unknown>;
};
const { db, migrate, app } = compose.services as Record<"db" | "migrate" | "app", Service>;

describe("docker-compose.yml", () => {
  it("never publishes the database port", () => {
    expect(db.ports).toBeUndefined();
  });

  it("publishes the app on this machine only, for a reverse proxy in front", () => {
    expect(app.ports).toEqual(["127.0.0.1:3000:3000"]);
  });

  it("migrates before the app starts, and only once the database is healthy", () => {
    expect(app.depends_on?.migrate).toEqual({ condition: "service_completed_successfully" });
    expect(migrate.depends_on?.db).toEqual({ condition: "service_healthy" });
  });

  it("restarts the app, and checks its health", () => {
    expect(app.restart).toBe("unless-stopped");
    expect(app.healthcheck).toBeDefined();
    expect(db.healthcheck).toBeDefined();
  });

  it("keeps the data in a named volume", () => {
    const volume = db.volumes?.[0]?.split(":")[0];
    expect(volume).toBeDefined();
    expect(compose.volumes).toHaveProperty(volume!);
  });

  it("pins the migrate image", () => {
    expect(migrate.image).toBe("migrate/migrate:v4.20.1");
  });
});
