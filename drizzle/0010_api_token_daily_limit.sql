ALTER TABLE "api_token_rate_limits" ADD COLUMN "day_key" date;--> statement-breakpoint
ALTER TABLE "api_token_rate_limits" ADD COLUMN "day_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "api_tokens" ADD COLUMN "rate_limited_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "api_token_rate_limits" ADD CONSTRAINT "api_token_rate_limits_day_count_check" CHECK ("api_token_rate_limits"."day_count" >= 0);