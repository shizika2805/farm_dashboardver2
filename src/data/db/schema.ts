import { pgTable, uuid, text, timestamp, boolean, integer, doublePrecision, jsonb, index, uniqueIndex } from "drizzle-orm/pg-core";
import type { Detection } from "@/lib/types";

export const users = pgTable("farm_users", {
  id: uuid("id").defaultRandom().primaryKey(),
  username: text("username").notNull().unique(),
  farmName: text("farm_name").notNull(),
  fullName: text("full_name").notNull(),
  email: text("email").unique(),
  recoveryCodeHash: text("recovery_code_hash"),
  passwordHash: text("password_hash"),
  isDemo: boolean("is_demo").default(false).notNull(),
  setupComplete: boolean("setup_complete").default(true).notNull(),
  farmLocation: text("farm_location"),
  farmBoundary: jsonb("farm_boundary").$type<[number, number][]>(),
  farmCrops: jsonb("farm_crops").$type<string[]>(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
// The original farm keeps the user's UUID so legacy records and queued uploads can be assigned safely.
export const farms = pgTable("farms", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  location: text("location"),
  boundary: jsonb("boundary").$type<[number, number][]>(),
  crops: jsonb("crops").$type<string[]>(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, table => [index("farms_user_idx").on(table.userId)]);
export const sessions = pgTable("farm_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});
export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("password_reset_tokens_user_idx").on(table.userId),
]);

export const settings = pgTable("farm_settings", {
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).primaryKey(),
  selectedFarmId: uuid("selected_farm_id").references(() => farms.id, { onDelete: "set null" }),
  streamUrl: text("stream_url").default("").notNull(),
  confidence: integer("confidence").default(75).notNull(),
  selectedCrop: text("selected_crop").default("all").notNull(),
  notifications: boolean("notifications").default(true).notNull(),
  deviceTokenHash: text("device_token_hash").unique(),
});
export const fields = pgTable("fields", {
  id: uuid("id").defaultRandom().primaryKey(),
  farmId: uuid("farm_id").references(() => farms.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  cropType: text("crop_type"),
  boundary: jsonb("boundary").$type<[number, number][]>(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, table => [index("fields_farm_idx").on(table.farmId)]);

export const captures = pgTable("farm_captures", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  farmId: uuid("farm_id").references(() => farms.id, { onDelete: "cascade" }).notNull(),
  type: text("type").notNull(),
  dataUrl: text("data_url").notNull(),
  clientId: text("client_id"),
  scansSaved: boolean("scans_saved").default(false).notNull(),
  isDemo: boolean("is_demo").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("farm_captures_user_time_idx").on(table.userId, table.createdAt),
  uniqueIndex("farm_captures_user_client_idx").on(table.userId, table.clientId),
]);
export const scans = pgTable("crop_scans", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  farmId: uuid("farm_id").references(() => farms.id, { onDelete: "cascade" }).notNull(),
  captureId: uuid("capture_id").references(() => captures.id, { onDelete: "set null" }),
  crop: text("crop").notNull(),
  status: text("status").notNull(),
  count: integer("count").default(1).notNull(),
  confidence: doublePrecision("confidence").notNull(),
  disease: text("disease"),
  latitude: doublePrecision("latitude"),
  longitude: doublePrecision("longitude"),
  altitude: doublePrecision("altitude"),
  source: text("source").notNull(),
  capturedAt: timestamp("captured_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("crop_scans_user_time_idx").on(table.userId, table.capturedAt),
  index("crop_scans_capture_idx").on(table.captureId),
]);
export const predictionSnapshots = pgTable("crop_prediction_snapshots", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  farmId: uuid("farm_id").references(() => farms.id, { onDelete: "cascade" }).notNull(),
  crop: text("crop").notNull(),
  issueDate: text("issue_date").notNull(),
  targetDate: text("target_date").notNull(),
  risk: doublePrecision("risk").notNull(),
  sampleDays: integer("sample_days").notNull(),
  modelVersion: text("model_version").default("linear-trend-14d-v1").notNull(),
  generatedAt: timestamp("generated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("crop_prediction_farm_identity_idx").on(table.farmId, table.crop, table.issueDate, table.targetDate),
  index("crop_prediction_user_issue_idx").on(table.userId, table.issueDate),
]);
export const datasetImages = pgTable("dataset_images", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  crop: text("crop").notNull(),
  status: text("status").notNull(),
  split: text("split").notNull(),
  fileName: text("file_name").notNull(),
  mime: text("mime").notNull(),
  data: text("data").notNull(),
  boxes: jsonb("boxes").$type<number[][]>().default([]).notNull(),
  source: text("source").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("dataset_images_user_time_idx").on(table.userId, table.createdAt)]);
export const telemetry = pgTable("drone_telemetry", {
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).primaryKey(),
  battery: doublePrecision("battery"),
  latitude: doublePrecision("latitude"),
  longitude: doublePrecision("longitude"),
  altitude: doublePrecision("altitude"),
  speed: doublePrecision("speed"),
  detections: jsonb("detections").$type<Detection[]>().default([]).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
